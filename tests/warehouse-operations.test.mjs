import test from "node:test";
import assert from "node:assert/strict";
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const load = require("tsx/cjs/api").require;
const { adjusted } = load("../src/app/admin/products/prices/price.ts", import.meta.url);
const { bulkStockMovementSchema } = load("../src/lib/validation/inventory.ts", import.meta.url);
const { repStockTransferBatchSchema } = load("../src/lib/validation/reps.ts", import.meta.url);
const { pushService } = load("../src/lib/restock.ts", import.meta.url);
test("warehouse and car loads allow 500 lines but reject overflow", () => {
  const items = Array.from({ length: 501 }, (_, n) => ({ productId: "p" + n, quantity: 1 }));
  for (const schema of [bulkStockMovementSchema, repStockTransferBatchSchema]) {
    assert.equal(schema.safeParse({ items: items.slice(1) }).success, true);
    assert.equal(schema.safeParse({ items }).success, false);
  }
});
test("round changes to cents and enforce the three price tiers", () => {
  const p = { retailPriceCents: 2000, wholesalePriceCents: 1500, superWholesalePriceCents: 1000 };
  assert.equal(adjusted(p, "all", true, 1000).wholesalePriceCents, 1650);
  assert.equal(adjusted(p, "wholesalePriceCents", false, -501), null);
  assert.equal(adjusted(p, "superWholesalePriceCents", false, -1000), null);
  assert.equal(adjusted(p, "retailPriceCents", false, 34).retailPriceCents, 2034);
});
test("push is restricted to browser endpoints", () => {
  assert.equal(pushService("https://fcm.googleapis.com/fcm/send/subscription"), true);
  assert.equal(pushService("https://example.com/push"), false);
  assert.equal(pushService("http://web.push.apple.com/test"), false);
});
