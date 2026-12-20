export const tiers = {
  retailPriceCents: "المفرق",
  wholesalePriceCents: "الجملة",
  superWholesalePriceCents: "جملة الجملة",
};
export type Tier = keyof typeof tiers;
export type Prices = Record<Tier, number>;
export function adjusted(p: Prices, tier: Tier | "all", percent: boolean, delta: number) {
  const next = {
    retailPriceCents: p.retailPriceCents,
    wholesalePriceCents: p.wholesalePriceCents,
    superWholesalePriceCents: p.superWholesalePriceCents,
  };
  for (const key of Object.keys(tiers) as Tier[]) {
    if (tier === "all" || key === tier) next[key] += percent ? Math.round((next[key] * delta) / 10000) : delta;
  }
  return next.retailPriceCents <= 2147483647 &&
    next.retailPriceCents >= next.wholesalePriceCents &&
    next.wholesalePriceCents >= next.superWholesalePriceCents &&
    next.superWholesalePriceCents > 0
    ? next
    : null;
}
