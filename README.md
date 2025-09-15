# 📱 HP Tracker - Sistem Pelacakan HP Lengkap

Sistem pelacakan HP yang terdiri dari aplikasi HP (client) dan website pelacakan (web interface) untuk melacak HP yang hilang atau dicuri.

## 🎯 Fitur Utama

### 📱 Aplikasi HP (Client)
- **Pelacakan Lokasi Real-time**: GPS dengan akurasi tinggi
- **Mode Darurat**: Pelacakan intensif saat HP hilang
- **Akses Kamera**: Remote camera access
- **Background Tracking**: Berjalan di background
- **Notifikasi**: Alert dan notifikasi real-time
- **PWA Support**: Dapat diinstall sebagai aplikasi

### 🌐 Website Pelacakan (Web Interface)
- **Peta Interaktif**: Visualisasi lokasi dengan Leaflet maps
- **Real-time Updates**: Update lokasi secara real-time
- **Riwayat Lokasi**: Track history dengan timeline
- **Mode Darurat**: Alert dan notifikasi darurat
- **Multi-device Support**: Kelola multiple HP
- **Responsive Design**: Akses dari HP atau komputer

### 🔧 Server Backend
- **REST API**: API lengkap untuk komunikasi
- **Real-time Communication**: Socket.IO untuk update real-time
- **Database**: SQLite untuk penyimpanan data
- **Authentication**: JWT-based authentication
- **Rate Limiting**: Perlindungan dari spam
- **Security**: Helmet.js untuk keamanan

## 🚀 Cara Instalasi dan Penggunaan

### 1. Persiapan Server

```bash
# Masuk ke folder server
cd server

# Install dependencies
npm install

# Jalankan server
npm start
# atau untuk development
npm run dev
```

Server akan berjalan di `http://localhost:3000`

### 2. Setup Aplikasi HP

1. Buka `http://localhost:3000/phone-app` di HP Anda
2. Berikan izin yang diperlukan:
   - Lokasi (GPS)
   - Kamera
   - Notifikasi
3. Atur server URL jika berbeda
4. Klik "Mulai Pelacakan"

### 3. Akses Website Pelacakan

1. Buka `http://localhost:3000` di browser
2. Login dengan kredensial default:
   - Username: `admin`
   - Password: `admin123`
3. Pilih HP yang ingin dilacak
4. Lihat lokasi di peta dan riwayat pergerakan

## 📁 Struktur Proyek

```
lacak/
├── phone-app/                 # Aplikasi HP (Client)
│   ├── index.html            # Interface aplikasi HP
│   ├── style.css             # Styling aplikasi HP
│   ├── app.js                # Logika aplikasi HP
│   └── manifest.json         # PWA manifest
├── web-tracker/              # Website Pelacakan
│   ├── index.html            # Interface website
│   ├── style.css             # Styling website
│   └── app.js                # Logika website
├── server/                   # Server Backend
│   ├── server.js             # Server utama
│   ├── package.json          # Dependencies
│   └── tracking.db           # Database (auto-generated)
└── README.md                 # Dokumentasi
```

## 🔧 Konfigurasi

### Server Configuration
Edit file `server/.env` (buat jika belum ada):
```env
PORT=3000
JWT_SECRET=your-secret-key-here
NODE_ENV=production
```

### Client Configuration
Di aplikasi HP, Anda dapat mengubah:
- Server URL
- Interval pelacakan (5s, 10s, 30s, 1m)
- Nama perangkat

## 📱 Cara Menggunakan

### Di HP (Aplikasi Client)
1. **Install Aplikasi**: Buka `http://your-server.com/phone-app`
2. **Berikan Izin**: Aktifkan lokasi, kamera, dan notifikasi
3. **Mulai Pelacakan**: Klik tombol "Mulai Pelacakan"
4. **Mode Darurat**: Aktifkan jika HP hilang/dicuri

### Di Website (Web Interface)
1. **Login**: Masuk dengan kredensial admin
2. **Pilih HP**: Klik HP yang ingin dilacak
3. **Lihat Peta**: Lokasi ditampilkan di peta interaktif
4. **Riwayat**: Lihat pergerakan HP dalam 24 jam terakhir
5. **Alert Darurat**: Kirim alert jika diperlukan

## 🔒 Keamanan

### Data Privacy
- Semua data disimpan di server lokal
- Tidak ada data yang dikirim ke pihak ketiga
- Enkripsi password dengan bcrypt
- JWT token untuk authentication

### Access Control
- Login required untuk akses website
- Device-based access control
- Rate limiting untuk API
- CORS protection

## 🛠️ API Endpoints

### Public Endpoints
- `GET /api/health` - Health check
- `POST /api/tracking` - Receive tracking data
- `POST /api/auth/login` - User login

### Protected Endpoints (Require JWT)
- `GET /api/protected/devices` - Get user's devices
- `GET /api/devices/:id/locations` - Get location history
- `GET /api/devices/:id/latest` - Get latest location
- `POST /api/devices/:id/emergency` - Send emergency alert

## 📊 Database Schema

### Devices Table
```sql
CREATE TABLE devices (
    id INTEGER PRIMARY KEY,
    device_id TEXT UNIQUE NOT NULL,
    device_name TEXT,
    created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
    last_seen DATETIME,
    is_online BOOLEAN DEFAULT 0,
    is_emergency BOOLEAN DEFAULT 0
);
```

### Locations Table
```sql
CREATE TABLE locations (
    id INTEGER PRIMARY KEY,
    device_id TEXT NOT NULL,
    latitude REAL NOT NULL,
    longitude REAL NOT NULL,
    accuracy REAL,
    timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
    is_emergency BOOLEAN DEFAULT 0
);
```

## 🔧 Troubleshooting

### Masalah Umum

**Server tidak bisa start:**
```bash
# Cek port 3000 sudah digunakan
netstat -an | grep 3000

# Install dependencies ulang
cd server
rm -rf node_modules
npm install
```

**HP tidak terdeteksi:**
- Pastikan GPS aktif
- Berikan izin lokasi ke browser
- Cek koneksi internet
- Pastikan server running

**Website tidak bisa login:**
- Cek kredensial default: admin/admin123
- Pastikan database terbuat
- Restart server

**Peta tidak muncul:**
- Cek koneksi internet
- Pastikan Leaflet.js terload
- Cek console untuk error

### Browser Compatibility

| Browser | GPS | Camera | PWA | Real-time |
|---------|-----|--------|-----|-----------|
| Chrome  | ✅  | ✅     | ✅  | ✅        |
| Firefox | ✅  | ✅     | ✅  | ✅        |
| Safari  | ✅  | ✅     | ✅  | ✅        |
| Edge    | ✅  | ✅     | ✅  | ✅        |

## 🚀 Deployment ke Vercel

### Quick Deploy
1. **Upload ke GitHub**: Push semua file ke repository GitHub
2. **Deploy ke Vercel**: Import project dari GitHub ke Vercel
3. **Set Environment Variables**: 
   - `JWT_SECRET`: Generate secret key yang kuat
   - `NODE_ENV`: production
4. **Deploy**: Klik deploy dan tunggu selesai

### URL Setelah Deploy
- **Website Pelacakan**: `https://your-app.vercel.app`
- **Aplikasi HP**: `https://your-app.vercel.app/phone-app`
- **API Health**: `https://your-app.vercel.app/api/health`

### Keuntungan Vercel
- ✅ **HTTPS Otomatis**: GPS memerlukan HTTPS
- ✅ **Global CDN**: Akses cepat dari mana saja
- ✅ **Auto Deploy**: Update otomatis dari GitHub
- ✅ **Monitoring**: Dashboard dan logs real-time
- ✅ **Gratis**: Plan gratis cukup untuk penggunaan pribadi

### Panduan Lengkap
Lihat file `DEPLOYMENT.md` untuk panduan detail deployment ke Vercel.

## ⚠️ Disclaimer

- Aplikasi ini hanya untuk tujuan edukasi dan demonstrasi
- Pengguna bertanggung jawab atas penggunaan yang sesuai hukum
- Selalu dapatkan izin sebelum melacak perangkat orang lain
- Penulis tidak bertanggung jawab atas penyalahgunaan aplikasi

## 🤝 Kontribusi

Kontribusi, bug report, dan saran sangat diterima! Silakan buat issue atau pull request.

## 📞 Support

Jika mengalami masalah atau memiliki pertanyaan:
1. Cek bagian Troubleshooting
2. Buat issue di repository
3. Hubungi developer

---

**Dibuat dengan ❤️ untuk demonstrasi teknologi web modern dan keamanan digital**