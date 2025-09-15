#!/bin/bash

echo "========================================"
echo "   HP Tracker - Sistem Pelacakan HP"
echo "========================================"
echo

echo "[1/3] Memeriksa Node.js..."
if ! command -v node &> /dev/null; then
    echo "ERROR: Node.js tidak ditemukan!"
    echo "Silakan install Node.js dari https://nodejs.org"
    exit 1
fi
echo "✓ Node.js terdeteksi"

echo
echo "[2/3] Menginstall dependencies..."
cd server
npm install
if [ $? -ne 0 ]; then
    echo "ERROR: Gagal menginstall dependencies!"
    exit 1
fi
echo "✓ Dependencies berhasil diinstall"

echo
echo "[3/3] Menjalankan server..."
echo
echo "========================================"
echo "   Server HP Tracker sedang berjalan"
echo "========================================"
echo
echo "📱 Aplikasi HP: http://localhost:3000/phone-app"
echo "🌐 Website Pelacakan: http://localhost:3000"
echo "🔧 API Health: http://localhost:3000/api/health"
echo
echo "Default Login:"
echo "Username: admin"
echo "Password: admin123"
echo
echo "Tekan Ctrl+C untuk menghentikan server"
echo "========================================"
echo

npm start

