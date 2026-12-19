import test from "node:test";
import { execFileSync } from "node:child_process";

test("rep discount credits the debt, preserves collected cash and reverses with the payment", () => {
  execFileSync(process.execPath, ["--conditions=react-server", "--import", "tsx", "-e", `
    const assert = require("node:assert/strict");
    const { getAccountBalanceCents, getPaymentAccountPosition } = require("./src/lib/accounts.ts");
    const { buildAccountStatementRows } = require("./src/lib/account-statement.ts");
    const { recordAccountPaymentSchema } = require("./src/lib/validation/accounts.ts");
    const { computeActivityTotals } = require("./src/lib/reporting.ts");
    const input = { accountId: "a", amountCents: "90", method: "CASH" };
    assert.equal(recordAccountPaymentSchema.parse(input).discountCents, 0);
    for (const discountCents of ["-1", "1.001", "NaN", "900000000"]) {
      assert.equal(recordAccountPaymentSchema.safeParse({ ...input, discountCents }).success, false);
    }
    const payment = { ...recordAccountPaymentSchema.parse({ ...input, discountCents: "10" }), id: "p", createdAt: new Date(1000) };
    const account = { openingBalanceCents: 10000, openingBalanceSetAt: new Date(0), orders: [], payments: [payment], salesReturns: [] };
    assert.equal(getAccountBalanceCents(account), 0);
    assert.equal(buildAccountStatementRows(account).at(-1).balanceCents, 0);
    assert.equal(computeActivityTotals([], [payment]).paymentsTotalCents, 9000);
    assert.deepEqual(getPaymentAccountPosition(account, payment), { previousBalanceCents: 10000, afterBalanceCents: 0 });
    payment.cancellation = { id: "r", cancelledAt: new Date(2000), reason: "test" };
    assert.equal(getAccountBalanceCents(account), 10000);
    assert.equal(buildAccountStatementRows(account).at(-1).balanceCents, 10000);
    assert.equal(computeActivityTotals([], [{ ...payment, isCancelled: true }]).paymentsTotalCents, 0);
  `], { stdio: "inherit" });
});
