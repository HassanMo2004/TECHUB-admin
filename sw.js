// Service Worker for Real-time Notifications
// This handles background notifications and real-time updates

const CACHE_NAME = 'techhub-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/admin.html',
    '/styles.css',
    '/script.js',
    '/firebase-config.js'
];

// Install event
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Opened cache');
                return cache.addAll(urlsToCache);
            })
    );
});

// Fetch event
self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // Return cached version or fetch from network
                return response || fetch(event.request);
            })
    );
});

// Background sync for notifications
self.addEventListener('sync', event => {
    if (event.tag === 'background-sync') {
        event.waitUntil(doBackgroundSync());
    }
});

// Push notification event
self.addEventListener('push', event => {
    const options = {
        body: event.data ? event.data.text() : 'New update available!',
        icon: '/favicon.ico',
        badge: '/favicon.ico',
        vibrate: [100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'explore',
                title: 'View Details',
                icon: '/favicon.ico'
            },
            {
                action: 'close',
                title: 'Close',
                icon: '/favicon.ico'
            }
        ]
    };

    event.waitUntil(
        self.registration.showNotification('TechHub Admin', options)
    );
});

// Notification click event
self.addEventListener('notificationclick', event => {
    event.notification.close();

    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('/admin.html')
        );
    }
});

// Background sync function
async function doBackgroundSync() {
    try {
        // Check for new orders
        const response = await fetch('/api/check-orders');
        const data = await response.json();
        
        if (data.newOrders) {
            self.registration.showNotification('New Orders Available', {
                body: `${data.newOrders} new orders received`,
                icon: '/favicon.ico',
                badge: '/favicon.ico'
            });
        }
    } catch (error) {
        console.log('Background sync failed:', error);
    }
}

// Message event for communication with main thread
self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
        self.skipWaiting();
    }
    
    if (event.data && event.data.type === 'CHECK_ORDERS') {
        event.waitUntil(checkForNewOrders());
    }
});

// Check for new orders function
async function checkForNewOrders() {
    try {
        // In a real implementation, this would check a server
        // For now, we'll use a simple approach
        const lastCheck = await getLastCheckTime();
        const currentTime = Date.now();
        
        // Update last check time
        await setLastCheckTime(currentTime);
        
        // Notify all clients
        const clients = await self.clients.matchAll();
        clients.forEach(client => {
            client.postMessage({
                type: 'NEW_ORDERS_CHECK',
                timestamp: currentTime
            });
        });
    } catch (error) {
        console.log('Check for new orders failed:', error);
    }
}

// Helper functions for storage
async function getLastCheckTime() {
    const cache = await caches.open('techhub-data');
    const response = await cache.match('last-check');
    if (response) {
        return parseInt(await response.text());
    }
    return 0;
}

async function setLastCheckTime(timestamp) {
    const cache = await caches.open('techhub-data');
    const response = new Response(timestamp.toString());
    await cache.put('last-check', response);
} 