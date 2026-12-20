import type { Prisma } from "@prisma/client";
const stock = { quantity: { gt: 0 }, location: { isDefault: true } };
export const available = {
  isActive: true,
  isStorefrontVisible: true,
  OR: [
    {
      variantMode: "PHONE_COMPATIBILITY",
      variantAllocationStatus: "READY",
      variants: { some: { isActive: true, inventoryItems: { some: stock } } },
    },
    {
      inventoryTrackingMode: "DEVICE_MODEL_COLOR",
      deviceColorVariants: { some: { isActive: true, inventoryItems: { some: stock } } },
    },
    {
      variantMode: "NONE",
      inventoryTrackingMode: "TOTAL_STOCK",
      inventoryItems: { some: { ...stock, variantId: null, deviceColorVariantId: null } },
    },
  ],
} satisfies Prisma.ProductWhereInput;
export function pushService(endpoint: string) {
  try {
    const url = new URL(endpoint);
    return (
      url.protocol === "https:" &&
      !url.port &&
      !url.username &&
      !url.password &&
      !url.hash &&
      url.href === endpoint &&
      ["fcm.googleapis.com", "updates.push.services.mozilla.com", "web.push.apple.com"].includes(url.hostname)
    );
  } catch {
    return false;
  }
}
