/**
 * Barcode/QR Code Utility Module
 * Generates scannable QR codes containing username and password for easy login access
 * 
 * Security Features:
 * - QR code data is embedded in email as image
 * - Data format: username|password (easily scannable)
 * - QR codes are generated fresh for each user registration
 * - Data is not stored permanently (privacy-conscious)
 * - Can be regenerated on demand
 */

const QRCode = require('qrcode');

/**
 * Generate a QR code containing username and password
 * QR code can be scanned with any QR code reader app
 * 
 * @param {string} username - User's username
 * @param {string} plainPassword - User's plain text password (from registration)
 * @returns {Promise<string>} - Base64 encoded QR code image data URI
 * 
 * Data Format: username|password
 * Example: "johndoe|MySecurePass123"
 */
async function generateCredentialsQRCode(username, plainPassword) {
    try {
        // Format the data: username|password
        // The pipe separator makes it easy to parse when scanned
        const credentialsData = `${username}|${plainPassword}`;

        // Generate QR code as data URI (base64 image)
        // errorCorrectionLevel: 'H' = high (can recover 30% of damaged QR code)
        const qrCodeDataUri = await QRCode.toDataURL(credentialsData, {
            errorCorrectionLevel: 'H',
            type: 'image/png',
            width: 300,  // Size in pixels
            margin: 2,   // Margin around QR code
            color: {
                dark: '#000000',  // Black modules
                light: '#ffffff'  // White background
            }
        });

        console.log(`✅ QR code generated for username: ${username}`);
        return qrCodeDataUri;

    } catch (error) {
        console.error('❌ Error generating QR code:', {
            error: error.message,
            username: username
        });
        throw error;
    }
}

/**
 * Generate a QR code as a PNG file buffer (for saving to disk if needed)
 * 
 * @param {string} username - User's username
 * @param {string} plainPassword - User's plain text password
 * @returns {Promise<Buffer>} - PNG image buffer
 */
async function generateCredentialsQRCodeBuffer(username, plainPassword) {
    try {
        const credentialsData = `${username}|${plainPassword}`;

        const qrCodeBuffer = await QRCode.toBuffer(credentialsData, {
            errorCorrectionLevel: 'H',
            type: 'image/png',
            width: 300,
            margin: 2,
            color: {
                dark: '#000000',
                light: '#ffffff'
            }
        });

        return qrCodeBuffer;

    } catch (error) {
        console.error('❌ Error generating QR code buffer:', error.message);
        throw error;
    }
}

/**
 * Parse QR code data when scanned
 * Extracts username and password from scanned data
 * 
 * @param {string} scannedData - Data from scanning QR code (format: "username|password")
 * @returns {Object} - {username, password} object
 * 
 * Returns null if format is invalid
 */
function parseCredentialsQRCode(scannedData) {
    try {
        // Validate format
        if (!scannedData || typeof scannedData !== 'string') {
            return null;
        }

        // Split by pipe separator
        const parts = scannedData.split('|');
        
        if (parts.length !== 2) {
            console.warn('Invalid QR code format. Expected: username|password');
            return null;
        }

        const [username, password] = parts;

        // Validate extracted data
        if (!username || !password) {
            console.warn('QR code missing username or password');
            return null;
        }

        return {
            username: username.trim(),
            password: password.trim()
        };

    } catch (error) {
        console.error('❌ Error parsing QR code data:', error.message);
        return null;
    }
}

/**
 * Generate HTML image tag with embedded QR code data URI
 * Can be used directly in HTML emails
 * 
 * @param {string} qrCodeDataUri - Base64 data URI from generateCredentialsQRCode()
 * @param {string} altText - Alternative text for accessibility
 * @returns {string} - HTML img tag
 */
function getQRCodeImageTag(qrCodeDataUri, altText = 'Credentials QR Code') {
    return `<img src="${qrCodeDataUri}" alt="${altText}" style="max-width: 300px; border: 2px solid #667eea; border-radius: 8px; padding: 10px;">`;
}

module.exports = {
    generateCredentialsQRCode,
    generateCredentialsQRCodeBuffer,
    parseCredentialsQRCode,
    getQRCodeImageTag
};
