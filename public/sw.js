try {
  importScripts("https://www.gstatic.com/firebasejs/10.14.1/firebase-app-compat.js","https://www.gstatic.com/firebasejs/10.14.1/firebase-messaging-compat.js");
  if (self.firebase) {
    firebase.initializeApp({apiKey:"AIzaSyAGqDVu5LREODo6aVWSccwx7NlfRfqvrD8",authDomain:"smart-gear-admin.firebaseapp.com",projectId:"smart-gear-admin",storageBucket:"smart-gear-admin.firebasestorage.app",messagingSenderId:"836599899950",appId:"1:836599899950:web:f6642d618e34ce51f43cbf",measurementId:"G-1PSQG23919"});
    const messaging = firebase.messaging();
    messaging.onBackgroundMessage(payload => {
      const n = payload.notification || {};
      self.registration.showNotification(n.title || "SMART GEAR", {
        body: n.body || "নতুন আপডেট এসেছে।",
        icon: "/owner.webp",
        badge: "/owner.webp",
        data: { url: (payload.data && payload.data.route) || "/" },
        tag: "smart-gear-customer-update"
      });
    });
  }
} catch (e) { console.warn("Firebase background messaging unavailable:", e); }

const CACHE_NAME='smart-gear-offline-v4';
const CORE=['/','/index.html','/cart.html','/orders.html','/special-services.html','/style.css','/app.js','/config.js','/pwa.js','/bd-locations.json','/manifest.webmanifest','/owner.webp','/IMG_20261219_212357.png','/network-mode.js','/network-mode.css'];
self.addEventListener('install',event=>{event.waitUntil(caches.open(CACHE_NAME).then(cache=>cache.addAll(CORE.map(url=>new Request(url,{cache:'reload'}))).catch(()=>{})).then(()=>self.skipWaiting()));});
self.addEventListener('activate',event=>{event.waitUntil(caches.keys().then(keys=>Promise.all(keys.filter(key=>key.startsWith('smart-gear-')&&key!==CACHE_NAME).map(key=>caches.delete(key)))).then(()=>self.clients.claim()));});
self.addEventListener('notificationclick',event=>{event.notification.close();const route=event.notification.data&&event.notification.data.url||'/';const target=new URL(route,self.location.origin);if(target.origin!==self.location.origin)return;event.waitUntil((async()=>{const windows=await clients.matchAll({type:'window',includeUncontrolled:true});for(const client of windows){if(client.url.startsWith(self.location.origin)){await client.focus();if('navigate'in client)await client.navigate(target.href);return;}}await clients.openWindow(target.href);})());});
self.addEventListener('fetch',event=>{const req=event.request;if(req.method!=='GET')return;const url=new URL(req.url);if(req.destination==='image'){event.respondWith(caches.match(req).then(hit=>hit||fetch(req).then(res=>{if(res.ok||res.type==='opaque'){const copy=res.clone();caches.open(CACHE_NAME).then(c=>c.put(req,copy));}return res;})));return;}if(url.origin!==self.location.origin)return;if(req.mode==='navigate'){event.respondWith(fetch(req).then(res=>{const copy=res.clone();caches.open(CACHE_NAME).then(c=>c.put(req,copy));return res;}).catch(()=>caches.match(req).then(hit=>hit||caches.match('/index.html'))));return;}if(/\.(css|js|json|webmanifest|png|webp|jpg|jpeg|svg)$/i.test(url.pathname)){event.respondWith(fetch(req).then(res=>{if(res.ok){const copy=res.clone();caches.open(CACHE_NAME).then(c=>c.put(req,copy));}return res;}).catch(()=>caches.match(req)));}});
