class PhoneTracker {
    constructor() {
        this.isTracking = false;
        this.locationWatchId = null;
        this.cameraStream = null;
        this.screenStream = null;
        this.permissions = {
            location: false,
            camera: false,
            screen: false
        };
        
        this.initializeElements();
        this.attachEventListeners();
        this.log('Aplikasi pelacak HP dimulai', 'info');
    }

    initializeElements() {
        // Tombol izin
        this.locationBtn = document.getElementById('locationBtn');
        this.cameraBtn = document.getElementById('cameraBtn');
        this.screenBtn = document.getElementById('screenBtn');
        
        // Status izin
        this.locationStatus = document.getElementById('locationStatus');
        this.cameraStatus = document.getElementById('cameraStatus');
        this.screenStatus = document.getElementById('screenStatus');
        
        // Tombol kontrol
        this.startTrackingBtn = document.getElementById('startTracking');
        this.stopTrackingBtn = document.getElementById('stopTracking');
        
        // Elemen informasi
        this.latitudeEl = document.getElementById('latitude');
        this.longitudeEl = document.getElementById('longitude');
        this.accuracyEl = document.getElementById('accuracy');
        this.lastLocationUpdateEl = document.getElementById('lastLocationUpdate');
        this.cameraFeed = document.getElementById('cameraFeed');
        this.screenFeed = document.getElementById('screenFeed');
        this.cameraStatusText = document.getElementById('cameraStatusText');
        this.screenStatusText = document.getElementById('screenStatusText');
        
        // Log container
        this.logContainer = document.getElementById('logContainer');
    }

    attachEventListeners() {
        this.locationBtn.addEventListener('click', () => this.requestLocationPermission());
        this.cameraBtn.addEventListener('click', () => this.requestCameraPermission());
        this.screenBtn.addEventListener('click', () => this.requestScreenPermission());
        this.startTrackingBtn.addEventListener('click', () => this.startTracking());
        this.stopTrackingBtn.addEventListener('click', () => this.stopTracking());
    }

    async requestLocationPermission() {
        try {
            this.log('Meminta izin akses lokasi...', 'info');
            this.locationBtn.disabled = true;
            this.locationBtn.textContent = 'Meminta izin...';
            
            if (!navigator.geolocation) {
                throw new Error('Geolocation tidak didukung oleh browser ini');
            }

            const position = await this.getCurrentPosition();
            this.permissions.location = true;
            this.updateLocationStatus('granted', 'Diizinkan');
            this.log('Izin lokasi berhasil diberikan', 'success');
            this.startLocationTracking();
            
        } catch (error) {
            this.permissions.location = false;
            this.updateLocationStatus('denied', 'Ditolak');
            this.log(`Gagal mendapatkan izin lokasi: ${error.message}`, 'error');
        } finally {
            this.locationBtn.disabled = false;
            this.locationBtn.textContent = '📍 Aktifkan Lokasi';
        }
    }

    getCurrentPosition() {
        return new Promise((resolve, reject) => {
            navigator.geolocation.getCurrentPosition(resolve, reject, {
                enableHighAccuracy: true,
                timeout: 10000,
                maximumAge: 0
            });
        });
    }

    async requestCameraPermission() {
        try {
            this.log('Meminta izin akses kamera...', 'info');
            this.cameraBtn.disabled = true;
            this.cameraBtn.textContent = 'Meminta izin...';
            
            this.cameraStream = await navigator.mediaDevices.getUserMedia({
                video: {
                    width: { ideal: 1280 },
                    height: { ideal: 720 },
                    facingMode: 'user'
                },
                audio: false
            });
            
            this.cameraFeed.srcObject = this.cameraStream;
            this.cameraFeed.style.display = 'block';
            this.cameraStatusText.style.display = 'none';
            
            this.permissions.camera = true;
            this.updateCameraStatus('granted', 'Diizinkan');
            this.log('Izin kamera berhasil diberikan', 'success');
            
        } catch (error) {
            this.permissions.camera = false;
            this.updateCameraStatus('denied', 'Ditolak');
            this.log(`Gagal mendapatkan izin kamera: ${error.message}`, 'error');
        } finally {
            this.cameraBtn.disabled = false;
            this.cameraBtn.textContent = '📷 Aktifkan Kamera';
        }
    }

    async requestScreenPermission() {
        try {
            this.log('Meminta izin akses layar...', 'info');
            this.screenBtn.disabled = true;
            this.screenBtn.textContent = 'Meminta izin...';
            
            // Cek dukungan screen capture
            if (!navigator.mediaDevices.getDisplayMedia) {
                throw new Error('Screen capture tidak didukung oleh browser ini');
            }
            
            this.screenStream = await navigator.mediaDevices.getDisplayMedia({
                video: {
                    width: { ideal: 1920 },
                    height: { ideal: 1080 }
                },
                audio: false
            });
            
            this.screenFeed.srcObject = this.screenStream;
            this.screenFeed.style.display = 'block';
            this.screenStatusText.style.display = 'none';
            
            this.permissions.screen = true;
            this.updateScreenStatus('granted', 'Diizinkan');
            this.log('Izin layar berhasil diberikan', 'success');
            
            // Handle ketika user menghentikan screen sharing
            this.screenStream.getVideoTracks()[0].addEventListener('ended', () => {
                this.permissions.screen = false;
                this.updateScreenStatus('denied', 'Dihentikan');
                this.screenFeed.style.display = 'none';
                this.screenStatusText.style.display = 'block';
                this.screenStatusText.textContent = 'Layar tidak dibagikan';
                this.log('Screen sharing dihentikan oleh user', 'warning');
            });
            
        } catch (error) {
            this.permissions.screen = false;
            this.updateScreenStatus('denied', 'Ditolak');
            this.log(`Gagal mendapatkan izin layar: ${error.message}`, 'error');
        } finally {
            this.screenBtn.disabled = false;
            this.screenBtn.textContent = '🖥️ Aktifkan Layar';
        }
    }

    startLocationTracking() {
        if (this.locationWatchId) {
            clearInterval(this.locationWatchId);
        }
        
        this.locationWatchId = setInterval(() => {
            this.getCurrentPosition()
                .then(position => this.updateLocationInfo(position))
                .catch(error => this.log(`Error tracking lokasi: ${error.message}`, 'error'));
        }, 5000); // Update setiap 5 detik
    }

    updateLocationInfo(position) {
        const { latitude, longitude, accuracy } = position.coords;
        const timestamp = new Date().toLocaleString('id-ID');
        
        this.latitudeEl.textContent = latitude.toFixed(6);
        this.longitudeEl.textContent = longitude.toFixed(6);
        this.accuracyEl.textContent = Math.round(accuracy);
        this.lastLocationUpdateEl.textContent = timestamp;
        
        this.log(`Lokasi diperbarui: ${latitude.toFixed(4)}, ${longitude.toFixed(4)}`, 'info');
    }

    startTracking() {
        if (!this.permissions.location && !this.permissions.camera && !this.permissions.screen) {
            this.log('Harap berikan setidaknya satu izin sebelum memulai pelacakan', 'warning');
            return;
        }

        this.isTracking = true;
        this.startTrackingBtn.disabled = true;
        this.stopTrackingBtn.disabled = false;
        
        this.log('Pelacakan dimulai', 'success');
        
        // Mulai tracking lokasi jika diizinkan
        if (this.permissions.location) {
            this.startLocationTracking();
        }
    }

    stopTracking() {
        this.isTracking = false;
        this.startTrackingBtn.disabled = false;
        this.stopTrackingBtn.disabled = true;
        
        // Hentikan tracking lokasi
        if (this.locationWatchId) {
            clearInterval(this.locationWatchId);
            this.locationWatchId = null;
        }
        
        // Hentikan kamera
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
            this.cameraFeed.style.display = 'none';
            this.cameraStatusText.style.display = 'block';
            this.cameraStatusText.textContent = 'Kamera tidak aktif';
            this.permissions.camera = false;
            this.updateCameraStatus('denied', 'Dihentikan');
        }
        
        // Hentikan screen sharing
        if (this.screenStream) {
            this.screenStream.getTracks().forEach(track => track.stop());
            this.screenStream = null;
            this.screenFeed.style.display = 'none';
            this.screenStatusText.style.display = 'block';
            this.screenStatusText.textContent = 'Layar tidak dibagikan';
            this.permissions.screen = false;
            this.updateScreenStatus('denied', 'Dihentikan');
        }
        
        this.log('Pelacakan dihentikan', 'warning');
    }

    updateLocationStatus(status, text) {
        this.locationStatus.className = `status ${status}`;
        this.locationStatus.textContent = text;
    }

    updateCameraStatus(status, text) {
        this.cameraStatus.className = `status ${status}`;
        this.cameraStatus.textContent = text;
    }

    updateScreenStatus(status, text) {
        this.screenStatus.className = `status ${status}`;
        this.screenStatus.textContent = text;
    }

    log(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString('id-ID');
        const logEntry = document.createElement('p');
        logEntry.className = `log-entry ${type}`;
        logEntry.textContent = `[${timestamp}] ${message}`;
        
        this.logContainer.appendChild(logEntry);
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
        
        // Batasi jumlah log entries
        const entries = this.logContainer.querySelectorAll('.log-entry');
        if (entries.length > 50) {
            entries[0].remove();
        }
    }

    // Method untuk mendapatkan data pelacakan (untuk integrasi dengan server)
    getTrackingData() {
        return {
            isTracking: this.isTracking,
            permissions: this.permissions,
            location: {
                latitude: this.latitudeEl.textContent,
                longitude: this.longitudeEl.textContent,
                accuracy: this.accuracyEl.textContent,
                lastUpdate: this.lastLocationUpdateEl.textContent
            },
            timestamp: new Date().toISOString()
        };
    }

    // Method untuk mengirim data ke server (contoh implementasi)
    async sendDataToServer(data) {
        try {
            // Implementasi pengiriman data ke server
            // Contoh: fetch('/api/tracking', { method: 'POST', body: JSON.stringify(data) })
            this.log('Data dikirim ke server', 'info');
        } catch (error) {
            this.log(`Gagal mengirim data: ${error.message}`, 'error');
        }
    }
}

// Inisialisasi aplikasi
document.addEventListener('DOMContentLoaded', () => {
    window.phoneTracker = new PhoneTracker();
    
    // Contoh penggunaan untuk debugging
    console.log('Aplikasi Pelacak HP siap digunakan');
    console.log('Gunakan window.phoneTracker untuk mengakses instance');
});

// Service Worker untuk background tracking (opsional)
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(registration => {
            console.log('Service Worker terdaftar:', registration);
        })
        .catch(error => {
            console.log('Service Worker gagal didaftarkan:', error);
        });
}

