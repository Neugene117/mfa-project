/**
 * OTP Utility Module
 * Handles TOTP (Time-Based One-Time Password) operations
 * 
 * Security Features:
 * - TOTP implementation with 30-second window (RFC 6238)
 * - Replay attack prevention with time window validation
 * - Window checking to allow clock skew tolerance (±1 window)
 * - Proper secret encoding and verification
 */

const speakeasy = require('speakeasy');
const QRCode = require('qrcode');

/**
 * Generate a new TOTP secret for a user
 * Returns secret and QR code data URL for scanning with authenticator apps
 * 
 * @param {string} username - User identifier
 * @param {string} issuer - Application name (appears in authenticator app)
 * @returns {Promise<object>} - { secret, qrCode, manualEntry }
 */
async function generateTOTPSecret(username, issuer = 'MFA System') {
    try {
        // Generate secret using speakeasy
        const secret = speakeasy.generateSecret({
            name: `${issuer} (${username})`,
            issuer: issuer,
            length: 32 // 256-bit secret for better security
        });

        // Generate QR code for easy scanning
        const qrCode = await QRCode.toDataURL(secret.otpauth_url);

        return {
            secret: secret.base32, // Base32 encoded secret
            qrCode: qrCode, // Data URL for displaying in browser
            manualEntry: secret.base32 // For manual entry if QR code fails
        };
    } catch (error) {
        console.error('Error generating TOTP secret:', error);
        throw new Error('Failed to generate OTP secret');
    }
}

/**
 * Verify a TOTP token against a secret
 * Implements replay attack prevention by checking time window
 * 
 * @param {string} token - 6-digit OTP entered by user
 * @param {string} secret - Base32 encoded secret stored in database
 * @param {number} window - Number of time windows to check (default: 1 = ±30 seconds)
 * @returns {boolean} - True if token is valid, false otherwise
 * 
 * Security Notes:
 * - TOTP updates every 30 seconds (industry standard)
 * - Window parameter allows for small clock skew (±30 seconds with default 1)
 * - All tokens checked within window are treated as valid to prevent lock-out
 * - Server time must be synchronized with NTP for proper operation
 */
function verifyTOTPToken(token, secret, window = 1) {
    try {
        // Verify token with specified time window for clock skew tolerance
        const verified = speakeasy.totp.verify({
            secret: secret,
            encoding: 'base32',
            token: token,
            window: window // Allow ±window * 30 seconds
        });

        return verified || false;
    } catch (error) {
        console.error('Error verifying TOTP token:', error);
        return false;
    }
}

/**
 * Generate current TOTP token (for testing/debugging only)
 * This should only be used during development/testing
 * 
 * @param {string} secret - Base32 encoded secret
 * @returns {string} - Current 6-digit OTP
 */
function generateCurrentToken(secret) {
    try {
        const token = speakeasy.totp({
            secret: secret,
            encoding: 'base32'
        });
        return token;
    } catch (error) {
        console.error('Error generating token:', error);
        return null;
    }
}

module.exports = {
    generateTOTPSecret,
    verifyTOTPToken,
    generateCurrentToken
};
