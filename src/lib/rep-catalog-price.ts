import "server-only";
import { cookies } from "next/headers";
import { requireEffectiveRepresentative } from "@/lib/auth/impersonation";

export async function repCatalogPrice() {
  const { repId } = await requireEffectiveRepresentative();
  const key = "ovi_rep_prices_" + repId;
  const choice = (await cookies()).get(key)?.value;
  const mode = choice === "both" || choice === "wholesale" ? choice : "retail";
  return { key, mode } as const;
}
