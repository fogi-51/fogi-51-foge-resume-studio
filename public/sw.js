self.addEventListener("push", event => {
  let payload = {};
  try { payload = event.data ? event.data.json() : {}; } catch { payload = { body: event.data ? event.data.text() : "" }; }
  const title = typeof payload.title === "string" ? payload.title : "FOGE Career Reminder";
  const body = typeof payload.body === "string" ? payload.body : "You have a career reminder.";
  const path = typeof payload.url === "string" && payload.url.startsWith("/") ? payload.url : "/career";
  event.waitUntil(self.registration.showNotification(title, {
    body,
    icon: "/icon-192.png",
    badge: "/icon-192.png",
    data: { path },
    tag: typeof payload.tag === "string" ? payload.tag : "foge-career-reminder"
  }));
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const path = event.notification.data && typeof event.notification.data.path === "string" &&
    event.notification.data.path.startsWith("/") ? event.notification.data.path : "/career";
  event.waitUntil(clients.matchAll({ type: "window", includeUncontrolled: true }).then(windows => {
    const existing = windows.find(client => new URL(client.url).origin === self.location.origin);
    if (existing) return existing.navigate(path).then(() => existing.focus());
    return clients.openWindow(path);
  }));
});
