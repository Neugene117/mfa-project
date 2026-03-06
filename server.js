/**
 * Multi-Factor Authentication (MFA) System with TOTP
 * 
 * Main Server File
 * 
 * Security Features Implemented:
 * - HTTPS support with self-signed certificates
 * - Secure session management with express-session
 * - CSRF protection via secure cookie settings
 * - Database connection pooling
 * - Rate limiting on all authentication endpoints
 * - Helmet.js for additional security headers (optional, can be added)
 * - CORS protection
 * - Password hashing with bcrypt
 * - TOTP-based 2FA
 * - Account lockout after failed attempts
 * - Environment-based configuration
 * 
 * To run:
 * 1. Set up .env file with database credentials
 * 2. Create MySQL database and tables (see setup.sql)
 * 3. Run: npm start
 * 4. Access: http://localhost:3000 (or https://localhost:3000)
 */

const express = require('express');
const https = require('https');
const http = require('http');
const fs = require('fs');
const path = require('path');
const session = require('express-session');
const cors = require('cors');
const pool = require('./config/db');
const { initializeDatabaseSchema } = require('./config/migration');
require('dotenv').config();

// ============================================================================
// INITIALIZATION
// ============================================================================

const app = express();
const PORT = process.env.PORT || 3000;
const USE_HTTPS = process.env.USE_HTTPS === 'true';

// ============================================================================
// MIDDLEWARE - SECURITY & PARSING
// ============================================================================

// CORS Configuration - Allow requests from same origin only
app.use(cors({
    origin: ['http://localhost:3000', 'https://localhost:3000'],
    credentials: true,
    methods: ['GET', 'POST', 'PUT', 'DELETE'],
    allowedHeaders: ['Content-Type']
}));

// Body parsing middleware
app.use(express.json({ limit: '10mb' }));
app.use(express.urlencoded({ limit: '10mb', extended: true }));

// Session Configuration
// Security features:
// - httpOnly: Prevents XSS attacks by making cookie inaccessible to JavaScript
// - secure: Sent only over HTTPS (set to true in production)
// - sameSite: Prevents CSRF attacks by restricting cross-site cookie sending
// - maxAge: Session expires after 1 hour of inactivity
app.use(session({
    secret: process.env.SESSION_SECRET || 'your-secret-key-change-this-in-production',
    resave: false,
    saveUninitialized: false,
    cookie: {
        httpOnly: true, // Prevents XSS access to session cookie
        secure: USE_HTTPS, // HTTPS only (set to true in production)
        sameSite: 'strict', // CSRF protection
        maxAge: 60 * 60 * 1000 // 1 hour session timeout
    }
}));

// Serve static files from public directory
app.use(express.static(path.join(__dirname, 'public')));

// ============================================================================
// SECURITY HEADERS MIDDLEWARE
// ============================================================================

app.use((req, res, next) => {
    // Content Security Policy - Prevents XSS attacks
    res.setHeader('Content-Security-Policy', "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; font-src 'self'");
    
    // X-Frame-Options - Prevents clickjacking attacks
    res.setHeader('X-Frame-Options', 'DENY');
    
    // X-Content-Type-Options - Prevents MIME sniffing
    res.setHeader('X-Content-Type-Options', 'nosniff');
    
    // X-XSS-Protection - Additional XSS protection
    res.setHeader('X-XSS-Protection', '1; mode=block');
    
    // Strict-Transport-Security - Forces HTTPS (in production)
    if (USE_HTTPS) {
        res.setHeader('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
    }
    
    next();
});

// ============================================================================
// ROUTES
// ============================================================================

// Import authentication routes
const authRoutes = require('./routes/auth');
app.use('/api/auth', authRoutes);

// Redirect root to login
app.get('/', (req, res) => {
    if (req.session && req.session.isOTPVerified) {
        res.redirect('/dashboard.html');
    } else {
        res.redirect('/login.html');
    }
});

// Health check endpoint
app.get('/api/health', (req, res) => {
    res.json({ status: 'ok', timestamp: new Date().toISOString() });
});

// ============================================================================
// ERROR HANDLING
// ============================================================================

// 404 Not Found handler
app.use((req, res) => {
    res.status(404).json({
        success: false,
        message: 'Endpoint not found'
    });
});

// Global error handler
app.use((err, req, res, next) => {
    console.error('Unhandled error:', err);
    res.status(err.status || 500).json({
        success: false,
        message: err.message || 'Internal server error'
    });
});

// ============================================================================
// SERVER STARTUP
// ============================================================================

async function startServer() {
    try {
        // Test database connection
        const connection = await pool.getConnection();
        connection.release();
        console.log('✅ Database connection verified');

        // Initialize database schema and add missing columns
        await initializeDatabaseSchema();

        if (USE_HTTPS) {
            // Load SSL/TLS certificates
            const certPath = path.join(__dirname, 'ssl');
            const keyPath = path.join(certPath, 'private-key.pem');
            const certFilePath = path.join(certPath, 'certificate.pem');

            if (!fs.existsSync(keyPath) || !fs.existsSync(certFilePath)) {
                console.warn('⚠️  SSL certificates not found. Please generate them:');
                console.warn('   1. Create ssl/ directory');
                console.warn('   2. Generate: openssl req -nodes -new -x509 -keyout ssl/private-key.pem -out ssl/certificate.pem -days 365');
                console.log('📌 Falling back to HTTP...');
                startHttpServer();
                return;
            }

            const options = {
                key: fs.readFileSync(keyPath),
                cert: fs.readFileSync(certFilePath)
            };

            startHttpsServer(options);
        } else {
            startHttpServer();
        }

    } catch (error) {
        console.error('❌ Failed to start server:', error.message);
        process.exit(1);
    }
}

function startHttpServer() {
    const server = http.createServer(app);
    
    // Attempt to start on the configured port
    server.listen(PORT, () => {
        console.log(`🚀 HTTP Server running on http://localhost:${PORT}`);
        console.log(`📋 Access the application: http://localhost:${PORT}`);
    });
    
    // Handle port in use error - try next port
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.warn(`\n⚠️  Port ${PORT} is already in use (EADDRINUSE)`);
            console.warn(`   This means another process is using port ${PORT}`);
            
            const nextPort = PORT + 1;
            console.log(`\n🔄 Attempting to use port ${nextPort} instead...\n`);
            
            const newServer = http.createServer(app);
            newServer.listen(nextPort, () => {
                console.log(`🚀 HTTP Server running on http://localhost:${nextPort}`);
                console.log(`📋 Access the application: http://localhost:${nextPort}`);
                console.log(`\n💡 NOTE: Port ${PORT} was in use.`);
                console.log(`   To free port ${PORT}, run: taskkill /IM node.exe /F\n`);
            });
            
            // If second port also fails
            newServer.on('error', (err) => {
                if (err.code === 'EADDRINUSE') {
                    console.error(`\n❌ ERROR: Ports ${PORT} and ${nextPort} are both in use!`);
                    console.error(`\n🔧 Solutions:`);
                    console.error(`   1. Kill all Node processes: taskkill /IM node.exe /F`);
                    console.error(`   2. Check which processes use the ports:`);
                    console.error(`      netstat -ano | findstr :${PORT}`);
                    console.error(`   3. Change the port in .env file: PORT=3002\n`);
                    process.exit(1);
                } else {
                    console.error('❌ Server error:', err.message);
                    process.exit(1);
                }
            });
        } else {
            console.error('❌ Server error:', err.message);
            process.exit(1);
        }
    });
}

function startHttpsServer(options) {
    const server = https.createServer(options, app);
    
    // Attempt to start on the configured port
    server.listen(PORT, () => {
        console.log(`🔐 HTTPS Server running on https://localhost:${PORT}`);
        console.log(`📋 Access the application: https://localhost:${PORT}`);
        console.log(`⚠️  Note: Self-signed certificate will trigger browser warnings - this is expected`);
    });
    
    // Handle port in use error - try next port
    server.on('error', (err) => {
        if (err.code === 'EADDRINUSE') {
            console.warn(`\n⚠️  Port ${PORT} is already in use (EADDRINUSE)`);
            
            const nextPort = PORT + 1;
            console.log(`🔄 Attempting to use port ${nextPort} instead...\n`);
            
            const newServer = https.createServer(options, app);
            newServer.listen(nextPort, () => {
                console.log(`🔐 HTTPS Server running on https://localhost:${nextPort}`);
                console.log(`📋 Access the application: https://localhost:${nextPort}`);
                console.log(`\n💡 NOTE: Port ${PORT} was in use.`);
                console.log(`   To free port ${PORT}, run: taskkill /IM node.exe /F\n`);
            });
            
            // If second port also fails
            newServer.on('error', (err) => {
                if (err.code === 'EADDRINUSE') {
                    console.error(`\n❌ ERROR: Ports ${PORT} and ${nextPort} are both in use!`);
                    console.error(`\n🔧 Solutions:`);
                    console.error(`   1. Kill all Node processes: taskkill /IM node.exe /F`);
                    console.error(`   2. Check which processes use the ports:`);
                    console.error(`      netstat -ano | findstr :${PORT}`);
                    console.error(`   3. Change the port in .env file: PORT=3002\n`);
                    process.exit(1);
                } else {
                    console.error('❌ Server error:', err.message);
                    process.exit(1);
                }
            });
        } else {
            console.error('❌ Server error:', err.message);
            process.exit(1);
        }
    });
}

// Start the server
startServer();

// Graceful shutdown
process.on('SIGTERM', () => {
    console.log('SIGTERM received. Shutting down gracefully...');
    pool.end(() => {
        console.log('Database pool closed');
        process.exit(0);
    });
});
