// Elite Auto Spa Service Worker - Offline Mode Support
const CACHE_NAME = 'elite-auto-spa-v1';
const CACHE_VERSION = '1.0.0';

// Static assets to cache
const STATIC_ASSETS = [
  '/',
  '/index.html',
  '/manifest.json',
  // Core app files will be cached by Vite's dynamic imports
];

// API endpoints to cache (only safe, non-sensitive endpoints)
const API_CACHE_PATTERNS = [
  '/api/tasks',
  '/api/weather',
  '/api/counts'
];

// Background sync queue for offline operations
let offlineQueue = [];

// Install event - cache static resources
self.addEventListener('install', (event) => {
  console.log('[SW] Installing service worker...');
  event.waitUntil(
    caches.open(CACHE_NAME)
      .then((cache) => {
        console.log('[SW] Caching static assets');
        return cache.addAll(STATIC_ASSETS);
      })
      .then(() => {
        console.log('[SW] Service worker installed successfully');
        return self.skipWaiting();
      })
      .catch((error) => {
        console.error('[SW] Installation failed:', error);
      })
  );
});

// Activate event - clean up old caches
self.addEventListener('activate', (event) => {
  console.log('[SW] Activating service worker...');
  event.waitUntil(
    caches.keys()
      .then((cacheNames) => {
        return Promise.all(
          cacheNames
            .filter((cacheName) => cacheName !== CACHE_NAME)
            .map((cacheName) => {
              console.log('[SW] Deleting old cache:', cacheName);
              return caches.delete(cacheName);
            })
        );
      })
      .then(() => {
        console.log('[SW] Service worker activated');
        return self.clients.claim();
      })
  );
});

// Fetch event - handle network requests
self.addEventListener('fetch', (event) => {
  const { request } = event;
  const url = new URL(request.url);

  // Skip non-GET requests for caching
  if (request.method !== 'GET') {
    // Handle POST/PUT/DELETE for offline queueing
    if (!navigator.onLine) {
      handleOfflineRequest(event);
      return;
    }
    return;
  }

  // Handle API requests
  if (url.pathname.startsWith('/api/')) {
    event.respondWith(handleAPIRequest(request));
    return;
  }

  // Handle static assets
  event.respondWith(handleStaticAssets(request));
});

// Handle API requests with cache-first strategy for read operations
async function handleAPIRequest(request) {
  const url = new URL(request.url);
  const shouldCache = API_CACHE_PATTERNS.some(pattern => 
    url.pathname.startsWith(pattern)
  );

  if (!shouldCache) {
    // Don't cache sensitive operations, just forward
    try {
      return await fetch(request);
    } catch (error) {
      return new Response(JSON.stringify({ error: 'Offline - Request failed' }), {
        status: 503,
        headers: { 'Content-Type': 'application/json' }
      });
    }
  }

  try {
    // Try network first for fresh data
    const networkResponse = await fetch(request.clone());
    
    if (networkResponse.ok) {
      // Cache successful response
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, networkResponse.clone());
      return networkResponse;
    }
    
    throw new Error('Network response not ok');
  } catch (error) {
    console.log('[SW] Network failed, trying cache for:', request.url);
    
    // Fall back to cache
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      // Create new response with offline indicator header (immutable headers fix)
      const body = await cachedResponse.blob();
      const headers = new Headers(cachedResponse.headers);
      headers.set('X-Offline-Response', 'true');
      return new Response(body, {
        status: cachedResponse.status,
        statusText: cachedResponse.statusText,
        headers: headers
      });
    }
    
    // Return offline response
    return new Response(JSON.stringify({ 
      error: 'Offline - No cached data available',
      offline: true 
    }), {
      status: 503,
      headers: { 
        'Content-Type': 'application/json',
        'X-Offline-Response': 'true'
      }
    });
  }
}

// Handle static assets with cache-first strategy
async function handleStaticAssets(request) {
  try {
    // Try cache first
    const cachedResponse = await caches.match(request);
    if (cachedResponse) {
      return cachedResponse;
    }

    // Try network
    const networkResponse = await fetch(request);
    
    if (networkResponse.ok) {
      // Cache the response
      const cache = await caches.open(CACHE_NAME);
      await cache.put(request, networkResponse.clone());
    }
    
    return networkResponse;
  } catch (error) {
    console.log('[SW] Failed to fetch asset:', request.url);
    
    // Return basic offline page for navigation requests
    if (request.mode === 'navigate') {
      return new Response(`
        <!DOCTYPE html>
        <html>
        <head>
          <title>Elite Auto Spa - Offline</title>
          <style>
            body { font-family: Arial, sans-serif; text-align: center; padding: 50px; }
            .offline-message { color: #666; }
            .retry-btn { 
              background: #007bff; color: white; border: none; 
              padding: 10px 20px; border-radius: 5px; cursor: pointer;
            }
          </style>
        </head>
        <body>
          <h1>Elite Auto Spa</h1>
          <div class="offline-message">
            <h2>You're currently offline</h2>
            <p>Please check your internet connection and try again.</p>
            <button class="retry-btn" onclick="location.reload()">Retry</button>
          </div>
        </body>
        </html>
      `, {
        headers: { 'Content-Type': 'text/html' }
      });
    }
    
    throw error;
  }
}

// Handle offline requests (POST/PUT/DELETE) - improved without navigator.onLine
function handleOfflineRequest(event) {
  console.log('[SW] Queueing offline request:', event.request.url);
  
  event.respondWith(
    Promise.resolve().then(async () => {
      try {
        // Try to fetch first, if it fails then queue
        const response = await fetch(event.request.clone());
        return response;
      } catch (error) {
        // Network failed, queue the request
        const requestClone = event.request.clone();
        const body = await requestClone.text();
        
        // Sanitize headers - remove sensitive information
        const sanitizedHeaders = {};
        for (const [key, value] of requestClone.headers.entries()) {
          if (!key.toLowerCase().includes('authorization') && 
              !key.toLowerCase().includes('cookie') &&
              !key.toLowerCase().includes('session')) {
            sanitizedHeaders[key] = value;
          }
        }
        
        // Add to offline queue
        const queueItem = {
          url: requestClone.url,
          method: requestClone.method,
          headers: sanitizedHeaders,
          body: body,
          timestamp: Date.now()
        };
        
        offlineQueue.push(queueItem);
        
        // Store queue in IndexedDB
        await storeOfflineQueue();
        
        // Notify client about queue update
        const clients = await self.clients.matchAll();
        clients.forEach(client => {
          client.postMessage({
            type: 'QUEUE_UPDATED',
            queueLength: offlineQueue.length
          });
        });
        
        // Return queued response
        return new Response(JSON.stringify({
          success: true,
          message: 'Request queued for when online',
          queued: true,
          timestamp: queueItem.timestamp
        }), {
          status: 202,
          headers: { 
            'Content-Type': 'application/json',
            'X-Offline-Queued': 'true'
          }
        });
      }
    })
  );
}

// Background sync for processing queued requests
self.addEventListener('sync', (event) => {
  console.log('[SW] Background sync triggered:', event.tag);
  
  if (event.tag === 'offline-sync') {
    event.waitUntil(processOfflineQueue());
  }
});

// Process queued offline requests
async function processOfflineQueue() {
  console.log('[SW] Processing offline queue...');
  
  // Load queue from IndexedDB
  await loadOfflineQueue();
  
  if (offlineQueue.length === 0) {
    console.log('[SW] No items in offline queue');
    return;
  }
  
  const results = [];
  
  for (const queueItem of offlineQueue) {
    try {
      console.log('[SW] Processing queued request:', queueItem.url);
      
      const response = await fetch(queueItem.url, {
        method: queueItem.method,
        headers: queueItem.headers,
        body: queueItem.body
      });
      
      if (response.ok) {
        console.log('[SW] Queued request successful:', queueItem.url);
        results.push({ ...queueItem, success: true });
      } else {
        console.error('[SW] Queued request failed:', queueItem.url, response.status);
        results.push({ ...queueItem, success: false, error: `HTTP ${response.status}` });
      }
    } catch (error) {
      console.error('[SW] Error processing queued request:', error);
      results.push({ ...queueItem, success: false, error: error.message });
    }
  }
  
  // Clear processed items
  offlineQueue = offlineQueue.filter(item => 
    !results.some(result => result.timestamp === item.timestamp && result.success)
  );
  
  // Update stored queue
  await storeOfflineQueue();
  
  // Notify clients about sync results
  const clients = await self.clients.matchAll();
  clients.forEach(client => {
    client.postMessage({
      type: 'OFFLINE_SYNC_COMPLETE',
      results: results
    });
  });
  
  console.log('[SW] Offline queue processing complete');
}

// IndexedDB operations for persistent queue storage
async function storeOfflineQueue() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EliteAutoSpaDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['offline_queue'], 'readwrite');
      const store = transaction.objectStore('offline_queue');
      
      store.clear();
      offlineQueue.forEach((item, index) => {
        store.add({ id: index, ...item });
      });
      
      transaction.oncomplete = () => resolve();
      transaction.onerror = () => reject(transaction.error);
    };
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('offline_queue')) {
        db.createObjectStore('offline_queue', { keyPath: 'id' });
      }
    };
  });
}

async function loadOfflineQueue() {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('EliteAutoSpaDB', 1);
    
    request.onerror = () => reject(request.error);
    request.onsuccess = () => {
      const db = request.result;
      const transaction = db.transaction(['offline_queue'], 'readonly');
      const store = transaction.objectStore('offline_queue');
      const getAllRequest = store.getAll();
      
      getAllRequest.onsuccess = () => {
        offlineQueue = getAllRequest.result.map(item => {
          const { id, ...queueItem } = item;
          return queueItem;
        });
        resolve();
      };
      
      getAllRequest.onerror = () => reject(getAllRequest.error);
    };
    
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains('offline_queue')) {
        db.createObjectStore('offline_queue', { keyPath: 'id' });
      }
    };
  });
}

// Note: SW doesn't receive online/offline events (window-only)
// Background sync is triggered by periodic retry and client messages instead

// Message handling from main app
self.addEventListener('message', (event) => {
  console.log('[SW] Received message:', event.data);
  
  if (event.data.type === 'SKIP_WAITING') {
    self.skipWaiting();
  } else if (event.data.type === 'GET_OFFLINE_STATUS') {
    event.ports[0].postMessage({
      isOffline: !navigator.onLine,
      queueLength: offlineQueue.length,
      cacheVersion: CACHE_VERSION
    });
  } else if (event.data.type === 'CLEAR_OFFLINE_QUEUE') {
    offlineQueue = [];
    storeOfflineQueue();
    event.ports[0].postMessage({ success: true });
  }
});

console.log('[SW] Service worker script loaded');