import { isTerminalOrderStatus } from "@/lib/order-lifecycle-rules";
import { getOrderStatusLabel } from "@/lib/order-labels";
import { getAccountPaymentMethodLabel } from "@/lib/account-labels";

export interface AccountStatementOrderInput {
  orderNumber: string;
  createdAt: Date;
  status: string;
  totalCents: number;
  /** Name of the sales rep who made this sale (Order.createdByRepId ->
   * SalesRepresentative.user.name) — null for a non-rep order (retail/
   * wholesale checkout, admin manual order with no rep attached). */
  repName?: string | null;
}

export interface AccountStatementPaymentInput {
  id: string;
  amountCents: number;
  discountCents: number;
  method: string;
  createdAt: Date;
  note: string | null;
  /** Name of whoever actually recorded/collected this payment
   * (AccountPayment.createdById -> User.name) — an admin or a sales rep,
   * whichever authenticated user actually submitted it. */
  collectedByName?: string | null;
  /** Present only once this payment has been cancelled/reversed (see
   * AccountPaymentCancellation in schema.prisma). When set,
   * buildAccountStatementRows below (a) marks the ORIGINAL payment row
   * "ملغاة" without changing its debitCents/creditCents/position — its
   * historical previous/after balance stays exactly what it always was —
   * and (b) appends a SEPARATE new PAYMENT_REVERSAL row at cancelledAt,
   * the actual later accounting event that restores the amount to the
   * running balance. Never removes or rewrites the original row.
   * `cancelledBy` is nested (not a flat `cancelledByName`) so this shape
   * matches a Prisma `cancellation: { select: { reason, cancelledAt,
   * cancelledBy: { select: { name } } } }` result exactly — every call
   * site can pass its query result straight through, no mapping step. A
   * caller that only needs correct balance numbers (an invoice/receipt's
   * own previousDebt/afterDebt position, never rendering `description`)
   * may select `cancelledBy: null`-shaped data or omit it — cancelledBy is
   * only ever read for the description text, never for the balance math
   * itself. */
  cancellation?: { reason: string; cancelledAt: Date; cancelledBy?: { name: string } | null } | null;
}

/** One REP sales return (SalesReturn) — a credit (دائن) that reduces what
 * the account owes, exactly like a payment does, but never a payment: it
 * has no receipt, no method, and is never edited in place (only ever
 * reversed by an ADMIN — see `reversal` below). Shaped to match a Prisma
 * `select` (nested `order`/`salesRep`/`reversal`) so a query result can be
 * passed straight through. See SALES_RETURN_STATEMENT_SELECT in
 * src/lib/accounts.ts. */
export interface AccountStatementSalesReturnInput {
  id: string;
  createdAt: Date;
  sequence: number;
  totalCreditCents: number;
  order: { orderNumber: string };
  salesRep?: { user: { name: string } } | null;
  /** Present only once an ADMIN has reversed this return (see
   * src/lib/sales-return-reversal.ts). Mirrors AccountPaymentPayment's own
   * `cancellation` field exactly: (a) marks the ORIGINAL SALES_RETURN row
   * "ملغي / معكوس" without changing its debitCents/creditCents/position,
   * and (b) appends a SEPARATE new SALES_RETURN_REVERSAL row at the
   * reversal's own createdAt, the actual later accounting event that adds
   * the credit back to the running balance. Never rewrites the original
   * row. */
  reversal?: { reason: string; createdAt: Date; createdBy?: { name: string } | null } | null;
}

export type AccountStatementRowType = "OPENING" | "SALE" | "PAYMENT" | "PAYMENT_REVERSAL" | "SALES_RETURN" | "SALES_RETURN_REVERSAL";

export interface AccountStatementRow {
  key: string;
  /** Null only for the OPENING row when openingBalanceSetAt itself is
   * somehow null despite a positive opening balance (shouldn't happen in
   * practice — see setAccountOpeningBalance, which always sets both
   * together — but never crashes on it either). Always a real Date for
   * every SALE/PAYMENT row. */
  date: Date | null;
  type: AccountStatementRowType;
  /** Order number for a SALE row, the payment's own id for a PAYMENT row,
   * the literal string "OPENING" for the opening-balance row — a stable,
   * human-checkable reference for the row, never fabricated to look like a
   * real order. */
  reference: string;
  description: string;
  /** مدين — increases the amount owed: the opening balance itself, or an
   * active order's total. Zero for a cancelled/returned order (see
   * isTerminalOrderStatus) and for every PAYMENT row. */
  debitCents: number;
  /** دائن — decreases the amount owed (a payment). Zero for the OPENING row
   * and every SALE row. */
  creditCents: number;
  discountCents?: number;
  /** Running balance immediately after this row, in display order — the
   * OPENING row (always first, regardless of when it was actually entered)
   * starts the running total at openingBalanceCents; the final row's value
   * always equals getAccountBalanceCents(...) exactly, since both apply the
   * identical formula (opening + non-terminal orders - payments - sales returns). */
  balanceCents: number;
  /** True only for a cancelled/returned SALE row — shown, never hidden (the
   * order still happened), but visually de-emphasized and contributing
   * nothing to debit/balance. Always false for OPENING/PAYMENT rows. */
  isTerminalOrder: boolean;
  /** True only for a PAYMENT row that has since been cancelled/reversed —
   * shown, never hidden or rewritten (debitCents/creditCents/balanceCents
   * stay exactly what they always were; see the separate PAYMENT_REVERSAL
   * row for the actual later accounting event). Always false for every
   * other row type, including PAYMENT_REVERSAL itself. */
  isCancelledPayment: boolean;
  /** True only for a SALES_RETURN row that has since been reversed by an
   * ADMIN — same convention as isCancelledPayment above, applied to
   * returns instead of payments (see the separate SALES_RETURN_REVERSAL
   * row for the actual later accounting event). Always false for every
   * other row type, including SALES_RETURN_REVERSAL itself. */
  isReversedReturn: boolean;
}

export interface AccountStatementInput {
  /** CustomerAccount.openingBalanceCents — required (not optional/defaulted
   * here) so every caller is forced to actually select and pass it, the
   * same guarantee getAccountBalanceCents's own required field provides. */
  openingBalanceCents: number;
  /** CustomerAccount.openingBalanceSetAt — shown as the OPENING row's date
   * when present; required as a key (value may be null) so a caller can
   * never simply forget to select it once fetching more fields later. */
  openingBalanceSetAt: Date | null;
  orders: AccountStatementOrderInput[];
  payments: AccountStatementPaymentInput[];
  /** Required (never optional) so a statement/position caller can never
   * silently omit sales returns and show a wrong running balance. */
  salesReturns: AccountStatementSalesReturnInput[];
}

/** Builds the unified, chronological ledger (سجل موحّد) a merchant statement
 * shows — an OPENING row (only when openingBalanceCents > 0, always first
 * regardless of its own timestamp — it represents pre-system history, not a
 * transaction that happened on any particular day), then one row per order
 * AND one row per payment, interleaved by date, each carrying a running
 * balance. This is a pure, deterministic transformation of the exact same
 * openingBalanceCents/orders/payments getAccountBalanceCents already reads
 * (src/lib/accounts.ts) — the final row's balanceCents always equals
 * getAccountBalanceCents(input) exactly. Never a second, competing balance
 * calculation. */
export function buildAccountStatementRows(input: AccountStatementInput): AccountStatementRow[] {
  interface RawRow {
    date: Date;
    type: "SALE" | "PAYMENT" | "PAYMENT_REVERSAL" | "SALES_RETURN" | "SALES_RETURN_REVERSAL";
    reference: string;
    description: string;
    debitCents: number;
    creditCents: number;
    discountCents?: number;
    isTerminalOrder: boolean;
    isCancelledPayment: boolean;
    isReversedReturn: boolean;
    /** Deterministic tie-break for identical timestamps — orders sort
     * before payments, which sort before payment reversals, then sales
     * returns, then return reversals, at the exact same instant, then by
     * reference. */
    sortTieBreak: string;
  }

  const raw: RawRow[] = [];

  for (const order of input.orders) {
    const terminal = isTerminalOrderStatus(order.status);
    const descriptionParts = [
      `طلب رقم ${order.orderNumber}`,
      order.repName ? `— المندوب: ${order.repName}` : null,
      terminal ? `(${getOrderStatusLabel(order.status)} — غير محتسب في الرصيد)` : null,
    ].filter((part): part is string => Boolean(part));

    raw.push({
      date: order.createdAt,
      type: "SALE",
      reference: order.orderNumber,
      description: descriptionParts.join(" "),
      debitCents: terminal ? 0 : order.totalCents,
      creditCents: 0,
      isTerminalOrder: terminal,
      isCancelledPayment: false,
      isReversedReturn: false,
      sortTieBreak: `0:${order.orderNumber}`,
    });
  }

  for (const payment of input.payments) {
    const isCancelled = Boolean(payment.cancellation);
    const discountCents = payment.discountCents ?? 0;
    const breakdown = discountCents ? "— المقبوض " + (payment.amountCents / 100).toFixed(2) + " ₪ · الخصم " + (discountCents / 100).toFixed(2) + " ₪" : null;
    const descriptionParts = [
      `دفعة (${getAccountPaymentMethodLabel(payment.method)})`,
      breakdown,
      payment.collectedByName ? `— استلمها: ${payment.collectedByName}` : null,
      payment.note ? `— ${payment.note}` : null,
      isCancelled ? "(ملغاة)" : null,
    ].filter((part): part is string => Boolean(part));

    // The original payment row — unchanged debitCents/creditCents/position
    // even when cancelled. A cancellation is a SEPARATE, later accounting
    // event (the PAYMENT_REVERSAL row below), never a rewrite of this one.
    raw.push({
      date: payment.createdAt,
      type: "PAYMENT",
      reference: payment.id,
      description: descriptionParts.join(" "),
      debitCents: 0,
      creditCents: payment.amountCents + discountCents,
      discountCents,
      isTerminalOrder: false,
      isCancelledPayment: isCancelled,
      isReversedReturn: false,
      sortTieBreak: `1:${payment.id}`,
    });

    if (payment.cancellation) {
      const reversalDescriptionParts = [
        `إلغاء دفعة (${getAccountPaymentMethodLabel(payment.method)})`,
        breakdown,
        `— السبب: ${payment.cancellation.reason}`,
        payment.cancellation.cancelledBy?.name ? `— ألغاها: ${payment.cancellation.cancelledBy.name}` : null,
      ].filter((part): part is string => Boolean(part));

      raw.push({
        date: payment.cancellation.cancelledAt,
        type: "PAYMENT_REVERSAL",
        reference: payment.id,
        description: reversalDescriptionParts.join(" "),
        debitCents: payment.amountCents + discountCents,
        discountCents,
        creditCents: 0,
        isTerminalOrder: false,
        isCancelledPayment: false,
        isReversedReturn: false,
        sortTieBreak: `2:${payment.id}`,
      });
    }
  }

  for (const salesReturn of input.salesReturns) {
    const reference = `${salesReturn.order.orderNumber}-R${salesReturn.sequence}`;
    const isReversed = Boolean(salesReturn.reversal);
    const descriptionParts = [
      `مردود مبيعات ${reference}`,
      salesReturn.salesRep ? `— المندوب: ${salesReturn.salesRep.user.name}` : null,
      isReversed ? "(ملغي / معكوس)" : null,
    ].filter((part): part is string => Boolean(part));

    // The original return row — unchanged debitCents/creditCents/position
    // even when reversed. A reversal is a SEPARATE, later accounting event
    // (the SALES_RETURN_REVERSAL row below), never a rewrite of this one.
    raw.push({
      date: salesReturn.createdAt,
      type: "SALES_RETURN",
      reference,
      description: descriptionParts.join(" "),
      debitCents: 0,
      creditCents: salesReturn.totalCreditCents,
      isTerminalOrder: false,
      isCancelledPayment: false,
      isReversedReturn: isReversed,
      sortTieBreak: `3:${salesReturn.id}`,
    });

    if (salesReturn.reversal) {
      const reversalDescriptionParts = [
        `إلغاء مردود مبيعات ${reference}`,
        `— السبب: ${salesReturn.reversal.reason}`,
        salesReturn.reversal.createdBy?.name ? `— ألغاها: ${salesReturn.reversal.createdBy.name}` : null,
      ].filter((part): part is string => Boolean(part));

      raw.push({
        date: salesReturn.reversal.createdAt,
        type: "SALES_RETURN_REVERSAL",
        reference,
        description: reversalDescriptionParts.join(" "),
        debitCents: salesReturn.totalCreditCents,
        creditCents: 0,
        isTerminalOrder: false,
        isCancelledPayment: false,
        isReversedReturn: false,
        sortTieBreak: `4:${salesReturn.id}`,
      });
    }
  }

  raw.sort((a, b) => {
    const diff = a.date.getTime() - b.date.getTime();
    if (diff !== 0) return diff;
    return a.sortTieBreak.localeCompare(b.sortTieBreak);
  });

  const rows: AccountStatementRow[] = [];
  let runningBalanceCents = 0;

  // OPENING row — deliberately NOT part of the chronological sort above:
  // it always renders first, no matter what openingBalanceSetAt says,
  // because it represents debt that predates every order/payment this
  // system ever recorded, not an event that happened "on" that date.
  if (input.openingBalanceCents > 0) {
    runningBalanceCents += input.openingBalanceCents;
    rows.push({
      key: "OPENING",
      date: input.openingBalanceSetAt,
      type: "OPENING",
      reference: "OPENING",
      description: "رصيد افتتاحي — مديونية سابقة قبل استخدام النظام",
      debitCents: input.openingBalanceCents,
      creditCents: 0,
      balanceCents: runningBalanceCents,
      isTerminalOrder: false,
      isCancelledPayment: false,
      isReversedReturn: false,
    });
  }

  raw.forEach((row, index) => {
    runningBalanceCents += row.debitCents - row.creditCents;
    rows.push({
      key: `${row.type}:${row.reference}:${index}`,
      date: row.date,
      type: row.type,
      reference: row.reference,
      description: row.description,
      debitCents: row.debitCents,
      creditCents: row.creditCents,
      ...(row.discountCents ? { discountCents: row.discountCents } : {}),
      balanceCents: runningBalanceCents,
      isTerminalOrder: row.isTerminalOrder,
      isCancelledPayment: row.isCancelledPayment,
      isReversedReturn: row.isReversedReturn,
    });
  });

  return rows;
}
