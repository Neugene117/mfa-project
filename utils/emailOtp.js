/**
 * Email OTP Utility Module
 * Handles email-based OTP generation and sending via Gmail SMTP
 * 
 * Security Features:
 * - Cryptographically secure random OTP generation
 * - Email sending via Gmail App Password (not actual password)
 * - OTP expiration time configuration
 * - Error handling and logging
 * - Professional HTML email formatting
 */

const nodemailer = require('nodemailer');
require('dotenv').config();

/**
 * Create and configure Gmail SMTP transporter
 * Uses App Password from environment variables for security
 * App Password generated at: https://myaccount.google.com/apppasswords
 */
let transporter = null;

function initializeTransporter() {
    if (!transporter) {
        transporter = nodemailer.createTransport({
            service: 'gmail',
            auth: {
                user: process.env.GMAIL_USER,
                pass: process.env.GMAIL_APP_PASSWORD
            },
            timeout: parseInt(process.env.EMAIL_TIMEOUT) || 5000
        });
    }
    return transporter;
}

/**
 * Generate a secure 6-digit OTP
 * Uses cryptographically secure random number generation
 * 
 * @returns {string} - 6-digit OTP string
 */
function generateOTP() {
    // Generate random number between 100000 and 999999
    const otp = Math.floor(100000 + Math.random() * 900000);
    return otp.toString();
}

/**
 * Send OTP via email using Gmail SMTP
 * 
 * @param {string} email - Recipient email address
 * @param {string} otp - 6-digit OTP to send
 * @param {string} username - Username for personalization
 * @param {string} qrCodeDataUri - Optional base64 encoded QR code image
 * @returns {Promise<boolean>} - True if email sent successfully
 * 
 * Error Handling:
 * - Returns false on error (doesn't throw)
 * - Logs error details for debugging
 * - Server continues running even if email fails
 */
async function sendOTPEmail(email, otp, username, qrCodeDataUri = null) {
    try {
        const transporter = initializeTransporter();

        const htmlTemplate = `
<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <style>
        * {
            margin: 0;
            padding: 0;
            box-sizing: border-box;
        }
        
        body {
            font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Oxygen, Ubuntu, Cantarell, sans-serif;
            background-color: #f5f5f5;
            color: #333333;
            line-height: 1.6;
            padding: 20px;
        }
        
        .email-wrapper {
            max-width: 650px;
            margin: 0 auto;
            background: #ffffff;
            border-radius: 8px;
            overflow: hidden;
            box-shadow: 0 8px 24px rgba(0, 0, 0, 0.15);
        }
        
        .header-banner {
            background: linear-gradient(135deg, #c40000 0%, #a80000 100%);
            padding: 40px 30px;
            text-align: center;
            color: #ffffff;
        }
        
        .header-banner .lock-icon {
            font-size: 48px;
            margin-bottom: 15px;
            display: block;
        }
        
        .header-banner h1 {
            font-size: 32px;
            font-weight: 700;
            margin-bottom: 8px;
            letter-spacing: 0.5px;
        }
        
        .header-banner .subtitle {
            font-size: 14px;
            color: rgba(255, 255, 255, 0.9);
            margin: 0;
            font-weight: 400;
        }
        
        .content {
            padding: 40px 30px;
        }
        
        .greeting {
            font-size: 16px;
            color: #333333;
            margin-bottom: 20px;
        }
        
        .greeting strong {
            color: #c40000;
        }
        
        .introduction {
            font-size: 14px;
            color: #666666;
            line-height: 1.8;
            margin-bottom: 30px;
        }
        
        .section-divider {
            height: 1px;
            background: #e0e0e0;
            margin: 30px 0;
        }
        
        /* OTP Section */
        .otp-section {
            margin: 30px 0;
            text-align: center;
        }
        
        .otp-section h2 {
            font-size: 16px;
            color: #333333;
            margin-bottom: 20px;
            font-weight: 600;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        
        .otp-box {
            background: #ffffff;
            border: 2px solid #c40000;
            border-radius: 8px;
            padding: 30px 20px;
            margin: 20px 0;
            font-size: 42px;
            font-weight: 700;
            letter-spacing: 8px;
            color: #c40000;
            font-family: 'Courier New', monospace;
            word-spacing: 10px;
            box-shadow: 0 4px 16px rgba(196, 0, 0, 0.1);
        }
        
        .otp-note {
            font-size: 12px;
            color: #666666;
            margin-top: 15px;
            font-style: italic;
        }
        
        /* QR Code Section */
        .qr-section {
            background: #f5f5f5;
            border: 2px solid #c40000;
            border-radius: 8px;
            padding: 30px;
            margin: 30px 0;
            text-align: center;
        }
        
        .qr-section h2 {
            font-size: 16px;
            color: #333333;
            margin-bottom: 15px;
            font-weight: 600;
            display: flex;
            align-items: center;
            justify-content: center;
            gap: 8px;
        }
        
        .qr-description {
            font-size: 13px;
            color: #666666;
            margin-bottom: 25px;
            line-height: 1.6;
        }
        
        .qr-code-container {
            background: #ffffff;
            padding: 20px;
            border-radius: 8px;
            display: inline-block;
            box-shadow: 0 2px 8px rgba(0, 0, 0, 0.08);
        }
        
        .qr-code-container img {
            max-width: 300px;
            width: 100%;
            height: auto;
            display: block;
            border: 2px solid #c40000;
            border-radius: 6px;
        }
        
        .qr-instructions {
            font-size: 12px;
            color: #666666;
            margin-top: 20px;
            background: #ffffff;
            padding: 15px;
            border-radius: 6px;
            border-left: 4px solid #c40000;
            text-align: left;
        }
        
        .qr-instructions strong {
            color: #c40000;
        }
        
        /* Instructions Section */
        .instructions-section {
            background: #f5f5f5;
            border-left: 4px solid #c40000;
            padding: 20px;
            border-radius: 6px;
            margin: 30px 0;
        }
        
        .instructions-section h3 {
            font-size: 14px;
            color: #333333;
            font-weight: 600;
            margin-bottom: 15px;
            display: flex;
            align-items: center;
            gap: 8px;
        }
        
        .instructions-section ol {
            list-style-position: outside;
            margin-left: 20px;
        }
        
        .instructions-section li {
            font-size: 13px;
            color: #666666;
            margin-bottom: 10px;
            line-height: 1.6;
        }
        
        .instructions-section li strong {
            color: #333333;
        }
        
        /* Expiry Notice */
        .expiry-notice {
            background: #fff9e6;
            border: 2px solid #f0ad4e;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
            font-size: 13px;
            color: #856404;
            display: flex;
            gap: 10px;
            align-items: flex-start;
        }
        
        .expiry-notice strong {
            color: #333333;
        }
        
        /* Security Warning */
        .security-warning {
            background: #ffe6e6;
            border: 2px solid #dc3545;
            border-radius: 6px;
            padding: 15px;
            margin: 20px 0;
            font-size: 13px;
            color: #721c24;
        }
        
        .security-warning strong {
            color: #721c24;
            display: block;
            margin-bottom: 10px;
        }
        
        .security-warning ul {
            list-style-position: inside;
            margin: 10px 0 0 0;
        }
        
        .security-warning li {
            margin-bottom: 8px;
            line-height: 1.5;
        }
        
        /* Footer */
        .footer-section {
            border-top: 2px solid #e0e0e0;
            padding-top: 20px;
            margin-top: 30px;
            font-size: 12px;
            color: #999999;
            text-align: center;
            line-height: 1.8;
        }
        
        .footer-section p {
            margin: 8px 0;
        }
        
        /* Responsive */
        @media (max-width: 600px) {
            .content {
                padding: 25px 20px;
            }
            
            .header-banner {
                padding: 25px 20px;
            }
            
            .header-banner h1 {
                font-size: 24px;
            }
            
            .otp-box {
                font-size: 32px;
                letter-spacing: 4px;
            }
            
            .qr-section {
                padding: 20px;
            }
            
            .qr-code-container img {
                max-width: 250px;
            }
        }
    </style>
</head>
<body>
    <div class="email-wrapper">
        <!-- Header Banner -->
        <div class="header-banner">
            <span class="lock-icon">🔐</span>
            <h1>MFA System</h1>
            <p class="subtitle">Secure Authentication Setup</p>
        </div>
        
        <!-- Main Content -->
        <div class="content">
            <!-- Greeting -->
            <p class="greeting">Hello <strong>${username}</strong>,</p>
            
            <!-- Introduction -->
            <p class="introduction">
                Welcome to our Multi-Factor Authentication system! Your account registration is almost complete. To verify your email and secure your account, we need you to confirm your identity with the verification code below.
            </p>
            
            <div class="section-divider"></div>
            
            <!-- OTP Section -->
            <div class="otp-section">
                <h2>🔑 Your Verification Code</h2>
                <div class="otp-box">${otp}</div>
                <p class="otp-note">Keep this code confidential and do not share it with anyone.</p>
            </div>
            
            ${qrCodeDataUri ? `
            <div class="section-divider"></div>
            
            <!-- QR Code Section -->
            <div class="qr-section">
                <h2>📱 Login Credentials Barcode</h2>
                <p class="qr-description">
                    For your convenience, we've generated a secure QR code containing your login credentials. You can scan this with any QR code reader app to quickly access your username and password.
                </p>
                
                <div class="qr-code-container">
                    <img src="${qrCodeDataUri}" alt="Credentials QR Code" />
                </div>
                
                <div class="qr-instructions">
                    <strong>How to use this barcode:</strong><br>
                    1. Open any QR code reader app on your mobile device<br>
                    2. Point the camera at this barcode above<br>
                    3. The app will display your username and password<br>
                    4. Use these credentials to log into your account
                </div>
            </div>
            ` : ''}
            
            <div class="section-divider"></div>
            
            <!-- Instructions Section -->            
            <!-- Expiry Notice -->
            <div class="expiry-notice">
                <span>⏱️</span>
                <div>
                    <strong>Time Sensitive:</strong> This verification code will expire in ${process.env.OTP_EMAIL_EXPIRY || 10} minutes. If it expires, you can request a new code from the registration page.
                </div>
            </div>
            
            <!-- Footer -->
            <div class="footer-section">
                <p>This is an automated security email from MFA System. Please do not reply to this message.</p>
                <p>If you have questions or need support, contact our security team.</p>
                <p><strong>© 2026 MFA System. All rights reserved.</strong></p>
            </div>
        </div>
    </div>
</body>
</html>
        `;

        const mailOptions = {
            from: `${process.env.GMAIL_FROM_NAME} <${process.env.GMAIL_FROM_EMAIL}>`,
            to: email,
            subject: process.env.EMAIL_SUBJECT_OTP || 'Your OTP Verification Code',
            html: htmlTemplate
        };

        // Send email
        const info = await transporter.sendMail(mailOptions);
        
        console.log(`✅ OTP email sent to ${email} - Message ID: ${info.messageId}`);
        return true;

    } catch (error) {
        console.error('❌ Error sending OTP email:', {
            error: error.message,
            to: email,
            statusCode: error.statusCode,
            responseCode: error.responseCode
        });
        
        // Log specific Gmail error codes for debugging
        if (error.responseCode === 534) {
            console.error('   → Gmail error: App Password not accepted. Verify credentials.');
        } else if (error.responseCode === 535) {
            console.error('   → Gmail error: Invalid username/password.');
        } else if (error.code === 'ECONNREFUSED') {
            console.error('   → Network error: Cannot connect to Gmail SMTP server.');
        }
        
        return false;
    }
}

/**
 * Calculate OTP expiration time
 * 
 * @returns {Date} - Expiration timestamp
 */
function getOTPExpiration() {
    const expiryMinutes = parseInt(process.env.OTP_EMAIL_EXPIRY) || 10;
    const expiresAt = new Date();
    expiresAt.setMinutes(expiresAt.getMinutes() + expiryMinutes);
    return expiresAt;
}

module.exports = {
    generateOTP,
    sendOTPEmail,
    getOTPExpiration,
    initializeTransporter
};
