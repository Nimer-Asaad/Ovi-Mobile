"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireRole } from "@/lib/auth/guards";
import { getMainWarehouse } from "@/lib/inventory";
import { getOrCreateMerchantAccount, getOrCreateCustomerAccount, lockAccountForBalanceUpdate, recordInitialAccountPayment } from "@/lib/accounts";
import { generateDailyOrderNumber } from "@/lib/order-number";
import {
  ROLES,
  MERCHANT_STATUSES,
  ORDER_SOURCES,
  ORDER_STATUSES,
  PAYMENT_METHODS,
  STOCK_MOVEMENT_TYPES,
} from "@/lib/constants";
import { manualOrderSchema, MANUAL_ORDER_CUSTOMER_MODES } from "@/lib/validation/manualOrder";
import { decrementInventoryAtomic, recordStockMovement, InsufficientInventoryError } from "@/lib/inventory-transactions";
import { calculateLineChargeCents, calculateChargeableSubtotalCents, validateBonusQuantity, validateInvoiceDiscount, calculateInvoiceTotalCents, derivePaymentStatus } from "@/lib/sale-pricing";

export interface ManualOrderState {
  error?: string;
}

const PARSE_ERROR_MESSAGE = "بيانات الطلب غير صالحة";

function revalidateManualOrderPaths(orderNumber: string): void {
  revalidatePath("/admin/orders");
  revalidatePath(`/admin/orders/${orderNumber}`);
  revalidatePath(`/admin/orders/${orderNumber}/invoice`);
  revalidatePath("/admin/inventory");
  revalidatePath("/admin/inventory/movements");
  revalidatePath("/admin");
}

export async function createManualOrder(
  _prevState: ManualOrderState,
  formData: FormData,
): Promise<ManualOrderState> {
  // ADMIN_ASSISTANT may create an office sale on ADMIN's behalf — every
  // other order mutation (status/payment changes in ../actions.ts, this
  // order's printable invoice) stays ADMIN-only. Price/discount trust and
  // the allowed customerMode set are narrowed for this role further below,
  // right where each is resolved.
  const actor = await requireRole([ROLES.ADMIN, ROLES.ADMIN_ASSISTANT]);
  const isAssistant = actor.role === ROLES.ADMIN_ASSISTANT;

  let items: unknown;
  try {
    items = JSON.parse(formData.get("items")?.toString() ?? "[]");
  } catch {
    return { error: PARSE_ERROR_MESSAGE };
  }

  const parsed = manualOrderSchema.safeParse({
    customerMode: formData.get("customerMode")?.toString() ?? "",
    customerId: formData.get("customerId")?.toString() || undefined,
    merchantId: formData.get("merchantId")?.toString() || undefined,
    contactName: formData.get("contactName")?.toString().trim() ?? "",
    contactPhone: formData.get("contactPhone")?.toString().trim() ?? "",
    city: formData.get("city")?.toString().trim() || undefined,
    address: formData.get("address")?.toString().trim() || undefined,
    notes: formData.get("notes")?.toString().trim() || undefined,
    discountCents: formData.get("discountCents")?.toString() || "0",
    paidAmountCents: formData.get("paidAmountCents")?.toString() ?? "0",
    items,
  });

  if (!parsed.success) {
    return { error: parsed.error.issues[0]?.message ?? PARSE_ERROR_MESSAGE };
  }

  const { customerMode, contactName, contactPhone, city, address, notes, paidAmountCents } = parsed.data;
  // ADMIN_ASSISTANT never carries a discount — forced to 0 here regardless
  // of what the client sent, since the discount input is disabled (not
  // removed) client-side; this is the actual enforcement (see PRICE
  // SECURITY / DISCOUNTS in the office-sale feature report).
  const discountCents = isAssistant ? 0 : parsed.data.discountCents;
  // ADMIN_ASSISTANT + WALK_IN is never allowed to leave an untracked debt:
  // no account opt-in, full cash payment required (enforced below, once
  // totalCents is known). Forcing this false here also means the
  // walk-in-account resolution block right below (gated on this same flag)
  // never runs for this role, so a manipulated walkInAccountId can't attach
  // the sale to an arbitrary account either. Harmless for EXISTING_MERCHANT,
  // which always tracks regardless of this flag (see the transaction below).
  const trackAsAccountDebt = isAssistant ? false : parsed.data.trackAsAccountDebt;

  // ADMIN_ASSISTANT may only sell to a direct/walk-in customer or an
  // existing approved merchant — matches ManualOrderForm's visibleModeTabs,
  // which never offers "عميل مسجّل" (EXISTING_CUSTOMER) for this role. This
  // is the actual enforcement: the client-side tab hiding alone wouldn't
  // stop a manipulated customerMode value in FormData.
  if (isAssistant && customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_CUSTOMER) {
    return { error: "هذا النوع من العملاء غير متاح لمساعد الأدمن" };
  }

  // ---------------------------------------------------------------------
  // Resolve customer/merchant identity server-side — the client only
  // *suggests* a mode/id, every reference is re-verified against the DB.
  // ---------------------------------------------------------------------
  let resolvedCustomerId: string | null = null;
  let isSuperWholesale = false;
  let resolvedMerchantId: string | null = null;

  if (customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_CUSTOMER) {
    if (!parsed.data.customerId) {
      return { error: "اختر عميلاً موجوداً" };
    }
    const customer = await prisma.user.findUnique({
      where: { id: parsed.data.customerId },
      select: { id: true, role: true, isActive: true },
    });
    if (!customer || customer.role !== ROLES.RETAIL_CUSTOMER || !customer.isActive) {
      return { error: "العميل المحدد غير صالح" };
    }
    resolvedCustomerId = customer.id;
  } else if (customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_MERCHANT) {
    if (!parsed.data.merchantId) {
      return { error: "اختر تاجراً معتمداً" };
    }
    const merchant = await prisma.merchant.findUnique({
      where: { id: parsed.data.merchantId },
      select: { id: true, status: true, isSuperWholesale: true, userId: true, user: { select: { isActive: true } } },
    });
    // A merchant with no linked User (userId null — a login-less/offline
    // trader, see the Merchant model's doc comment) is still fully eligible
    // once APPROVED; `merchant.user` is only checked when it actually
    // exists, matching the merchant dropdown query in ../new/page.tsx.
    // Rejecting on `!merchant.user?.isActive` unconditionally (the previous
    // behavior) wrongly rejected every offline merchant, since an absent
    // user made that check `!undefined === true`.
    if (!merchant || merchant.status !== MERCHANT_STATUSES.APPROVED || (merchant.user && !merchant.user.isActive)) {
      return { error: "التاجر المحدد غير معتمد أو غير صالح" };
    }
    resolvedMerchantId = merchant.id;
    isSuperWholesale = merchant.isSuperWholesale;
    // Order.merchantId (set from resolvedMerchantId above) is the real,
    // direct link to the merchant — customerId is a separate, independently
    // nullable field that only matters when the merchant also happens to
    // have a linked User. An offline merchant leaves this null, and the
    // order is still fully traceable to it via merchant/merchantId (see the
    // order detail page's isWholesaleOrder branch, which reads
    // order.merchant.businessName, never order.customer for this).
    resolvedCustomerId = merchant.userId;
  }
  // WALK_IN: both stay null — matches the existing rep-sale pattern.

  // ---------------------------------------------------------------------
  // Resolve which debt ledger (if any) this order should count against.
  // EXISTING_MERCHANT always tracks; EXISTING_CUSTOMER/WALK_IN only when the
  // admin explicitly opted in via trackAsAccountDebt.
  // ---------------------------------------------------------------------
  let resolvedWalkInAccountId: string | null = null;
  if (
    customerMode === MANUAL_ORDER_CUSTOMER_MODES.WALK_IN &&
    trackAsAccountDebt &&
    parsed.data.walkInAccountId
  ) {
    const walkInAccount = await prisma.customerAccount.findUnique({
      where: { id: parsed.data.walkInAccountId },
      select: { id: true, merchantId: true, customerId: true, isActive: true },
    });
    if (!walkInAccount || walkInAccount.merchantId || walkInAccount.customerId || !walkInAccount.isActive) {
      return { error: "حساب العميل المحدد غير صالح" };
    }
    resolvedWalkInAccountId = walkInAccount.id;
  }

  // ---------------------------------------------------------------------
  // Resolve + validate every product line against the DB, not the client.
  // ---------------------------------------------------------------------
  const productIds = parsed.data.items.map((item) => item.productId);
  const products = await prisma.product.findMany({
    where: { id: { in: productIds } },
    select: {
      id: true,
      sku: true,
      isActive: true,
      name: true,
      nameAr: true,
      variantMode: true,
      inventoryTrackingMode: true,
      retailPriceCents: true,
      wholesalePriceCents: true,
      superWholesalePriceCents: true,
      colorOptions: { select: { colorId: true, color: { select: { name: true, nameAr: true } } } },
      variants: { where: { isActive: true }, select: { id: true, variantCode: true, phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } } } },
      // Active only — order creation is a sale-facing flow, same eligibility
      // rule already applied to variants above and to cart/checkout/rep-sale.
      deviceColorVariants: { where: { isActive: true }, select: { id: true, phoneModel: { select: { name: true, nameAr: true, phoneBrand: { select: { name: true, nameAr: true } } } }, color: { select: { name: true, nameAr: true } } } },
    },
  });
  const productById = new Map(products.map((product) => [product.id, product]));

  const lines = parsed.data.items.map((item) => ({
    ...item,
    colorId: item.colorId ?? null,
    variantId: item.variantId ?? null,
    deviceColorVariantId: item.deviceColorVariantId ?? null,
  }));

  for (const item of lines) {
    const product = productById.get(item.productId);
    if (!product) {
      return { error: "أحد المنتجات المحددة غير موجود" };
    }
    if (!product.isActive) {
      return { error: `المنتج "${product.nameAr ?? product.name}" غير مفعّل ولا يمكن بيعه` };
    }
    // DEVICE_MODEL_COLOR products track stock per brand+model+color
    // combination (DeviceColorVariant) instead of a plain product-wide
    // bucket — mutually exclusive with variantId (DB CHECK constraint),
    // same resolution already used by checkout/actions.ts and
    // rep/sales/actions.ts.
    if (product.inventoryTrackingMode === "DEVICE_MODEL_COLOR") {
      if (!item.deviceColorVariantId || !product.deviceColorVariants.some((combo) => combo.id === item.deviceColorVariantId)) {
        return { error: `اختر الماركة والموديل واللون للمنتج "${product.nameAr ?? product.name}"` };
      }
    } else if (item.deviceColorVariantId) {
      return { error: `المنتج "${product.nameAr ?? product.name}" لا يستخدم تركيبات الجهاز واللون` };
    }
    if (item.colorId && !product.colorOptions.some((option) => option.colorId === item.colorId)) {
      return { error: `اللون المحدد لا ينتمي للمنتج "${product.nameAr ?? product.name}"` };
    }
    if (product.variantMode === "PHONE_COMPATIBILITY" && (!item.variantId || !product.variants.some((variant) => variant.id === item.variantId))) return { error: `اختر Variant صالحاً للمنتج "${product.nameAr ?? product.name}"` };
    if (product.variantMode !== "PHONE_COMPATIBILITY" && item.variantId) return { error: `Variant لا يتبع المنتج "${product.nameAr ?? product.name}"` };
    // بونص: quantity itself is never reduced for a bonus line — inventory
    // still decrements the FULL quantity below — only the charged amount is
    // affected, via calculateLineChargeCents. This bound (0 <= bonusQuantity
    // <= quantity) is the only bonus rule this app enforces
    // (src/lib/sale-pricing.ts); the zod schema already shape-checks it,
    // this is the authoritative server-side re-check.
    const bonusError = validateBonusQuantity(item.quantity, item.bonusQuantity);
    if (bonusError) {
      return { error: `${product.nameAr ?? product.name}: ${bonusError}` };
    }
  }

  // ADMIN_ASSISTANT never gets to set its own unit price — every line's
  // client-supplied unitPriceCents is discarded and replaced with the
  // product's own server-side retail/wholesale price (matching
  // ManualOrderForm's priceMode: wholesale only for EXISTING_MERCHANT).
  // ADMIN keeps full manual price-override capability, unchanged. This is
  // the real enforcement — the price input being disabled client-side is
  // only a UX hint, not a security boundary on its own.
  //
  // بونص is ALSO forced to 0 for this role, for the same reason discountCents
  // is forced to 0 above: a bonus quantity is just another way to give away
  // chargeable value for free, so leaving it open would let this
  // no-discount-trusted role recreate a discount by another name (mark
  // everything "بونص" instead of discounting it). ADMIN keeps full bonus
  // capability, unchanged.
  if (isAssistant) {
    for (const item of lines) {
      const product = productById.get(item.productId)!;
      item.unitPriceCents = isSuperWholesale ? product.superWholesalePriceCents : customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_MERCHANT ? product.wholesalePriceCents : product.retailPriceCents;
      item.bonusQuantity = 0;
    }
  }

  const warehouse = await getMainWarehouse();
  const inventoryItems = await prisma.inventoryItem.findMany({
    where: { productId: { in: productIds }, locationId: warehouse.id },
    select: { productId: true, variantId: true, deviceColorVariantId: true, quantity: true },
  });
  const stockByLineKey = new Map(
    inventoryItems.map((row) => [`${row.productId}:${row.variantId ?? ""}:${row.deviceColorVariantId ?? ""}`, row.quantity]),
  );

  // Color no longer distinguishes a stock bucket, so two lines for the same
  // product+variant/combo but different colors draw from the same bucket —
  // sum requested quantity per product+variant+combo (ignoring color) before
  // comparing against available stock. This also makes duplicate exact-target
  // lines (same productId+variantId+deviceColorVariantId submitted twice)
  // safe: their quantities are summed here and checked as one, and the
  // schema-level uniqueness refine already rejects that shape from the
  // client-rendered form in the first place — this is defense in depth.
  const requestedByLineKey = new Map<string, number>();
  for (const item of lines) {
    const key = `${item.productId}:${item.variantId ?? ""}:${item.deviceColorVariantId ?? ""}`;
    requestedByLineKey.set(key, (requestedByLineKey.get(key) ?? 0) + item.quantity);
  }
  for (const item of lines) {
    const product = productById.get(item.productId)!;
    const key = `${item.productId}:${item.variantId ?? ""}:${item.deviceColorVariantId ?? ""}`;
    const available = stockByLineKey.get(key) ?? 0;
    if (requestedByLineKey.get(key)! > available) {
      return {
        error: `الكمية المطلوبة من "${product.nameAr ?? product.name}" تتجاوز المخزون المتوفر (${available})`,
      };
    }
  }

  // ---------------------------------------------------------------------
  // Server-computed totals — never trust anything the client summed.
  // ---------------------------------------------------------------------
  const orderItemsData = lines.map((item) => {
    const product = productById.get(item.productId);
    const variant = product?.variants.find((row) => row.id === item.variantId);
    const combo = product?.deviceColorVariants.find((row) => row.id === item.deviceColorVariantId);
    const colorOption = product?.colorOptions.find((row) => row.colorId === item.colorId);
    return {
      productId: item.productId,
      colorId: item.colorId,
      variantId: item.variantId,
      deviceColorVariantId: item.deviceColorVariantId,
      productNameSnapshot: product?.nameAr ?? product?.name,
      productSkuSnapshot: product?.sku,
      variantCodeSnapshot: variant?.variantCode ?? null,
      // Same snapshot fields either way — a device+color combination and a
      // phone-model variant both resolve to a brand/model(/color) triple,
      // same as checkout/actions.ts and rep/sales/actions.ts.
      phoneBrandSnapshot: variant
        ? (variant.phoneModel.phoneBrand.nameAr ?? variant.phoneModel.phoneBrand.name)
        : combo
          ? (combo.phoneModel.phoneBrand.nameAr ?? combo.phoneModel.phoneBrand.name)
          : null,
      phoneModelSnapshot: variant
        ? (variant.phoneModel.nameAr ?? variant.phoneModel.name)
        : combo
          ? (combo.phoneModel.nameAr ?? combo.phoneModel.name)
          : null,
      colorNameSnapshot: colorOption?.color
        ? (colorOption.color.nameAr ?? colorOption.color.name)
        : combo
          ? (combo.color.nameAr ?? combo.color.name)
          : null,
      quantity: item.quantity,
      unitPriceCents: item.unitPriceCents,
      bonusQuantity: item.bonusQuantity,
      totalCents: calculateLineChargeCents(item),
    };
  });
  // Chargeable subtotal — gross item value minus bonus value, computed once
  // via the canonical calculateChargeableSubtotalCents (src/lib/sale-pricing.ts),
  // never re-derived inline — the exact same helper createRepSaleCore uses,
  // so a bonus/discount rule can never quietly drift between the two flows.
  const subtotalCents = calculateChargeableSubtotalCents(lines);

  const discountError = validateInvoiceDiscount(discountCents, subtotalCents);
  if (discountError) {
    return { error: discountError };
  }

  const totalCents = calculateInvoiceTotalCents(subtotalCents, discountCents);

  // Unlike createRepSaleCore, a manual order has no "previous debt" concept
  // to pay down in the same step — trackAsAccountDebt/recordInitialAccountPayment
  // below always applies paidAmountCents against THIS order alone, so the cap
  // stays this order's own total, never a trader's live balance.
  if (paidAmountCents > totalCents) {
    return { error: "المبلغ المستلم أكبر من إجمالي الطلب" };
  }

  // ADMIN_ASSISTANT + WALK_IN must never leave an untracked remainder — with
  // trackAsAccountDebt already forced false above, an unpaid/partially-paid
  // walk-in sale from this role would create debt no CustomerAccount is
  // watching. Require full cash payment instead (merchant sales are exempt:
  // the merchant's account always tracks the remainder, so partial payment
  // there is the intended, safe behavior — see the transaction below).
  if (isAssistant && customerMode === MANUAL_ORDER_CUSTOMER_MODES.WALK_IN && paidAmountCents !== totalCents) {
    return { error: "يجب استلام كامل مبلغ الطلب عند البيع المباشر من قبل مساعد الأدمن" };
  }

  const paymentStatus = derivePaymentStatus(totalCents, paidAmountCents);

  let orderNumber = "";
  let succeeded = false;

  for (let attempt = 0; attempt < 3; attempt += 1) {
    try {
      await prisma.$transaction(async (tx) => {
        const requestedVariantIds = lines.flatMap((item) => item.variantId ? [item.variantId] : []);
        if (requestedVariantIds.length > 0) {
          const activeVariants = await tx.productVariant.count({ where: { id: { in: requestedVariantIds }, isActive: true } });
          if (activeVariants !== new Set(requestedVariantIds).size) throw new Error("INACTIVE_VARIANT");
        }
        const requestedComboIds = lines.flatMap((item) => item.deviceColorVariantId ? [item.deviceColorVariantId] : []);
        if (requestedComboIds.length > 0) {
          const activeCombos = await tx.deviceColorVariant.count({ where: { id: { in: requestedComboIds }, isActive: true } });
          if (activeCombos !== new Set(requestedComboIds).size) throw new Error("INACTIVE_VARIANT");
        }
        let accountId: string | undefined;
        if (customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_MERCHANT && resolvedMerchantId) {
          accountId = await getOrCreateMerchantAccount(tx, resolvedMerchantId);
        } else if (
          customerMode === MANUAL_ORDER_CUSTOMER_MODES.EXISTING_CUSTOMER &&
          trackAsAccountDebt &&
          resolvedCustomerId
        ) {
          accountId = await getOrCreateCustomerAccount(tx, resolvedCustomerId);
        } else if (customerMode === MANUAL_ORDER_CUSTOMER_MODES.WALK_IN && trackAsAccountDebt) {
          if (resolvedWalkInAccountId) {
            accountId = resolvedWalkInAccountId;
          } else {
            // No existing match picked — open a brand-new walk-in account
            // right here using the contact details already entered above.
            const createdAccount = await tx.customerAccount.create({
              data: { displayName: contactName, phone: contactPhone },
              select: { id: true },
            });
            accountId = createdAccount.id;
          }
        }

        // Serializes against every other operation touching this same
        // account's balance (another manual order, a rep sale, a standalone
        // payment, a cancellation, ...) — see lockAccountForBalanceUpdate's
        // own doc comment. Taken before generateDailyOrderNumber below, to
        // keep this app's one fixed lock-acquisition ordering (account,
        // then order, then payment) consistent everywhere.
        if (accountId) {
          await lockAccountForBalanceUpdate(tx, accountId);
        }

        // Concurrency-safe daily sequence (OVI-YYYYMMDD-NNNN, resetting
        // every business day — see generateDailyOrderNumber), generated
        // inside this same transaction right before the row that consumes
        // it, so its advisory lock covers exactly the "read current max,
        // then insert" critical section.
        orderNumber = await generateDailyOrderNumber(tx);

        const createdOrder = await tx.order.create({
          data: {
            orderNumber,
            source: ORDER_SOURCES.ADMIN_MANUAL,
            status: ORDER_STATUSES.CONFIRMED,
            stockLocationId: warehouse.id,
            customerId: resolvedCustomerId,
            merchantId: resolvedMerchantId,
            accountId,
            subtotalCents,
            discountCents,
            totalCents,
            contactName,
            contactPhone,
            city,
            shippingAddress: address,
            notes,
            paymentMethod: PAYMENT_METHODS.CASH,
            paymentStatus,
            paidAmountCents,
            items: { create: orderItemsData },
          },
        });

        if (accountId && paidAmountCents > 0) {
          await recordInitialAccountPayment(tx, accountId, paidAmountCents, actor.id, createdOrder.id);
        }

        // Atomic conditional decrement per line — never writes an absolute
        // quantity computed from a stale pre-transaction read. `count !==
        // 1` means a concurrent order already consumed the stock, so this
        // whole order (and any lines already decremented in this loop)
        // rolls back — nothing is oversold.
        for (const item of lines) {
          const change = await decrementInventoryAtomic(
            tx,
            { productId: item.productId, variantId: item.variantId, deviceColorVariantId: item.deviceColorVariantId, locationId: warehouse.id },
            item.quantity,
          );

          await recordStockMovement(tx, {
            type: STOCK_MOVEMENT_TYPES.SALE_OUT,
            productId: item.productId,
            variantId: item.variantId,
            deviceColorVariantId: item.deviceColorVariantId,
            fromLocationId: warehouse.id,
            toLocationId: null,
            quantity: item.quantity,
            previousQuantity: change.previousQuantity,
            newQuantity: change.newQuantity,
            note: `طلب يدوي — طلب ${orderNumber}`,
            createdById: actor.id,
          });
        }
      });
      succeeded = true;
      break;
    } catch (err) {
      if (err instanceof Error && err.message === "INACTIVE_VARIANT") return { error: "أحد خيارات المنتج لم يعد فعالاً؛ أعد اختيار الـVariant" };
      if (err instanceof InsufficientInventoryError) {
        const product = productById.get(err.productId);
        return {
          error: `الكمية المطلوبة من "${product?.nameAr ?? product?.name ?? ""}" لم تعد متوفرة، يرجى تحديث الطلب`,
        };
      }
      const isDuplicateOrderNumber =
        err instanceof Prisma.PrismaClientKnownRequestError &&
        err.code === "P2002" &&
        (err.meta?.target as string[] | undefined)?.includes("orderNumber");
      if (!isDuplicateOrderNumber) throw err;
    }
  }

  if (!succeeded) {
    return { error: "تعذّر إنشاء رقم الطلب، حاول مرة أخرى" };
  }

  revalidateManualOrderPaths(orderNumber);
  // The printable invoice stays ADMIN-only (see invoice/page.tsx) — Order
  // has no createdBy/actor field to scope it to "orders this assistant
  // created" (only createdByRepId, which doesn't apply here), and opening it
  // up unscoped would let any ADMIN_ASSISTANT print any order's full
  // financial invoice. The order detail page is ADMIN_ASSISTANT-readable
  // already and shows enough (items, quantities, customer/merchant) to
  // confirm the sale went through.
  redirect(isAssistant ? `/admin/orders/${orderNumber}` : `/admin/orders/${orderNumber}/invoice`);
}
