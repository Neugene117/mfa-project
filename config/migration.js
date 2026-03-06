/**
 * Database Migration/Initialization Module
 * Automatically adds missing columns for email OTP functionality
 * Runs on server startup to ensure database schema is up-to-date
 */

const pool = require('./db');
require('dotenv').config();

/**
 * List of required columns for email OTP functionality
 */
const requiredColumns = [
    {
        name: 'email_otp',
        definition: "VARCHAR(6) NULL DEFAULT NULL",
        after: 'otp_secret'
    },
    {
        name: 'email_otp_expires',
        definition: "DATETIME NULL DEFAULT NULL",
        after: 'email_otp'
    },
    {
        name: 'email_otp_attempts',
        definition: "INT DEFAULT 0",
        after: 'email_otp_expires'
    },
    {
        name: 'email_verified',
        definition: "BOOLEAN DEFAULT FALSE",
        after: 'email_otp_attempts'
    }
];

/**
 * Check if a column exists in the users table
 */
async function columnExists(connection, tableName, columnName) {
    try {
        const [result] = await connection.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
             WHERE TABLE_NAME = ? AND COLUMN_NAME = ? AND TABLE_SCHEMA = DATABASE()`,
            [tableName, columnName]
        );
        return result.length > 0;
    } catch (error) {
        console.error(`Error checking column ${columnName}:`, error.message);
        return false;
    }
}

/**
 * Get all columns in the users table
 */
async function getTableColumns(connection, tableName) {
    try {
        const [columns] = await connection.query(
            `SELECT COLUMN_NAME FROM INFORMATION_SCHEMA.COLUMNS 
             WHERE TABLE_NAME = ? AND TABLE_SCHEMA = DATABASE()`,
            [tableName]
        );
        return columns.map(col => col.COLUMN_NAME);
    } catch (error) {
        console.error(`Error getting table columns:`, error.message);
        return [];
    }
}

/**
 * Add a column to the users table if it doesn't exist
 */
async function addColumnIfMissing(connection, columnName, columnDefinition, afterColumn) {
    try {
        const exists = await columnExists(connection, 'users', columnName);
        
        if (exists) {
            console.log(`✔️  Column '${columnName}' already exists`);
            return true;
        }

        console.log(`➕ Adding missing column '${columnName}'...`);
        
        const query = `ALTER TABLE users ADD COLUMN ${columnName} ${columnDefinition} AFTER ${afterColumn}`;
        await connection.query(query);
        
        console.log(`✅ Column '${columnName}' added successfully`);
        return true;
    } catch (error) {
        if (error.code === 'ER_DUP_FIELDNAME') {
            console.log(`✔️  Column '${columnName}' already exists (duplicate check)`);
            return true;
        }
        console.error(`❌ Error adding column '${columnName}':`, error.message);
        return false;
    }
}

/**
 * Add the email_verified index if it doesn't exist
 */
async function addIndexIfMissing(connection) {
    try {
        const [indexes] = await connection.query(
            `SELECT INDEX_NAME FROM INFORMATION_SCHEMA.STATISTICS 
             WHERE TABLE_NAME = 'users' AND INDEX_NAME = 'idx_email_verified' AND TABLE_SCHEMA = DATABASE()`
        );

        if (indexes.length > 0) {
            console.log(`✔️  Index 'idx_email_verified' already exists`);
            return true;
        }

        console.log(`➕ Adding index 'idx_email_verified'...`);
        await connection.query(`ALTER TABLE users ADD KEY idx_email_verified (email_verified)`);
        console.log(`✅ Index 'idx_email_verified' added successfully`);
        return true;
    } catch (error) {
        if (error.code === 'ER_DUP_KEYNAME') {
            console.log(`✔️  Index 'idx_email_verified' already exists (duplicate check)`);
            return true;
        }
        console.error(`⚠️  Warning adding index 'idx_email_verified':`, error.message);
        return true; // Don't fail on index errors
    }
}

/**
 * Initialize database schema and add missing columns
 * This function runs on server startup
 */
async function initializeDatabaseSchema() {
    let connection;
    try {
        console.log('\n🔍 Checking database schema...');
        connection = await pool.getConnection();

        // Get current columns
        const currentColumns = await getTableColumns(connection, 'users');
        console.log(`Current users table columns: ${currentColumns.join(', ')}`);

        // Track success
        let allSuccess = true;

        // Add missing columns
        for (const column of requiredColumns) {
            const success = await addColumnIfMissing(
                connection,
                column.name,
                column.definition,
                column.after
            );
            if (!success) {
                allSuccess = false;
            }
        }

        // Add index
        const indexSuccess = await addIndexIfMissing(connection);
        if (!indexSuccess) {
            allSuccess = false;
        }

        if (allSuccess) {
            console.log('✅ Database schema is up-to-date\n');
        } else {
            console.log('⚠️  Some schema updates failed, but server will continue\n');
        }

        return allSuccess;

    } catch (error) {
        console.error('❌ Database schema initialization error:', error.message);
        console.log('⚠️  Continuing anyway... (May fail during first registration)\n');
        return false;
    } finally {
        if (connection) {
            connection.release();
        }
    }
}

module.exports = {
    initializeDatabaseSchema,
    columnExists,
    getTableColumns,
    addColumnIfMissing,
    addIndexIfMissing
};
