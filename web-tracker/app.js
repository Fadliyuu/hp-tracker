class WebTracker {
    constructor() {
        this.map = null;
        this.devices = [];
        this.selectedDevice = null;
        this.locationHistory = [];
        this.markers = {};
        this.polylines = {};
        this.isAuthenticated = false;
        this.socket = null;
        this.apiBaseUrl = window.location.origin;
        
        this.initializeElements();
        this.attachEventListeners();
        this.initializeMap();
        this.initializeSocket();
        this.checkAuthStatus();
    }

    initializeElements() {
        // Auth elements
        this.loginForm = document.getElementById('loginForm');
        this.userInfo = document.getElementById('userInfo');
        this.usernameInput = document.getElementById('username');
        this.passwordInput = document.getElementById('password');
        this.loginBtn = document.getElementById('loginBtn');
        this.logoutBtn = document.getElementById('logoutBtn');
        this.welcomeText = document.getElementById('welcomeText');

        // Device elements
        this.deviceList = document.getElementById('deviceList');
        this.refreshDevicesBtn = document.getElementById('refreshDevicesBtn');
        this.emergencyAlertBtn = document.getElementById('emergencyAlertBtn');

        // Map elements
        this.mapContainer = document.getElementById('map');
        this.centerMapBtn = document.getElementById('centerMapBtn');
        this.toggleTrailBtn = document.getElementById('toggleTrailBtn');

        // Details elements
        this.deviceDetails = document.getElementById('deviceDetails');

        // History elements
        this.locationHistory = document.getElementById('locationHistory');
        this.timeRangeSelect = document.getElementById('timeRangeSelect');
        this.refreshHistoryBtn = document.getElementById('refreshHistoryBtn');

        // Emergency elements
        this.emergencyPanel = document.getElementById('emergencyPanel');
        this.dismissEmergencyBtn = document.getElementById('dismissEmergencyBtn');

        // Status elements
        this.serverStatus = document.getElementById('serverStatus');
        this.onlineDevices = document.getElementById('onlineDevices');
        this.lastUpdate = document.getElementById('lastUpdate');
    }

    attachEventListeners() {
        // Auth events
        this.loginBtn.addEventListener('click', () => this.login());
        this.logoutBtn.addEventListener('click', () => this.logout());
        this.passwordInput.addEventListener('keypress', (e) => {
            if (e.key === 'Enter') this.login();
        });

        // Device events
        this.refreshDevicesBtn.addEventListener('click', () => this.loadDevices());
        this.emergencyAlertBtn.addEventListener('click', () => this.sendEmergencyAlert());

        // Map events
        this.centerMapBtn.addEventListener('click', () => this.centerMap());
        this.toggleTrailBtn.addEventListener('click', () => this.toggleTrail());

        // History events
        this.refreshHistoryBtn.addEventListener('click', () => this.loadLocationHistory());
        this.timeRangeSelect.addEventListener('change', () => this.loadLocationHistory());

        // Emergency events
        this.dismissEmergencyBtn.addEventListener('click', () => this.dismissEmergency());
    }

    initializeMap() {
        // Initialize Leaflet map
        this.map = L.map('map').setView([-6.2088, 106.8456], 10); // Default to Jakarta

        // Add OpenStreetMap tiles
        L.tileLayer('https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png', {
            attribution: '© OpenStreetMap contributors'
        }).addTo(this.map);

        // Add scale control
        L.control.scale().addTo(this.map);
    }

    initializeSocket() {
        this.socket = io();
        
        this.socket.on('connect', () => {
            this.updateServerStatus('connected');
            this.log('Terhubung ke server real-time');
        });

        this.socket.on('disconnect', () => {
            this.updateServerStatus('disconnected');
            this.log('Terputus dari server real-time');
        });

        this.socket.on('location-update', (data) => {
            this.handleLocationUpdate(data);
        });

        this.socket.on('emergency-alert', (data) => {
            this.handleEmergencyAlert(data);
        });
    }

    async checkAuthStatus() {
        const token = localStorage.getItem('authToken');
        if (token) {
            try {
                const response = await fetch(`${this.apiBaseUrl}/api/protected/devices`, {
                    headers: {
                        'Authorization': `Bearer ${token}`
                    }
                });

                if (response.ok) {
                    this.isAuthenticated = true;
                    this.showAuthenticatedUI();
                    this.loadDevices();
                } else {
                    this.logout();
                }
            } catch (error) {
                this.logout();
            }
        }
    }

    async login() {
        const username = this.usernameInput.value;
        const password = this.passwordInput.value;

        if (!username || !password) {
            this.showAlert('Username dan password harus diisi', 'error');
            return;
        }

        try {
            const response = await fetch(`${this.apiBaseUrl}/api/auth/login`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ username, password })
            });

            const data = await response.json();

            if (response.ok) {
                localStorage.setItem('authToken', data.token);
                this.isAuthenticated = true;
                this.showAuthenticatedUI();
                this.loadDevices();
                this.showAlert('Login berhasil!', 'success');
            } else {
                this.showAlert(data.error || 'Login gagal', 'error');
            }
        } catch (error) {
            this.showAlert('Error koneksi ke server', 'error');
        }
    }

    logout() {
        localStorage.removeItem('authToken');
        this.isAuthenticated = false;
        this.showLoginUI();
        this.clearMap();
        this.devices = [];
        this.selectedDevice = null;
    }

    showLoginUI() {
        this.loginForm.style.display = 'flex';
        this.userInfo.style.display = 'none';
    }

    showAuthenticatedUI() {
        this.loginForm.style.display = 'none';
        this.userInfo.style.display = 'flex';
        this.welcomeText.textContent = `Selamat datang, ${localStorage.getItem('username') || 'User'}`;
    }

    async loadDevices() {
        if (!this.isAuthenticated) return;

        try {
            const token = localStorage.getItem('authToken');
            const response = await fetch(`${this.apiBaseUrl}/api/protected/devices`, {
                headers: {
                    'Authorization': `Bearer ${token}`
                }
            });

            if (response.ok) {
                this.devices = await response.json();
                this.renderDeviceList();
                this.updateOnlineDevicesCount();
            } else {
                this.showAlert('Gagal memuat daftar HP', 'error');
            }
        } catch (error) {
            this.showAlert('Error koneksi ke server', 'error');
        }
    }

    renderDeviceList() {
        this.deviceList.innerHTML = '';

        if (this.devices.length === 0) {
            this.deviceList.innerHTML = '<div class="no-data">Tidak ada HP terdaftar</div>';
            return;
        }

        this.devices.forEach(device => {
            const deviceItem = document.createElement('div');
            deviceItem.className = `device-item ${device.is_online ? 'online' : 'offline'} ${device.is_emergency ? 'emergency' : ''}`;
            deviceItem.innerHTML = `
                <div class="device-info">
                    <h3>${device.device_name || device.device_id}</h3>
                    <p>ID: ${device.device_id}</p>
                    <p>Terakhir: ${this.formatDateTime(device.last_seen)}</p>
                </div>
                <div class="device-status">
                    <span class="status-indicator ${device.is_online ? 'online' : 'offline'}"></span>
                    <span>${device.is_online ? 'Online' : 'Offline'}</span>
                    ${device.is_emergency ? '<br><small>🚨 Darurat</small>' : ''}
                </div>
            `;

            deviceItem.addEventListener('click', () => this.selectDevice(device));
            this.deviceList.appendChild(deviceItem);
        });
    }

    selectDevice(device) {
        // Remove previous selection
        document.querySelectorAll('.device-item').forEach(item => {
            item.classList.remove('selected');
        });

        // Add selection to clicked device
        event.currentTarget.classList.add('selected');
        this.selectedDevice = device;

        // Load device details and history
        this.loadDeviceDetails(device);
        this.loadLocationHistory(device.device_id);
        this.loadDeviceLocation(device.device_id);
    }

    async loadDeviceDetails(device) {
        this.deviceDetails.innerHTML = `
            <div class="detail-item">
                <span class="detail-label">Nama HP:</span>
                <span class="detail-value">${device.device_name || 'Tidak ada nama'}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Device ID:</span>
                <span class="detail-value">${device.device_id}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Status:</span>
                <span class="detail-value">${device.is_online ? 'Online' : 'Offline'}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Mode Darurat:</span>
                <span class="detail-value">${device.is_emergency ? 'Ya' : 'Tidak'}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Terakhir Dilihat:</span>
                <span class="detail-value">${this.formatDateTime(device.last_seen)}</span>
            </div>
            <div class="detail-item">
                <span class="detail-label">Akses Level:</span>
                <span class="detail-value">${device.access_level || 'Viewer'}</span>
            </div>
        `;
    }

    async loadDeviceLocation(deviceId) {
        try {
            const response = await fetch(`${this.apiBaseUrl}/api/devices/${deviceId}/latest`);
            
            if (response.ok) {
                const location = await response.json();
                this.updateMapMarker(deviceId, location);
            }
        } catch (error) {
            console.error('Error loading device location:', error);
        }
    }

    async loadLocationHistory(deviceId = null) {
        if (!deviceId && this.selectedDevice) {
            deviceId = this.selectedDevice.device_id;
        }

        if (!deviceId) {
            this.locationHistory.innerHTML = '<div class="no-data">Pilih HP untuk melihat riwayat</div>';
            return;
        }

        const hours = this.timeRangeSelect.value;
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/api/devices/${deviceId}/locations?hours=${hours}`);
            
            if (response.ok) {
                this.locationHistory = await response.json();
                this.renderLocationHistory();
                this.updateMapTrail(deviceId, this.locationHistory);
            }
        } catch (error) {
            this.locationHistory.innerHTML = '<div class="no-data">Error memuat riwayat</div>';
        }
    }

    renderLocationHistory() {
        const historyContainer = document.getElementById('locationHistory');
        historyContainer.innerHTML = '';

        if (this.locationHistory.length === 0) {
            historyContainer.innerHTML = '<div class="no-data">Tidak ada data lokasi</div>';
            return;
        }

        this.locationHistory.forEach(location => {
            const historyItem = document.createElement('div');
            historyItem.className = `history-item ${location.is_emergency ? 'emergency' : ''}`;
            historyItem.innerHTML = `
                <div>
                    <strong>${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}</strong>
                    <br>
                    <small>Akurasi: ${Math.round(location.accuracy)}m</small>
                </div>
                <div>
                    ${this.formatDateTime(location.timestamp)}
                    ${location.is_emergency ? '<br><small>🚨 Darurat</small>' : ''}
                </div>
            `;
            historyContainer.appendChild(historyItem);
        });
    }

    updateMapMarker(deviceId, location) {
        // Remove existing marker
        if (this.markers[deviceId]) {
            this.map.removeLayer(this.markers[deviceId]);
        }

        // Create new marker
        const marker = L.marker([location.latitude, location.longitude], {
            icon: L.divIcon({
                className: 'custom-marker',
                html: `<div style="background: ${location.is_emergency ? '#f56565' : '#4299e1'}; 
                               width: 20px; height: 20px; border-radius: 50%; 
                               border: 2px solid white; box-shadow: 0 2px 5px rgba(0,0,0,0.3);"></div>`,
                iconSize: [20, 20],
                iconAnchor: [10, 10]
            })
        });

        marker.bindPopup(`
            <strong>${this.selectedDevice?.device_name || deviceId}</strong><br>
            Koordinat: ${location.latitude.toFixed(6)}, ${location.longitude.toFixed(6)}<br>
            Akurasi: ${Math.round(location.accuracy)}m<br>
            Waktu: ${this.formatDateTime(location.timestamp)}
        `);

        marker.addTo(this.map);
        this.markers[deviceId] = marker;

        // Center map on marker
        this.map.setView([location.latitude, location.longitude], 15);
    }

    updateMapTrail(deviceId, locations) {
        // Remove existing polyline
        if (this.polylines[deviceId]) {
            this.map.removeLayer(this.polylines[deviceId]);
        }

        if (locations.length < 2) return;

        // Create polyline from locations
        const latLngs = locations.map(loc => [loc.latitude, loc.longitude]);
        const polyline = L.polyline(latLngs, {
            color: '#4299e1',
            weight: 3,
            opacity: 0.7
        });

        polyline.addTo(this.map);
        this.polylines[deviceId] = polyline;
    }

    centerMap() {
        if (this.selectedDevice && this.markers[this.selectedDevice.device_id]) {
            const marker = this.markers[this.selectedDevice.device_id];
            this.map.setView(marker.getLatLng(), 15);
        } else {
            this.map.setView([-6.2088, 106.8456], 10); // Default to Jakarta
        }
    }

    toggleTrail() {
        if (!this.selectedDevice) return;

        const deviceId = this.selectedDevice.device_id;
        if (this.polylines[deviceId]) {
            if (this.map.hasLayer(this.polylines[deviceId])) {
                this.map.removeLayer(this.polylines[deviceId]);
            } else {
                this.map.addLayer(this.polylines[deviceId]);
            }
        }
    }

    clearMap() {
        // Remove all markers
        Object.values(this.markers).forEach(marker => {
            this.map.removeLayer(marker);
        });
        this.markers = {};

        // Remove all polylines
        Object.values(this.polylines).forEach(polyline => {
            this.map.removeLayer(polyline);
        });
        this.polylines = {};
    }

    handleLocationUpdate(data) {
        // Update device status if it's in our list
        const device = this.devices.find(d => d.device_id === data.deviceId);
        if (device) {
            device.last_seen = data.timestamp;
            device.is_online = true;
            this.renderDeviceList();
            this.updateOnlineDevicesCount();
        }

        // Update map if this is the selected device
        if (this.selectedDevice && this.selectedDevice.device_id === data.deviceId) {
            this.updateMapMarker(data.deviceId, data);
        }
    }

    handleEmergencyAlert(data) {
        this.showEmergencyPanel();
        this.showAlert(`🚨 Alert Darurat dari ${data.deviceId}: ${data.message}`, 'error');
    }

    showEmergencyPanel() {
        this.emergencyPanel.style.display = 'block';
    }

    dismissEmergency() {
        this.emergencyPanel.style.display = 'none';
    }

    async sendEmergencyAlert() {
        if (!this.selectedDevice) {
            this.showAlert('Pilih HP terlebih dahulu', 'warning');
            return;
        }

        const message = prompt('Pesan darurat (opsional):') || 'Emergency alert triggered';
        
        try {
            const response = await fetch(`${this.apiBaseUrl}/api/devices/${this.selectedDevice.device_id}/emergency`, {
                method: 'POST',
                headers: {
                    'Content-Type': 'application/json'
                },
                body: JSON.stringify({ message })
            });

            if (response.ok) {
                this.showAlert('Alert darurat terkirim!', 'success');
            } else {
                this.showAlert('Gagal mengirim alert darurat', 'error');
            }
        } catch (error) {
            this.showAlert('Error mengirim alert darurat', 'error');
        }
    }

    updateServerStatus(status) {
        this.serverStatus.textContent = status === 'connected' ? 'Connected' : 'Disconnected';
        this.serverStatus.className = `status-value ${status}`;
    }

    updateOnlineDevicesCount() {
        const onlineCount = this.devices.filter(d => d.is_online).length;
        this.onlineDevices.textContent = onlineCount;
    }

    updateLastUpdate() {
        this.lastUpdate.textContent = new Date().toLocaleString('id-ID');
    }

    formatDateTime(dateString) {
        const date = new Date(dateString);
        return date.toLocaleString('id-ID');
    }

    showAlert(message, type = 'info') {
        // Simple alert implementation
        const alertDiv = document.createElement('div');
        alertDiv.className = `alert alert-${type}`;
        alertDiv.textContent = message;
        alertDiv.style.cssText = `
            position: fixed;
            top: 20px;
            right: 20px;
            padding: 15px 20px;
            background: ${type === 'error' ? '#f56565' : type === 'success' ? '#48bb78' : '#4299e1'};
            color: white;
            border-radius: 5px;
            z-index: 1000;
            box-shadow: 0 4px 15px rgba(0,0,0,0.2);
        `;
        
        document.body.appendChild(alertDiv);
        
        setTimeout(() => {
            alertDiv.remove();
        }, 5000);
    }

    log(message) {
        console.log(`[WebTracker] ${message}`);
    }
}

// Initialize app when DOM is loaded
document.addEventListener('DOMContentLoaded', () => {
    window.webTracker = new WebTracker();
});

