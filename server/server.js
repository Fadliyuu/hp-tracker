const express = require('express');
const cors = require('cors');
const helmet = require('helmet');
const morgan = require('morgan');
const Database = require('better-sqlite3');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const http = require('http');
const socketIo = require('socket.io');
const multer = require('multer');
const rateLimit = require('express-rate-limit');
const compression = require('compression');
const path = require('path');
require('dotenv').config();

const app = express();
const server = http.createServer(app);
const io = socketIo(server, {
    cors: {
        origin: "*",
        methods: ["GET", "POST"]
    }
});

const PORT = process.env.PORT || 3000;
const JWT_SECRET = process.env.JWT_SECRET || 'your-secret-key-change-this-in-production';

// Middleware
app.use(helmet({
    contentSecurityPolicy: {
        directives: {
            defaultSrc: ["'self'"],
            styleSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com"],
            scriptSrc: ["'self'", "'unsafe-inline'", "https://unpkg.com", "https://cdn.socket.io"],
            imgSrc: ["'self'", "data:", "https:", "http:"],
            connectSrc: ["'self'", "https:", "http:", "wss:", "ws:"],
            fontSrc: ["'self'", "https:", "data:"],
            objectSrc: ["'none'"],
            mediaSrc: ["'self'"],
            frameSrc: ["'none'"],
        },
    },
}));
app.use(compression());
app.use(cors());
app.use(morgan('combined'));
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ extended: true }));

// Rate limiting
const limiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15 minutes
    max: 100 // limit each IP to 100 requests per windowMs
});
app.use('/api/', limiter);

// Static files
app.use(express.static(path.join(__dirname, '../web-tracker')));
app.use('/phone-app', express.static(path.join(__dirname, '../phone-app')));

// Database setup
const db = new Database('./tracking.db');

// Initialize database tables
db.exec(`
    CREATE TABLE IF NOT EXISTS devices (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT UNIQUE NOT NULL,
        device_name TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_seen DATETIME,
        is_online BOOLEAN DEFAULT 0,
        is_emergency BOOLEAN DEFAULT 0
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS locations (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        device_id TEXT NOT NULL,
        latitude REAL NOT NULL,
        longitude REAL NOT NULL,
        accuracy REAL,
        timestamp DATETIME DEFAULT CURRENT_TIMESTAMP,
        is_emergency BOOLEAN DEFAULT 0,
        FOREIGN KEY (device_id) REFERENCES devices (device_id)
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS users (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        username TEXT UNIQUE NOT NULL,
        password_hash TEXT NOT NULL,
        email TEXT,
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        last_login DATETIME
    )
`);

db.exec(`
    CREATE TABLE IF NOT EXISTS device_access (
        id INTEGER PRIMARY KEY AUTOINCREMENT,
        user_id INTEGER NOT NULL,
        device_id TEXT NOT NULL,
        access_level TEXT DEFAULT 'viewer',
        created_at DATETIME DEFAULT CURRENT_TIMESTAMP,
        FOREIGN KEY (user_id) REFERENCES users (id),
        FOREIGN KEY (device_id) REFERENCES devices (device_id)
    )
`);

// Create default admin user
const adminPassword = bcrypt.hashSync('admin123', 10);
const stmt = db.prepare(`INSERT OR IGNORE INTO users (username, password_hash, email) VALUES (?, ?, ?)`);
stmt.run('admin', adminPassword, 'admin@hptracker.com');

// Socket.IO connection handling
io.on('connection', (socket) => {
    console.log('Client connected:', socket.id);

    socket.on('join-device', (deviceId) => {
        socket.join(`device-${deviceId}`);
        console.log(`Client joined device room: ${deviceId}`);
    });

    socket.on('disconnect', () => {
        console.log('Client disconnected:', socket.id);
    });
});

// API Routes

// Health check
app.get('/api/health', (req, res) => {
    res.json({ 
        status: 'OK', 
        timestamp: new Date().toISOString(),
        uptime: process.uptime(),
        environment: process.env.NODE_ENV || 'development'
    });
});

// Device registration and tracking
app.post('/api/tracking', (req, res) => {
    const { deviceId, deviceName, type, latitude, longitude, accuracy, timestamp, isEmergency } = req.body;

    if (!deviceId) {
        return res.status(400).json({ error: 'Device ID is required' });
    }

    try {
        // Update or insert device
        const deviceStmt = db.prepare(`
            INSERT OR REPLACE INTO devices (device_id, device_name, last_seen, is_online, is_emergency) 
            VALUES (?, ?, CURRENT_TIMESTAMP, 1, ?)
        `);
        deviceStmt.run(deviceId, deviceName || 'Unknown Device', isEmergency || false);

        // If location data, store it
        if (type === 'location' && latitude && longitude) {
            const locationStmt = db.prepare(`
                INSERT INTO locations (device_id, latitude, longitude, accuracy, is_emergency) 
                VALUES (?, ?, ?, ?, ?)
            `);
            locationStmt.run(deviceId, latitude, longitude, accuracy || 0, isEmergency || false);

            // Emit real-time location update
            io.to(`device-${deviceId}`).emit('location-update', {
                deviceId,
                latitude,
                longitude,
                accuracy,
                timestamp: new Date().toISOString(),
                isEmergency
            });
        }

        res.json({ success: true, message: 'Data received' });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get device list
app.get('/api/devices', (req, res) => {
    try {
        const stmt = db.prepare(`
            SELECT device_id, device_name, last_seen, is_online, is_emergency 
            FROM devices 
            ORDER BY last_seen DESC
        `);
        const rows = stmt.all();
        res.json(rows);
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get device locations
app.get('/api/devices/:deviceId/locations', (req, res) => {
    const { deviceId } = req.params;
    const { limit = 100, hours = 24 } = req.query;

    const hoursAgo = new Date(Date.now() - hours * 60 * 60 * 1000).toISOString();

    try {
        const stmt = db.prepare(`
            SELECT latitude, longitude, accuracy, timestamp, is_emergency 
            FROM locations 
            WHERE device_id = ? AND timestamp > ?
            ORDER BY timestamp DESC 
            LIMIT ?
        `);
        const rows = stmt.all(deviceId, hoursAgo, parseInt(limit));
        res.json(rows);
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Get latest device location
app.get('/api/devices/:deviceId/latest', (req, res) => {
    const { deviceId } = req.params;

    try {
        const stmt = db.prepare(`
            SELECT latitude, longitude, accuracy, timestamp, is_emergency 
            FROM locations 
            WHERE device_id = ? 
            ORDER BY timestamp DESC 
            LIMIT 1
        `);
        const row = stmt.get(deviceId);
        
        if (!row) {
            return res.status(404).json({ error: 'No location data found' });
        }
        res.json(row);
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// User authentication
app.post('/api/auth/login', (req, res) => {
    const { username, password } = req.body;

    if (!username || !password) {
        return res.status(400).json({ error: 'Username and password required' });
    }

    try {
        const stmt = db.prepare(`SELECT id, username, password_hash, email FROM users WHERE username = ?`);
        const user = stmt.get(username);

        if (!user || !bcrypt.compareSync(password, user.password_hash)) {
            return res.status(401).json({ error: 'Invalid credentials' });
        }

        // Update last login
        const updateStmt = db.prepare(`UPDATE users SET last_login = CURRENT_TIMESTAMP WHERE id = ?`);
        updateStmt.run(user.id);

        // Generate JWT token
        const token = jwt.sign(
            { userId: user.id, username: user.username },
            JWT_SECRET,
            { expiresIn: '24h' }
        );

        res.json({
            success: true,
            token,
            user: {
                id: user.id,
                username: user.username,
                email: user.email
            }
        });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Verify JWT token middleware
const verifyToken = (req, res, next) => {
    const token = req.headers.authorization?.split(' ')[1];

    if (!token) {
        return res.status(401).json({ error: 'No token provided' });
    }

    try {
        const decoded = jwt.verify(token, JWT_SECRET);
        req.user = decoded;
        next();
    } catch (error) {
        return res.status(401).json({ error: 'Invalid token' });
    }
};

// Protected routes
app.get('/api/protected/devices', verifyToken, (req, res) => {
    try {
        const stmt = db.prepare(`
            SELECT d.device_id, d.device_name, d.last_seen, d.is_online, d.is_emergency, da.access_level
            FROM devices d
            LEFT JOIN device_access da ON d.device_id = da.device_id AND da.user_id = ?
            WHERE da.user_id = ? OR da.user_id IS NULL
            ORDER BY d.last_seen DESC
        `);
        const rows = stmt.all(req.user.userId, req.user.userId);
        res.json(rows);
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Emergency alert endpoint
app.post('/api/devices/:deviceId/emergency', (req, res) => {
    const { deviceId } = req.params;
    const { message } = req.body;

    try {
        // Update device emergency status
        const updateStmt = db.prepare(`UPDATE devices SET is_emergency = 1 WHERE device_id = ?`);
        updateStmt.run(deviceId);

        // Emit emergency alert
        io.emit('emergency-alert', {
            deviceId,
            message: message || 'Emergency alert triggered',
            timestamp: new Date().toISOString()
        });

        res.json({ success: true, message: 'Emergency alert sent' });
    } catch (error) {
        console.error('Database error:', error);
        res.status(500).json({ error: 'Database error' });
    }
});

// Web interface route
app.get('/', (req, res) => {
    res.sendFile(path.join(__dirname, '../web-tracker/index.html'));
});

// Phone app route
app.get('/phone-app', (req, res) => {
    res.sendFile(path.join(__dirname, '../phone-app/index.html'));
});

// Error handling middleware
app.use((err, req, res, next) => {
    console.error('Error:', err);
    res.status(500).json({ error: 'Internal server error' });
});

// 404 handler
app.use((req, res) => {
    res.status(404).json({ error: 'Not found' });
});

// Graceful shutdown
process.on('SIGINT', () => {
    console.log('Shutting down server...');
    db.close();
    process.exit(0);
});

process.on('SIGTERM', () => {
    console.log('Shutting down server...');
    db.close();
    process.exit(0);
});

// Start server
if (process.env.NODE_ENV === 'production') {
    // For Vercel deployment
    module.exports = app;
} else {
    // For local development
    server.listen(PORT, () => {
        console.log(`🚀 HP Tracker Server running on port ${PORT}`);
        console.log(`📱 Phone app: http://localhost:${PORT}/phone-app`);
        console.log(`🌐 Web tracker: http://localhost:${PORT}`);
        console.log(`🔧 API docs: http://localhost:${PORT}/api/health`);
    });
}