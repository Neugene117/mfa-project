/**
 * Database Configuration Module
 * Establishes secure MySQL connection with connection pooling for better performance
 * 
 * Security Features:
 * - Connection pooling to prevent connection exhaustion
 * - Environment-based credentials to protect sensitive data
 * - Proper error handling and logging
 */

const mysql = require('mysql2/promise');
require('dotenv').config();

// Create connection pool for better performance and resource management
const pool = mysql.createPool({
    host: process.env.DB_HOST || 'localhost',
    user: process.env.DB_USER || 'root',
    password: process.env.DB_PASSWORD || '',
    database: process.env.DB_NAME || 'mfa_system',
    waitForConnections: true,
    connectionLimit: 10, // Limit number of concurrent connections
    queueLimit: 0
});

// Test connection on startup
pool.getConnection()
    .then(conn => {
        console.log('✅ Database connected successfully');
        conn.release();
    })
    .catch(err => {
        console.error('❌ Database connection failed:', err.message);
        process.exit(1);
    });

module.exports = pool;
