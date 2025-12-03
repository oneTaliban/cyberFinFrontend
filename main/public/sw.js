// cyberFin Service Worker v2.0
// AI-Powered Financial Management PWA

const CACHE_NAME = 'cyberfin-v2.0';
const OFFLINE_URL = '/offline.html';
const API_CACHE_NAME = 'cyberfin-api-v1';

// Define critical assets for immediate caching
const PRECACHE_ASSETS = [
  '/',
  '/index.html',
  '/src/main.jsx',
  '/assets/cyberfin-logo.svg',
  '/assets/fonts/inter.woff2',
  '/assets/fonts/jetbrains-mono.woff2',
  '/manifest.json'
];

// Define API endpoints to cache
const API_ENDPOINTS = [
  '/api/expenses/summary',
  '/api/tasks/overview',
  '/api/user/profile'
];

// Install event - precache critical assets
self.addEventListener('install', event => {
  console.log('[cyberFin SW] Installing...');
  
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then(cache => {
        console.log('[cyberFin SW] Caching critical assets');
        return cache.addAll(PRECACHE_ASSETS);
      })
      .then(() => {
        console.log('[cyberFin SW] Installation complete');
        return self.skipWaiting();
      })
      .catch(error => {
        console.error('[cyberFin SW] Installation failed:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', event => {
  console.log('[cyberFin SW] Activating...');
  
  event.waitUntil(
    caches.keys().then(cacheNames => {
      return Promise.all(
        cacheNames.map(cacheName => {
          if (cacheName !== CACHE_NAME && cacheName !== API_CACHE_NAME) {
            console.log('[cyberFin SW] Deleting old cache:', cacheName);
            return caches.delete(cacheName);
          }
        })
      );
    })
    .then(() => {
      console.log('[cyberFin SW] Activation complete');
      return self.clients.claim();
    })
  );
});

// Fetch event - cache-first strategy for assets, network-first for API
self.addEventListener('fetch', event => {
  const url = new URL(event.request.url);
  
  // Handle API requests (network-first with cache fallback)
  if (API_ENDPOINTS.some(endpoint => url.pathname.includes(endpoint))) {
    event.respondWith(handleApiRequest(event.request));
    return;
  }
  
  // Handle navigation requests (cache-first, network fallback)
  if (event.request.mode === 'navigate') {
    event.respondWith(
      caches.match(event.request)
        .then(cachedResponse => {
          if (cachedResponse) {
            return cachedResponse;
          }
          
          return fetch(event.request)
            .then(response => {
              // Cache the response for future navigation
              return caches.open(CACHE_NAME)
                .then(cache => {
                  cache.put(event.request, response.clone());
                  return response;
                });
            })
            .catch(() => {
              // If offline and not in cache, show offline page
              return caches.match(OFFLINE_URL);
            });
        })
    );
    return;
  }
  
  // Handle static assets (cache-first with network update)
  if (event.request.destination === 'style' || 
      event.request.destination === 'script' ||
      event.request.destination === 'font' ||
      event.request.destination === 'image') {
    
    event.respondWith(
      caches.match(event.request)
        .then(cachedResponse => {
          const fetchPromise = fetch(event.request)
            .then(networkResponse => {
              // Update cache with fresh response
              caches.open(CACHE_NAME)
                .then(cache => {
                  cache.put(event.request, networkResponse.clone());
                });
              return networkResponse;
            })
            .catch(() => {
              // Return cached version if network fails
              return cachedResponse;
            });
          
          return cachedResponse || fetchPromise;
        })
    );
  }
});

// API request handler with stale-while-revalidate pattern
async function handleApiRequest(request) {
  const cache = await caches.open(API_CACHE_NAME);
  
  try {
    // Try network first
    const networkResponse = await fetch(request);
    
    // Cache successful API responses
    if (networkResponse.ok) {
      await cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    // Network failed, try cache
    const cachedResponse = await cache.match(request);
    
    if (cachedResponse) {
      console.log('[cyberFin SW] Serving API from cache:', request.url);
      return cachedResponse;
    }
    
    // No cache, return error
    return new Response(JSON.stringify({
      error: 'Network unavailable',
      message: 'Please check your connection',
      offline: true
    }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' }
    });
  }
}

// Background sync for offline expense/task creation
self.addEventListener('sync', event => {
  if (event.tag === 'sync-expenses') {
    console.log('[cyberFin SW] Background syncing expenses...');
    event.waitUntil(syncExpenses());
  }
  
  if (event.tag === 'sync-tasks') {
    console.log('[cyberFin SW] Background syncing tasks...');
    event.waitUntil(syncTasks());
  }
});

// Push notifications for financial alerts
self.addEventListener('push', event => {
  const data = event.data.json();
  
  const options = {
    body: data.body || 'cyberFin Notification',
    icon: '/pwa-192x192.png',
    badge: '/badge-96x96.png',
    tag: data.tag || 'cyberfin-notification',
    data: data.url || '/',
    actions: [
      {
        action: 'view',
        title: 'View Details'
      },
      {
        action: 'dismiss',
        title: 'Dismiss'
      }
    ]
  };
  
  event.waitUntil(
    self.registration.showNotification(data.title || 'cyberFin', options)
  );
});

// Notification click handler
self.addEventListener('notificationclick', event => {
  event.notification.close();
  
  if (event.action === 'view') {
    event.waitUntil(
      clients.openWindow(event.notification.data)
    );
  }
});

// Helper functions for background sync
async function syncExpenses() {
  // Implementation for syncing offline expenses
}

async function syncTasks() {
  // Implementation for syncing offline tasks
}