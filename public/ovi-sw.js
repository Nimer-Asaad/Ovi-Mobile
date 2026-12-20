self.addEventListener("push", (event) => {
  const data = event.data.json();
  event.waitUntil(
    self.registration.showNotification("Ovi Mobile", {
      body: "رجع " + data.name + " للمخزون. اضغط لعرض المنتج.",
      icon: "/ovi-192.png",
      dir: "rtl",
      lang: "ar",
      tag: "stock-" + data.sku,
      data: { sku: data.sku },
    }),
  );
});
self.addEventListener("notificationclick", (event) => {
  event.notification.close();
  event.waitUntil(self.clients.openWindow("/products/" + encodeURIComponent(event.notification.data.sku)));
});
