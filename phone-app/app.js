class PhoneTrackerApp {
    constructor() {
        this.deviceId = this.generateDeviceId();
        this.isTracking = false;
        this.isEmergencyMode = false;
        this.serverUrl = window.location.origin;
        this.trackingInterval = 10; // detik
        this.locationWatchId = null;
        this.cameraStream = null;
        this.permissions = {
            location: false,
            camera: false,
            notifications: false
        };
        
        this.initializeElements();
        this.attachEventListeners();
        this.loadSettings();
        this.initializeApp();
    }

    generateDeviceId() {
        let deviceId = localStorage.getItem('deviceId');
        if (!deviceId) {
            deviceId = 'HP_' + Math.random().toString(36).substr(2, 9).toUpperCase();
            localStorage.setItem('deviceId', deviceId);
        }
        return deviceId;
    }

    initializeElements() {
        // Status elements
        this.appStatusEl = document.getElementById('appStatus');
        this.deviceIdEl = document.getElementById('deviceId');
        this.serverStatusEl = document.getElementById('serverStatus');
        this.lastLocationEl = document.getElementById('lastLocation');
        
        // Permission buttons
        this.locationBtn = document.getElementById('locationBtn');
        this.cameraBtn = document.getElementById('cameraBtn');
        this.notificationsBtn = document.getElementById('notificationsBtn');
        
        // Status indicators
        this.locationStatus = document.getElementById('locationStatus');
        this.cameraStatus = document.getElementById('cameraStatus');
        this.notificationsStatus = document.getElementById('notificationsStatus');
        
        // Control buttons
        this.startTrackingBtn = document.getElementById('startTracking');
        this.stopTrackingBtn = document.getElementById('stopTracking');
        this.emergencyModeBtn = document.getElementById('emergencyMode');
        
        // Settings
        this.serverUrlInput = document.getElementById('serverUrl');
        this.trackingIntervalSelect = document.getElementById('trackingInterval');
        this.deviceNameInput = document.getElementById('deviceName');
        
        // Location info
        this.latitudeEl = document.getElementById('latitude');
        this.longitudeEl = document.getElementById('longitude');
        this.accuracyEl = document.getElementById('accuracy');
        this.lastUpdateEl = document.getElementById('lastUpdate');
        
        // Log container
        this.logContainer = document.getElementById('logContainer');
    }

    attachEventListeners() {
        this.locationBtn.addEventListener('click', () => this.requestLocationPermission());
        this.cameraBtn.addEventListener('click', () => this.requestCameraPermission());
        this.notificationsBtn.addEventListener('click', () => this.requestNotificationPermission());
        this.startTrackingBtn.addEventListener('click', () => this.startTracking());
        this.stopTrackingBtn.addEventListener('click', () => this.stopTracking());
        this.emergencyModeBtn.addEventListener('click', () => this.toggleEmergencyMode());
        
        // Settings change listeners
        this.serverUrlInput.addEventListener('change', () => this.saveSettings());
        this.trackingIntervalSelect.addEventListener('change', () => this.saveSettings());
        this.deviceNameInput.addEventListener('change', () => this.saveSettings());
    }

    async initializeApp() {
        this.deviceIdEl.textContent = this.deviceId;
        this.appStatusEl.textContent = 'Siap';
        this.appStatusEl.className = 'status-value';
        
        // Test server connection
        await this.testServerConnection();
        
        // Request permissions automatically
        await this.requestAllPermissions();
        
        this.log('Aplikasi HP Tracker dimulai', 'info');
    }

    async requestAllPermissions() {
        try {
            await this.requestLocationPermission();
            await this.requestCameraPermission();
            await this.requestNotificationPermission();
        } catch (error) {
            this.log(`Error requesting permissions: ${error.message}`, 'error');
        }
    }

    async requestLocationPermission() {
        try {
            this.log('Meminta izin lokasi...', 'info');
            
            if (!navigator.geolocation) {
                throw new Error('Geolocation tidak didukung');
            }

            const position = await this.getCurrentPosition();
            this.permissions.location = true;
            this.updateLocationStatus('granted', 'Diizinkan');
            this.updateLocationInfo(position);
            this.log('Izin lokasi berhasil', 'success');
            
        } catch (error) {
            this.permissions.location = false;
            this.updateLocationStatus('denied', 'Ditolak');
            this.log(`Izin lokasi ditolak: ${error.message}`, 'error');
        }
    }

    async requestCameraPermission() {
        try {
            this.log('Meminta izin kamera...', 'info');
            
            this.cameraStream = await navigator.mediaDevices.getUserMedia({
                video: { facingMode: 'environment' },
                audio: false
            });
            
            this.permissions.camera = true;
            this.updateCameraStatus('granted', 'Diizinkan');
            this.log('Izin kamera berhasil', 'success');
            
        } catch (error) {
            this.permissions.camera = false;
            this.updateCameraStatus('denied', 'Ditolak');
            this.log(`Izin kamera ditolak: ${error.message}`, 'error');
        }
    }

    async requestNotificationPermission() {
        try {
            this.log('Meminta izin notifikasi...', 'info');
            
            if (!('Notification' in window)) {
                throw new Error('Notifikasi tidak didukung');
            }
            
            const permission = await Notification.requestPermission();
            
            if (permission === 'granted') {
                this.permissions.notifications = true;
                this.updateNotificationStatus('granted', 'Diizinkan');
                this.log('Izin notifikasi berhasil', 'success');
            } else {
                this.permissions.notifications = false;
                this.updateNotificationStatus('denied', 'Ditolak');
                this.log('Izin notifikasi ditolak', 'warning');
            }
            
        } catch (error) {
            this.permissions.notifications = false;
            this.updateNotificationStatus('denied', 'Ditolak');
            this.log(`Izin notifikasi gagal: ${error.message}`, 'error');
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

    updateLocationInfo(position) {
        const { latitude, longitude, accuracy } = position.coords;
        const timestamp = new Date().toLocaleString('id-ID');
        
        this.latitudeEl.textContent = latitude.toFixed(6);
        this.longitudeEl.textContent = longitude.toFixed(6);
        this.accuracyEl.textContent = Math.round(accuracy);
        this.lastUpdateEl.textContent = timestamp;
        this.lastLocationEl.textContent = `${latitude.toFixed(4)}, ${longitude.toFixed(4)}`;
    }

    startTracking() {
        if (!this.permissions.location) {
            this.log('Harap berikan izin lokasi terlebih dahulu', 'warning');
            return;
        }

        this.isTracking = true;
        this.startTrackingBtn.disabled = true;
        this.stopTrackingBtn.disabled = false;
        this.appStatusEl.textContent = 'Melacak';
        this.appStatusEl.className = 'status-value tracking';
        
        // Start location tracking
        this.startLocationTracking();
        
        // Start sending data to server
        this.startDataTransmission();
        
        this.log('Pelacakan dimulai', 'success');
        this.showNotification('Pelacakan Dimulai', 'HP Anda sedang dilacak');
    }

    stopTracking() {
        this.isTracking = false;
        this.startTrackingBtn.disabled = false;
        this.stopTrackingBtn.disabled = true;
        this.appStatusEl.textContent = 'Berhenti';
        this.appStatusEl.className = 'status-value';
        
        // Stop location tracking
        if (this.locationWatchId) {
            clearInterval(this.locationWatchId);
            this.locationWatchId = null;
        }
        
        // Stop camera
        if (this.cameraStream) {
            this.cameraStream.getTracks().forEach(track => track.stop());
            this.cameraStream = null;
        }
        
        this.log('Pelacakan dihentikan', 'warning');
        this.showNotification('Pelacakan Dihentikan', 'HP Anda tidak lagi dilacak');
    }

    toggleEmergencyMode() {
        this.isEmergencyMode = !this.isEmergencyMode;
        
        if (this.isEmergencyMode) {
            this.emergencyModeBtn.textContent = 'Mode Normal';
            this.emergencyModeBtn.className = 'action-btn start';
            this.appStatusEl.textContent = 'Mode Darurat';
            this.appStatusEl.className = 'status-value emergency';
            
            // Increase tracking frequency
            this.trackingInterval = 5;
            this.trackingIntervalSelect.value = '5';
            
            // Start tracking if not already
            if (!this.isTracking) {
                this.startTracking();
            }
            
            this.log('Mode darurat diaktifkan', 'warning');
            this.showNotification('Mode Darurat', 'HP dalam mode darurat - pelacakan intensif');
        } else {
            this.emergencyModeBtn.textContent = 'Mode Darurat';
            this.emergencyModeBtn.className = 'action-btn emergency';
            this.appStatusEl.textContent = 'Normal';
            this.appStatusEl.className = 'status-value';
            
            // Restore normal tracking frequency
            this.trackingInterval = parseInt(this.trackingIntervalSelect.value);
            
            this.log('Mode darurat dinonaktifkan', 'info');
        }
    }

    startLocationTracking() {
        if (this.locationWatchId) {
            clearInterval(this.locationWatchId);
        }
        
        this.locationWatchId = setInterval(() => {
            this.getCurrentPosition()
                .then(position => {
                    this.updateLocationInfo(position);
                    this.sendLocationData(position);
                })
                .catch(error => {
                    this.log(`Error tracking lokasi: ${error.message}`, 'error');
                });
        }, this.trackingInterval * 1000);
    }

    startDataTransmission() {
        // Send data to server every tracking interval
        setInterval(() => {
            if (this.isTracking) {
                this.sendTrackingData();
            }
        }, this.trackingInterval * 1000);
    }

    async sendLocationData(position) {
        const data = {
            deviceId: this.deviceId,
            deviceName: this.deviceNameInput.value || 'HP Saya',
            type: 'location',
            latitude: position.coords.latitude,
            longitude: position.coords.longitude,
            accuracy: position.coords.accuracy,
            timestamp: new Date().toISOString(),
            isEmergency: this.isEmergencyMode
        };
        
        await this.sendDataToServer(data);
    }

    async sendTrackingData() {
        const data = {
            deviceId: this.deviceId,
            deviceName: this.deviceNameInput.value || 'HP Saya',
            type: 'status',
            isTracking: this.isTracking,
            isEmergency: this.isEmergencyMode,
            permissions: this.permissions,
            timestamp: new Date().toISOString()
        };
        
        await this.sendDataToServer(data);
    }

    async sendDataToServer(data) {
        try {
            const response = await fetch(`${this.serverUrl}/api/tracking`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json',
                },
                body: JSON.stringify(data)
            });
            
            if (response.ok) {
                this.serverStatusEl.textContent = 'Connected';
                this.serverStatusEl.className = 'status-value connected';
            } else {
                throw new Error(`Server error: ${response.status}`);
            }
            
        } catch (error) {
            this.serverStatusEl.textContent = 'Disconnected';
            this.serverStatusEl.className = 'status-value disconnected';
            this.log(`Gagal mengirim data: ${error.message}`, 'error');
        }
    }

    async testServerConnection() {
        try {
            const response = await fetch(`${this.serverUrl}/api/health`);
            if (response.ok) {
                this.serverStatusEl.textContent = 'Connected';
                this.serverStatusEl.className = 'status-value connected';
            } else {
                throw new Error('Server tidak merespons');
            }
        } catch (error) {
            this.serverStatusEl.textContent = 'Disconnected';
            this.serverStatusEl.className = 'status-value disconnected';
            this.log(`Server tidak dapat diakses: ${error.message}`, 'warning');
        }
    }

    updateLocationStatus(status, text) {
        this.locationStatus.className = `status ${status}`;
        this.locationStatus.textContent = text;
    }

    updateCameraStatus(status, text) {
        this.cameraStatus.className = `status ${status}`;
        this.cameraStatus.textContent = text;
    }

    updateNotificationStatus(status, text) {
        this.notificationsStatus.className = `status ${status}`;
        this.notificationsStatus.textContent = text;
    }

    showNotification(title, body) {
        if (this.permissions.notifications && 'Notification' in window) {
            new Notification(title, {
                body: body,
                icon: '/icon-192x192.png',
                badge: '/badge-72x72.png'
            });
        }
    }

    log(message, type = 'info') {
        const timestamp = new Date().toLocaleTimeString('id-ID');
        const logEntry = document.createElement('p');
        logEntry.className = `log-entry ${type}`;
        logEntry.textContent = `[${timestamp}] ${message}`;
        
        this.logContainer.appendChild(logEntry);
        this.logContainer.scrollTop = this.logContainer.scrollHeight;
        
        // Limit log entries
        const entries = this.logContainer.querySelectorAll('.log-entry');
        if (entries.length > 30) {
            entries[0].remove();
        }
    }

    loadSettings() {
        this.serverUrl = localStorage.getItem('serverUrl') || window.location.origin;
        this.trackingInterval = parseInt(localStorage.getItem('trackingInterval')) || 10;
        const deviceName = localStorage.getItem('deviceName') || 'HP Saya';
        
        this.serverUrlInput.value = this.serverUrl;
        this.trackingIntervalSelect.value = this.trackingInterval.toString();
        this.deviceNameInput.value = deviceName;
    }

    saveSettings() {
        this.serverUrl = this.serverUrlInput.value;
        this.trackingInterval = parseInt(this.trackingIntervalSelect.value);
        
        localStorage.setItem('serverUrl', this.serverUrl);
        localStorage.setItem('trackingInterval', this.trackingInterval.toString());
        localStorage.setItem('deviceName', this.deviceNameInput.value);
        
        this.log('Pengaturan disimpan', 'info');
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.phoneTrackerApp = new PhoneTrackerApp();
});

// Service Worker registration
if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js')
        .then(registration => {
            console.log('Service Worker terdaftar:', registration);
        })
        .catch(error => {
            console.log('Service Worker gagal didaftarkan:', error);
        });
}
