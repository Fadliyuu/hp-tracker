// Service Worker untuk background tracking
const CACHE_NAME = 'phone-tracker-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/style.css',
    '/script.js'
];

// Install event
self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                console.log('Cache dibuka');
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

// Background sync untuk tracking data
self.addEventListener('sync', event => {
    if (event.tag === 'background-sync') {
        event.waitUntil(doBackgroundSync());
    }
});

async function doBackgroundSync() {
    try {
        // Implementasi background sync
        console.log('Background sync berjalan');
        
        // Kirim data tracking yang tertunda
        const pendingData = await getPendingTrackingData();
        if (pendingData.length > 0) {
            await sendPendingData(pendingData);
        }
    } catch (error) {
        console.error('Background sync gagal:', error);
    }
}

async function getPendingTrackingData() {
    // Ambil data dari IndexedDB
    return new Promise((resolve) => {
        const request = indexedDB.open('PhoneTrackerDB', 1);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['trackingData'], 'readonly');
            const store = transaction.objectStore('trackingData');
            const getAllRequest = store.getAll();
            
            getAllRequest.onsuccess = () => {
                resolve(getAllRequest.result);
            };
        };
    });
}

async function sendPendingData(data) {
    // Kirim data ke server
    try {
        const response = await fetch('/api/tracking', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json',
            },
            body: JSON.stringify(data)
        });
        
        if (response.ok) {
            console.log('Data berhasil dikirim ke server');
            // Hapus data yang sudah terkirim
            await clearPendingData();
        }
    } catch (error) {
        console.error('Gagal mengirim data:', error);
    }
}

async function clearPendingData() {
    // Hapus data dari IndexedDB setelah berhasil dikirim
    return new Promise((resolve) => {
        const request = indexedDB.open('PhoneTrackerDB', 1);
        request.onsuccess = () => {
            const db = request.result;
            const transaction = db.transaction(['trackingData'], 'readwrite');
            const store = transaction.objectStore('trackingData');
            const clearRequest = store.clear();
            
            clearRequest.onsuccess = () => {
                resolve();
            };
        };
    });
}

// Push notification untuk alert
self.addEventListener('push', event => {
    const options = {
        body: event.data ? event.data.text() : 'Notifikasi dari Aplikasi Pelacak HP',
        icon: '/icon-192x192.png',
        badge: '/badge-72x72.png',
        vibrate: [100, 50, 100],
        data: {
            dateOfArrival: Date.now(),
            primaryKey: 1
        },
        actions: [
            {
                action: 'explore',
                title: 'Lihat Detail',
                icon: '/icon-192x192.png'
            },
            {
                action: 'close',
                title: 'Tutup',
                icon: '/icon-192x192.png'
            }
        ]
    };

    event.waitUntil(
        self.registration.showNotification('Aplikasi Pelacak HP', options)
    );
});

// Handle notification click
self.addEventListener('notificationclick', event => {
    event.notification.close();

    if (event.action === 'explore') {
        event.waitUntil(
            clients.openWindow('/')
        );
    }
});

