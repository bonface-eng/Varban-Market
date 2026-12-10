import { NextResponse } from "next/server";
import { firebaseConfig } from "@/firebase/config";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET() {
  const safeConfig = JSON.stringify({
    apiKey: firebaseConfig.apiKey,
    authDomain: firebaseConfig.authDomain,
    projectId: firebaseConfig.projectId,
    storageBucket: firebaseConfig.storageBucket,
    messagingSenderId: firebaseConfig.messagingSenderId,
    appId: firebaseConfig.appId,
  });

  const script = `/* Skydale Global Market Firebase Cloud Messaging Service Worker */
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/11.4.0/firebase-messaging-compat.js');

try {
  if (!firebase.apps.length) {
    firebase.initializeApp(${safeConfig});
  }
  const messaging = firebase.messaging();

  messaging.onBackgroundMessage(function(payload) {
    const data = (payload && payload.data) || {};
    const notif = (payload && payload.notification) || {};
    const title = notif.title || data.title || 'Varban Price Alert';
    const body = notif.body || data.body || 'A tracked market reached your target price.';
    const rawLink = typeof data.link === 'string' && data.link.startsWith('/') ? data.link : '/client/alerts';

    return self.registration.showNotification(title, {
      body: body,
      icon: '/assets/sgm-logo.svg',
      badge: '/assets/sgm-logo.svg',
      tag: data.alertId ? 'price-alert-' + data.alertId : 'varban-price-alert',
      data: { link: rawLink, symbol: data.symbol || '', alertId: data.alertId || '' }
    });
  });
} catch (err) {
  console.warn('[FCM SW] Initialization fallback active:', err);
}

self.addEventListener('install', function() {
  self.skipWaiting();
});

self.addEventListener('activate', function(event) {
  event.waitUntil(self.clients.claim());
});

self.addEventListener('notificationclick', function(event) {
  event.notification.close();
  const rawLink = event.notification && event.notification.data && typeof event.notification.data.link === 'string'
    ? event.notification.data.link
    : '/client/alerts';
  const targetPath = rawLink.startsWith('/') ? rawLink : '/client/alerts';

  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function(clientList) {
      for (let i = 0; i < clientList.length; i++) {
        const client = clientList[i];
        if ('focus' in client) {
          client.focus();
          if ('navigate' in client) {
            return client.navigate(targetPath);
          }
          return client;
        }
      }
      if (self.clients.openWindow) {
        return self.clients.openWindow(targetPath);
      }
      return undefined;
    })
  );
});
`;

  return new NextResponse(script, {
    status: 200,
    headers: {
      "Content-Type": "application/javascript; charset=utf-8",
      "Cache-Control": "no-cache, no-store, must-revalidate",
      "Service-Worker-Allowed": "/",
    },
  });
}
