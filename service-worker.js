// ==================== 水产记账本 - Service Worker ====================
// Cache-First 离线缓存策略

const CACHE_NAME = 'seafood-accounting-v1';

// 预缓存资源列表
const PRECACHE_URLS = [
  './index.html',
  './manifest.json',
  './service-worker.js'
];

// ===== 安装事件：预缓存核心资源 =====
self.addEventListener('install', (event) => {
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        return cache.addAll(PRECACHE_URLS);
      })
      .then(() => {
        // 跳过等待，立即激活新版本
        return self.skipWaiting();
      })
  );
});

// ===== 激活事件：清理旧缓存 =====
self.addEventListener('activate', (event) => {
  event.waitUntil(
    caches.keys().then((cacheNames) => {
      return Promise.all(
        cacheNames
          .filter((name) => name !== CACHE_NAME)
          .map((name) => caches.delete(name))
      );
    }).then(() => {
      // 立即控制所有客户端
      return self.clients.claim();
    })
  );
});

// ===== 拦截请求：Cache-First =====
self.addEventListener('fetch', (event) => {
  // 仅处理 GET 请求
  if (event.request.method !== 'GET') return;

  // 不缓存非 http(s) 请求（如 chrome-extension://）
  if (!event.request.url.startsWith('http')) return;

  event.respondWith(
    caches.match(event.request)
      .then((cachedResponse) => {
        // 缓存命中：直接返回
        if (cachedResponse) {
          return cachedResponse;
        }

        // 缓存未命中：从网络获取并缓存
        return fetch(event.request)
          .then((networkResponse) => {
            // 只缓存有效响应
            if (!networkResponse || networkResponse.status !== 200 || networkResponse.type !== 'basic') {
              return networkResponse;
            }

            // 克隆响应（流只能消费一次）
            const responseToCache = networkResponse.clone();

            caches.open(CACHE_NAME)
              .then((cache) => {
                // 限制缓存大小：只缓存自身源下的请求
                if (event.request.url.startsWith(self.location.origin)) {
                  cache.put(event.request, responseToCache);
                }
              });

            return networkResponse;
          })
          .catch(() => {
            // 网络故障时：返回离线提示
            return new Response('网络连接失败，请检查网络后重试', {
              status: 503,
              statusText: 'Service Unavailable'
            });
          });
      })
  );
});
