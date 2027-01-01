try {
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
  if (self.firebase) {
    firebase.initializeApp({apiKey:"AIzaSyAGqDVu5LREODo6aVWSccwx7NlfRfqvrD8",authDomain:"smart-gear-admin.firebaseapp.com",projectId:"smart-gear-admin",storageBucket:"smart-gear-admin.firebasestorage.app",messagingSenderId:"836599899950",appId:"1:836599899950:web:f6642d618e34ce51f43cbf",measurementId:"G-1PSQG23919"});
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage(payload => {
      const n = payload.notification || payload.data || {};
      self.registration.showNotification(n.title || "SMART GEAR", {
        body: n.body || "নতুন আপডেট এসেছে।",
        icon: "/owner.webp",
        badge: "/owner.webp",
        data: { url: (payload.data && payload.data.route) || "/" },
        tag: (payload.data && payload.data.order_id) ? "sg-order-" + payload.data.order_id : "smart-gear-customer-update"
      });
    });
  }
} catch (e) { console.warn("Firebase background messaging unavailable:", e); }

const CACHE_NAME = "smart-gear-offline-v9";
const CORE = [
  "/", "/index.html", "/cart.html", "/orders.html", "/special-services.html",
  "/style.css", "/app.js", "/config.js", "/pwa.js", "/bd-locations.json",
  "/manifest.webmanifest", "/owner.webp", "/IMG_20261219_212357.png",
  "/network-mode.js", "/network-mode.css"
];

// Bound network waits so a slow mobile connection cannot hold a page indefinitely.
function fetchWithTimeout(request, timeoutMs) {
  return Promise.race([
    fetch(request),
    new Promise((_, reject) => setTimeout(() => reject(new Error("Network timeout")), timeoutMs))
  ]);
}

self.addEventListener("install", event => {
  event.waitUntil((async () => {
    const cache = await caches.open(CACHE_NAME);
    await Promise.all(CORE.map(async path => {
      try {
        const response = await fetchWithTimeout(new Request(path, { cache: "reload" }), 4500);
        if (response && response.ok) await cache.put(path, response);
      } catch (_) {}
    }));
    await self.skipWaiting();
  })());
});

self.addEventListener("activate", event => {
  event.waitUntil(
    caches.keys()
      .then(keys => Promise.all(keys.filter(key => key.startsWith("smart-gear-") && key !== CACHE_NAME).map(key => caches.delete(key))))
      .then(() => self.clients.claim())
  );
});

self.addEventListener("notificationclick", event => {
  event.notification.close();
  const route = event.notification.data && event.notification.data.url || "/";
  const target = new URL(route, self.location.origin);
  if (target.origin !== self.location.origin) return;
  event.waitUntil((async () => {
    const windows = await clients.matchAll({ type: "window", includeUncontrolled: true });
    for (const client of windows) {
      if (client.url.startsWith(self.location.origin)) {
        await client.focus();
        if ("navigate" in client) await client.navigate(target.href);
        return;
      }
    }
    await clients.openWindow(target.href);
  })());
});

self.addEventListener("fetch", event => {
  const request = event.request;
  if (request.method !== "GET") return;
  const url = new URL(request.url);

  if (request.destination === "image") {
    event.respondWith(
      caches.match(request).then(hit => hit || fetchWithTimeout(request, 8000).then(response => {
        if (response.ok || response.type === "opaque") {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }))
    );
    return;
  }

  if (url.origin !== self.location.origin) return;

  if (request.mode === "navigate") {
    event.respondWith(
      fetchWithTimeout(request, 4500).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match(request)) || (await caches.match("/")) || (await caches.match("/index.html")) || Response.error();
      })
    );
    return;
  }

  if (/\.(css|js|json|webmanifest|png|webp|jpg|jpeg|svg)$/i.test(url.pathname)) {
    event.respondWith(
      fetchWithTimeout(request, 4500).then(response => {
        if (response && response.ok) {
          const copy = response.clone();
          caches.open(CACHE_NAME).then(cache => cache.put(request, copy));
        }
        return response;
      }).catch(async () => {
        return (await caches.match(request)) || (await caches.match(url.pathname)) || Response.error();
      })
    );
  }
});
