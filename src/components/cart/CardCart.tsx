import { getSession } from "@/lib/auth/session";
import { getCartEligibility } from "@/lib/cart";
import { prisma } from "@/lib/prisma";
import { ShoppingProvider } from "./ShoppingProvider";

export async function CardCart({ children }: { children: React.ReactNode }) {
  const user = await getSession();
  const lines = user && getCartEligibility(user) === "eligible"
    ? await prisma.cartItem.findMany({
        where: { cart: { userId: user.id } },
        select: { id: true, productId: true, quantity: true, colorId: true, variantId: true, deviceColorVariantId: true },
      })
    : [];
  return <ShoppingProvider lines={lines}>{children}</ShoppingProvider>;
}
