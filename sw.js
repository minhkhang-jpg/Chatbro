
const CACHE = 'mika-v1';

const ASSETS = [
  '/',
  '/manifest.webmanifest',
  '/icon-192.png',
  '/logo.png'
];

// CÀI ĐẶT SERVICE WORKER
self.addEventListener('install', event => {
  event.waitUntil(
    (async () => {
      const cache = await caches.open(CACHE);

      // Không để thiếu một tệp làm hỏng toàn bộ quá trình cài đặt.
      await Promise.allSettled(
        ASSETS.map(url =>
          cache.add(url)
        )
      );

      await self.skipWaiting();
    })()
  );
});

// KÍCH HOẠT
self.addEventListener('activate', event => {
  event.waitUntil(
    (async () => {
      const keys = await caches.keys();

      await Promise.all(
        keys
          .filter(key => key !== CACHE)
          .map(key => caches.delete(key))
      );

      await self.clients.claim();
    })()
  );
});

// TẢI TRANG - ƯU TIÊN MẠNG
self.addEventListener('fetch', event => {
  const request = event.request;
  const url = new URL(request.url);

  if (
    request.method !== 'GET' ||
    url.origin !== self.location.origin ||
    url.pathname.startsWith('/api') ||
    url.pathname.startsWith('/uploads') ||
    url.pathname === '/ws'
  ) {
    return;
  }

  event.respondWith(
    fetch(request)
      .then(response => {
        if (response && response.ok) {
          const copy = response.clone();

          caches.open(CACHE).then(cache => {
            cache.put(request, copy).catch(() => {});
          });
        }

        return response;
      })
      .catch(async () => {
        const cached = await caches.match(request);

        if (cached) return cached;

        return caches.match('/');
      })
  );
});

// NHẬN THÔNG BÁO PUSH
self.addEventListener('push', event => {
  event.waitUntil(
    (async () => {
      let data = {};

      try {
        if (event.data) {
          data = event.data.json();
        }
      } catch (error) {
        try {
          data = {
            body: event.data.text()
          };
        } catch (_) {}
      }

      const conv = data.conv ?? '';

      const title =
        data.title || 'Bạn có tin nhắn mới';

      const body =
        data.body || 'Bạn vừa nhận được một tin nhắn.';

      await self.registration.showNotification(title, {
        body,
        icon: '/icon-192.png',
        badge: '/icon-192.png',
        tag: 'conversation-' + conv,
        data: {
          conv,
          url: '/#c' + conv
        },
        renotify: false
      });
    })()
  );
});

// NHẤN VÀO THÔNG BÁO
self.addEventListener('notificationclick', event => {
  event.notification.close();

  event.waitUntil(
    (async () => {
      const data = event.notification.data || {};

      const url = new URL(
        data.url || '/#c' + (data.conv ?? ''),
        self.location.origin
      ).href;

      const windows = await self.clients.matchAll({
        type: 'window',
        includeUncontrolled: true
      });

      for (const client of windows) {
        if (client.url.startsWith(self.location.origin)) {
          const navigated = await client.navigate(url);

          if (navigated) {
            await navigated.focus();
            return;
          }

          await client.focus();
          return;
        }
      }

      await self.clients.openWindow(url);
    })()
  );
});
