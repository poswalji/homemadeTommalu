// Register before Firebase so a background click opens the exact review or dispute,
// even if an unrelated Tommalu tab is already running.
self.addEventListener('notificationclick', event => {
  const raw = event.notification.data;
  const data = raw?.FCM_MSG?.data || raw;
  const dispute = ['dispute_created','dispute_replied','dispute_resolved'].includes(data?.type);
  if (!dispute && !['review_created', 'review_replied'].includes(data?.type)) return;
  event.stopImmediatePropagation();
  event.notification.close();
  const role = data.type.endsWith('_created') ? '/admin' : '/customer';
  const target = new URL(role + (dispute ? '/disputes' : '/reviews'), self.location.origin);
  const id = dispute ? data.disputeId : data.reviewId;
  if (/^[a-f0-9]{24}$/i.test(id)) {
    if (dispute) target.pathname += '/' + id;
    else target.searchParams.set('reviewId', id);
    if (/^[a-f0-9]{24}$/i.test(data.notificationId)) target.searchParams.set('notice', data.notificationId);
  }
  event.waitUntil((async () => {
    const tabs = await self.clients.matchAll({ type: 'window', includeUncontrolled: true });
    const existing = tabs.find(tab => tab.url === target.href);
    if (existing) return existing.focus();
    return self.clients.openWindow(target.href);
  })());
});

// firebase-messaging-sw.js
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.8.0/firebase-messaging-compat.js');

// Initialize the Firebase app in the service worker by passing in
// your app's Firebase config object.
// https://firebase.google.com/docs/web/setup#config-object
const firebaseConfig = {
  apiKey: self.location.search.match(/apiKey=([^&]+)/)?.[1] || "AIzaSyBTtTW6g02fKfjm0xaO4PJyUYF0ax-Gr4c",
  authDomain: self.location.search.match(/authDomain=([^&]+)/)?.[1] || "tommalu-553e0.firebaseapp.com",
  projectId: self.location.search.match(/projectId=([^&]+)/)?.[1] || "tommalu-553e0",
  storageBucket: self.location.search.match(/storageBucket=([^&]+)/)?.[1] || "tommalu-553e0.firebasestorage.app",
  messagingSenderId: self.location.search.match(/messagingSenderId=([^&]+)/)?.[1] || "33897793800",
  appId: self.location.search.match(/appId=([^&]+)/)?.[1] || "1:33897793800:web:8e9ad37b4ee7f341bc44bd"
};

try {
  firebase.initializeApp(firebaseConfig);
  const messaging = firebase.messaging();

  // In-memory deduplication cache in SW to prevent duplicate background alerts
  const recentSwAlerts = new Map();

  messaging.onBackgroundMessage((payload) => {
    // Firebase displays notification payloads itself. Forward only a fresh order
    // to one running admin tab, without generating a second system notification.
    if (payload.notification) {
      const data = payload.data;
      if (data?.type !== 'new_order' || !data.orderId || data.url !== '/admin/orders') return;
      return self.clients.matchAll({type:'window', includeUncontrolled:true}).then(tabs => {
        const admin = tabs.find(tab => {
          const url = new URL(tab.url);
          return url.origin === self.location.origin && /^\/admin(?:\/|$)/.test(url.pathname);
        });
        admin?.postMessage({kind:'tommalu-admin-order', orderId:data.orderId,
          sentAt:Number(data.alertSentAt || payload.sentTime || Date.now())});
      });
    }
    const orderId = payload.data?.orderId || payload.data?.relatedId || '';
    const dedupeKey = String(payload.messageId || [orderId,payload.data?.type,payload.data?.title,payload.data?.body].join('|'));

    const now = Date.now();
    const lastShown = recentSwAlerts.get(dedupeKey);
    if (lastShown && (now - lastShown < 60000)) {
      console.log('[firebase-messaging-sw.js] Duplicate alert suppressed for:', dedupeKey);
      return;
    }
    recentSwAlerts.set(dedupeKey, now);

    const notificationTitle = payload.notification?.title || payload.data?.title || 'Tommalu Notification';
    const notificationOptions = {
      body: payload.notification?.body || payload.data?.body || payload.data?.message || 'You have a new update.',
      icon: '/icons/icon-192x192.png',
      badge: '/icons/icon-192x192.png',
      vibrate: [200, 100, 200],
      tag: orderId ? `order-${orderId}` : dedupeKey,
      renotify: false,
      data: payload.data || {}
    };

    return self.registration.showNotification(notificationTitle, notificationOptions);
  });
} catch (e) {
  console.log("Failed to initialize Firebase Messaging SW", e);
}

// Handle notification click
self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  const urlToOpen = new URL(event.notification.data?.url || '/', self.location.origin).href;

  if(new URL(urlToOpen).origin!==self.location.origin)return;
  event.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(windowClients => {
      // Check if there is already a window/tab open with the target URL
      for (let i = 0; i < windowClients.length; i++) {
        const client = windowClients[i];
        if (client.url === urlToOpen && 'focus' in client) {
          return client.focus();
        }
      }
      // If not, open a new window/tab
      if (clients.openWindow) {
        return clients.openWindow(urlToOpen);
      }
    })
  );
});

// Never retain authenticated pages or intercept API and navigation requests.
self.addEventListener('install',event=>event.waitUntil(self.skipWaiting()));
self.addEventListener('activate',event=>event.waitUntil((async()=>{
  for(const key of await caches.keys()) if(/^tommalu-pwa-v[12]$/.test(key)) await caches.delete(key);
  await self.clients.claim();
})()));
