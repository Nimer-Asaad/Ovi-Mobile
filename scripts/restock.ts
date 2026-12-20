import { PrismaClient } from "@prisma/client";
import { available, pushService } from "../src/lib/restock";
import * as webpush from "web-push";
const prisma = new PrismaClient();
async function run() {
  webpush.setVapidDetails("https://ovimobile.net", process.env.VAPID_PUBLIC_KEY!, process.env.VAPID_PRIVATE_KEY!);
  const pending = await prisma.restockWatch.findMany({
    where: {
      nextTry: { lte: new Date() },
      user: { isActive: true, role: "WHOLESALE_MERCHANT", merchantProfile: { status: "APPROVED" } },
      product: available,
    },
    take: 100,
    orderBy: { nextTry: "asc" },
    include: { product: { select: { name: true, nameAr: true, sku: true } } },
  });
  for (const w of pending) {
    const where = { productId: w.productId, endpoint: w.endpoint, userId: w.userId, createdAt: w.createdAt };
    if (!pushService(w.endpoint)) continue;
    try {
      await webpush.sendNotification(
        { endpoint: w.endpoint, keys: { auth: w.auth, p256dh: w.p256dh } },
        JSON.stringify({ sku: w.product.sku, name: w.product.nameAr || w.product.name }),
        { TTL: 3600, timeout: 8000 },
      );
    } catch (error) {
      const status = (error as { statusCode?: number }).statusCode;
      if (status !== 410 && status !== 404) {
        console.error("Push delivery failed", status ?? "network");
        await prisma.restockWatch.updateMany({
          where,
          data: { attempts: { increment: 1 }, nextTry: new Date(Date.now() + 60000 * 2 ** Math.min(8, w.attempts)) },
        });
        continue;
      }
    }
    await prisma.restockWatch.deleteMany({ where });
  }
}
run()
  .catch(() => {
    console.error("Restock job failed");
    process.exitCode = 1;
  })
  .finally(() => prisma.$disconnect());
