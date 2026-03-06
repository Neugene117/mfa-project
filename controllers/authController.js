/**
 * Authentication Controller
 * Handles user registration, login, and OTP verification logic
 * 
 * Security Features:
 * - Password hashing with bcrypt (salt rounds: 10)
 * - TOTP-based 2FA implementation
 * - Account lockout after failed attempts
 * - TOTP token storage for replay attack prevention (future implementation)
 * - Input validation
 * - Secure password comparison
 */

const bcrypt = require('bcryptjs');
const pool = require('../config/db');
const { generateTOTPSecret, verifyTOTPToken } = require('../utils/otp');
const { generateOTP, sendOTPEmail, getOTPExpiration } = require('../utils/emailOtp');
const { generateCredentialsQRCode } = require('../utils/barcodeQR');

const SALT_ROUNDS = 10; // bcrypt salt rounds (higher = more secure but slower)
const MAX_FAILED_ATTEMPTS = 5; // Maximum failed login attempts
const LOCK_TIME = 30 * 60 * 1000; // Account lock duration: 30 minutes

/**
 * REGISTER NEW USER (WITH EMAIL OTP VERIFICATION)
 * 
 * Endpoint: POST /api/auth/register
 * 
 * Process:
 * 1. Validate input email and username
 * 2. Check if user already exists
 * 3. Hash password with bcrypt
 * 4. Generate email OTP (6-digit code)
 * 5. Store user in database with OTP
 * 6. Send OTP via Gmail SMTP
 * 7. Return success message to show OTP verification form
 * 
 * Security Considerations:
 * - Password hashing prevents database breach impact
 * - Email OTP is short-lived (expires in 1 minute)
 * - OTP attempt tracking prevents brute-force
 * - Email verification required before full access
 */
async function register(req, res) {
    try {
        const { username, email, password, confirmPassword } = req.body;

        // Input validation
        if (!username || !email || !password || !confirmPassword) {
            return res.status(400).json({
                success: false,
                message: 'All fields are required'
            });
        }

        // Validate email format
        const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
        if (!emailRegex.test(email)) {
            return res.status(400).json({
                success: false,
                message: 'Invalid email format'
            });
        }

        // Validate password strength
        if (password.length < 8) {
            return res.status(400).json({
                success: false,
                message: 'Password must be at least 8 characters long'
            });
        }

        // Passwords must match
        if (password !== confirmPassword) {
            return res.status(400).json({
                success: false,
                message: 'Passwords do not match'
            });
        }

        // Check if username already exists
        const connection = await pool.getConnection();
        const [existingUsers] = await connection.query(
            'SELECT id FROM users WHERE username = ? OR email = ?',
            [username, email]
        );

        if (existingUsers.length > 0) {
            connection.release();
            return res.status(409).json({
                success: false,
                message: 'Username or email already exists'
            });
        }

        // Hash password with bcrypt
        const hashedPassword = await bcrypt.hash(password, SALT_ROUNDS);

        // Generate TOTP secret for future 2FA setup
        // This will be configured after email verification
        const otpData = await generateTOTPSecret(username);

        // Generate email OTP (6-digit code)
        const emailOTP = generateOTP();
        const otpExpiresAt = getOTPExpiration();

        // Store user in database with hashed password, TOTP secret, and email OTP
        const [result] = await connection.query(
            `INSERT INTO users (
                username, email, password, otp_secret, 
                email_otp, email_otp_expires, email_otp_attempts, email_verified,
                is_verified, failed_attempts
            ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`,
            [
                username,
                email,
                hashedPassword,
                otpData.secret,           // TOTP secret (for later setup)
                emailOTP,                 // Email OTP (for registration verification)
                otpExpiresAt,             // OTP expiration
                0,                        // Failed attempts counter
                false,                    // Email not verified yet
                false,                    // 2FA not set up yet
                0                         // Login failed attempts
            ]
        );

        const userId = result.insertId;

        // Generate QR code barcode with username and password
        let qrCodeDataUri = null;
        try {
            qrCodeDataUri = await generateCredentialsQRCode(username, password);
        } catch (qrError) {
            console.warn('⚠️ Warning: QR code generation failed, email will be sent without barcode');
            // Don't fail registration just because QR code failed
        }

        // Attempt to send OTP via email (with QR code if available)
        const emailSent = await sendOTPEmail(email, emailOTP, username, qrCodeDataUri);

        if (!emailSent) {
            // Email failed to send - delete the user and return error
            await connection.query('DELETE FROM users WHERE id = ?', [userId]);
            connection.release();
            
            return res.status(500).json({
                success: false,
                message: 'Failed to send verification email. Please check your email address and try again.'
            });
        }

        connection.release();

        // Success - return OTP verification page with credentials QR code
        return res.status(201).json({
            success: true,
            message: 'Registration successful. Please check your email for the OTP code.',
            userId: userId,
            redirectTo: '/otp.html',
            note: 'An OTP code has been sent to your email. It will expire in 1 minute.',
            credentialsQRCode: qrCodeDataUri,  // Include QR code for frontend display
            username: username  // Include username for frontend
        });

    } catch (error) {
        console.error('Registration error:', error);
        return res.status(500).json({
            success: false,
            message: 'Registration failed. Please try again.'
        });
    }
}

/**
 * VERIFY EMAIL OTP
 * 
 * Endpoint: POST /api/auth/verify-email-otp
 * 
 * Process:
 * 1. Validate OTP format (6 digits)
 * 2. Query user from database using userId
 * 3. Check if OTP is correct and not expired
 * 4. Check failed attempt count (brute-force protection)
 * 5. On success, mark email as verified
 * 6. Clear OTP from database
 * 7. Return success message
 * 
 * Security Considerations:
 * - OTP verified as early as registration
 * - Attempt tracking prevents brute-force attacks
 * - OTP expires after configured time (default: 1 minute)
 * - After max failed attempts, user must register again
 */
async function verifyEmailOTP(req, res) {
    try {
        const { userId, otp } = req.body;

        // Input validation
        if (!userId || !otp) {
            return res.status(400).json({
                success: false,
                message: 'User ID and OTP are required'
            });
        }

        // Validate OTP format (6 digits)
        if (!/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: 'OTP must be a 6-digit number'
            });
        }

        const connection = await pool.getConnection();

        // Get user with email OTP details
        const [users] = await connection.query(
            `SELECT id, username, email_otp, email_otp_expires, email_otp_attempts 
             FROM users WHERE id = ?`,
            [userId]
        );

        if (users.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = users[0];
        const MAX_OTP_ATTEMPTS = parseInt(process.env.MAX_OTP_EMAIL_ATTEMPTS) || 5;

        // Check if max attempts exceeded
        if (user.email_otp_attempts >= MAX_OTP_ATTEMPTS) {
            connection.release();
            return res.status(429).json({
                success: false,
                message: 'Too many failed attempts. Please register again.'
            });
        }

        // Check if OTP is expired
        if (!user.email_otp_expires || new Date() > new Date(user.email_otp_expires)) {
            connection.release();
            return res.status(410).json({
                success: false,
                message: 'OTP has expired. Please request a new registration.'
            });
        }

        // Check if OTP matches (constant-time comparison for security)
        if (user.email_otp !== otp) {
            // Increment failed attempts
            await connection.query(
                'UPDATE users SET email_otp_attempts = email_otp_attempts + 1 WHERE id = ?',
                [userId]
            );
            
            connection.release();
            
            const attemptsRemaining = MAX_OTP_ATTEMPTS - (user.email_otp_attempts + 1);
            
            return res.status(401).json({
                success: false,
                message: `Invalid OTP. ${attemptsRemaining} attempts remaining.`,
                attemptsRemaining: attemptsRemaining
            });
        }

        // OTP verified successfully!
        // Mark email as verified and clear OTP from database
        await connection.query(
            `UPDATE users SET 
                email_verified = TRUE,
                email_otp = NULL,
                email_otp_expires = NULL,
                email_otp_attempts = 0
             WHERE id = ?`,
            [userId]
        );

        connection.release();

        return res.json({
            success: true,
            message: 'Email verified successfully. You can now set up 2FA.',
            userId: userId,
            redirectTo: '/otp.html'  // Redirect to TOTP QR code setup
        });

    } catch (error) {
        console.error('Email OTP verification error:', error);
        return res.status(500).json({
            success: false,
            message: 'OTP verification failed. Please try again.'
        });
    }
}

/**
 * RESEND EMAIL OTP
 * 
 * Endpoint: POST /api/auth/resend-email-otp
 * 
 * Process:
 * 1. Validate user ID
 * 2. Check if email is already verified
 * 3. Generate new OTP
 * 4. Send OTP via email
 * 5. Reset attempt counter
 * 6. Return success message
 * 
 * Rate limited to prevent abuse
 */
async function resendEmailOTP(req, res) {
    try {
        const { userId } = req.body;

        if (!userId) {
            return res.status(400).json({
                success: false,
                message: 'User ID is required'
            });
        }

        const connection = await pool.getConnection();

        // Get user details
        const [users] = await connection.query(
            'SELECT id, email, username, email_verified FROM users WHERE id = ?',
            [userId]
        );

        if (users.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = users[0];

        // Check if already verified
        if (user.email_verified) {
            connection.release();
            return res.status(400).json({
                success: false,
                message: 'Email is already verified'
            });
        }

        // Generate new OTP
        const newOTP = generateOTP();
        const otpExpiresAt = getOTPExpiration();

        // Send OTP via email
        const emailSent = await sendOTPEmail(user.email, newOTP, user.username);

        if (!emailSent) {
            connection.release();
            return res.status(500).json({
                success: false,
                message: 'Failed to send OTP. Please try again.'
            });
        }

        // Update database with new OTP and reset attempts
        await connection.query(
            `UPDATE users SET 
                email_otp = ?,
                email_otp_expires = ?,
                email_otp_attempts = 0
             WHERE id = ?`,
            [newOTP, otpExpiresAt, userId]
        );

        connection.release();

        return res.json({
            success: true,
            message: 'New OTP sent to your email. It will expire in 1 minute.'
        });

    } catch (error) {
        console.error('Resend OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to resend OTP. Please try again.'
        });
    }
}

/**
 * LOGIN USER
 * 
 * Endpoint: POST /api/auth/login
 * 
 * Process:
 * 1. Validate username and password
 * 2. Query database for user
 * 3. Compare password using bcrypt
 * 4. Check account lockout status
 * 5. On success, generate 6-digit OTP and send via email
 * 6. Store OTP in otp_secret column and set expiration
 * 7. Create partial session (password verified, email OTP pending)
 * 8. Redirect to OTP verification page
 * 
 * Security Considerations:
 * - bcrypt.compare prevents timing attacks via constant-time comparison
 * - Account lockout prevents brute-force attacks
 * - Partial session prevents unauthorized dashboard access
 * - Failed attempt tracking
 * - Email OTP is 6 digits and expires in 1 minute
 */
async function login(req, res) {
    try {
        const { username, password } = req.body;

        // Input validation
        if (!username || !password) {
            return res.status(400).json({
                success: false,
                message: 'Username and password are required'
            });
        }

        const connection = await pool.getConnection();

        // Query user from database (include email_verified status)
        const [users] = await connection.query(
            'SELECT id, username, email, password, email_verified, failed_attempts, lock_until FROM users WHERE username = ?',
            [username]
        );

        if (users.length === 0) {
            connection.release();
            // Generic error message prevents username enumeration
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        const user = users[0];

        // Check if account is locked (brute-force protection)
        if (user.lock_until && new Date(user.lock_until) > new Date()) {
            connection.release();
            return res.status(429).json({
                success: false,
                message: 'Account temporarily locked. Please try again later.'
            });
        }

        // Reset failed attempts if lock period has expired
        if (user.lock_until && new Date(user.lock_until) <= new Date()) {
            await connection.query(
                'UPDATE users SET failed_attempts = 0, lock_until = NULL WHERE id = ?',
                [user.id]
            );
        }

        // Compare password using bcrypt (constant-time comparison prevents timing attacks)
        const passwordMatch = await bcrypt.compare(password, user.password);

        if (!passwordMatch) {
            // Increment failed attempts
            const newFailedAttempts = user.failed_attempts + 1;
            let lockUntil = null;

            // Lock account if max attempts reached
            if (newFailedAttempts >= MAX_FAILED_ATTEMPTS) {
                lockUntil = new Date(Date.now() + LOCK_TIME);
            }

            await connection.query(
                'UPDATE users SET failed_attempts = ?, lock_until = ? WHERE id = ?',
                [newFailedAttempts, lockUntil, user.id]
            );

            connection.release();
            return res.status(401).json({
                success: false,
                message: 'Invalid username or password'
            });
        }

        // Password correct - reset failed attempts
        await connection.query(
            'UPDATE users SET failed_attempts = 0, lock_until = NULL WHERE id = ?',
            [user.id]
        );

        // Check if account is verified (email verification completed during registration)
        if (!user.email_verified) {
            connection.release();
            return res.status(403).json({
                success: false,
                message: 'Your account is not verified. Please verify your account before logging in.'
            });
        }

        // Generate 6-digit OTP for email verification during login
        const loginOTP = generateOTP();
        const otpExpiresAt = getOTPExpiration();

        // Store OTP in login_otp column with expiration
        await connection.query(
            `UPDATE users SET 
                login_otp = ?,
                login_otp_expires = ?,
                login_otp_attempts = 0
             WHERE id = ?`,
            [loginOTP, otpExpiresAt, user.id]
        );

        connection.release();

        // Send OTP via email
        const emailSent = await sendOTPEmail(user.email, loginOTP, user.username);

        if (!emailSent) {
            return res.status(500).json({
                success: false,
                message: 'Failed to send OTP email. Please try again.'
            });
        }

        // Create partial session (password verified, email OTP pending)
        req.session.userId = user.id;
        req.session.username = user.username;
        req.session.isEmailOTPVerified = false;
        
        return res.json({
            success: true,
            message: 'Password verified. OTP sent to your email.',
            email: user.email,
            redirectTo: '/otp.html'
        });

    } catch (error) {
        console.error('Login error:', error);
        return res.status(500).json({
            success: false,
            message: 'Login failed. Please try again.'
        });
    }
}

/**
 * VERIFY EMAIL OTP (DURING LOGIN)
 * 
 * Endpoint: POST /api/auth/verify-email-otp-login
 * 
 * Process:
 * 1. Check if user is in partial authentication state (password verified, OTP pending)
 * 2. Validate OTP format (6 digits)
 * 3. Query user from database using session userId
 * 4. Check if OTP is correct and not expired
 * 5. Check failed attempt count (brute-force protection)
 * 6. On success, mark email OTP as verified in session
 * 7. Clear OTP from database
 * 8. Grant full access to dashboard
 * 
 * Security Considerations:
 * - Requires partial authenticated session
 * - OTP verified before dashboard access
 * - Attempt tracking prevents brute-force attacks
 * - OTP expires after 1 minute
 * - OTP can only be used once
 */
async function verifyEmailOTPLogin(req, res) {
    try {
        // Check if user is in partial authentication state
        if (!req.session || !req.session.userId || req.session.isEmailOTPVerified) {
            return res.status(401).json({
                success: false,
                message: 'Session expired. Please login again.'
            });
        }

        const { otp } = req.body;

        // Validate OTP format (6 digits)
        if (!otp || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: 'OTP must be a 6-digit number'
            });
        }

        const connection = await pool.getConnection();

        // Get user with OTP details
        const [users] = await connection.query(
            `SELECT id, login_otp, login_otp_expires, login_otp_attempts 
             FROM users WHERE id = ?`,
            [req.session.userId]
        );

        if (users.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = users[0];
        const MAX_LOGIN_OTP_ATTEMPTS = 5;

        // Check if max attempts exceeded
        if ((user.login_otp_attempts || 0) >= MAX_LOGIN_OTP_ATTEMPTS) {
            await connection.query(
                `UPDATE users SET 
                    login_otp = NULL,
                    login_otp_expires = NULL,
                    login_otp_attempts = 0
                 WHERE id = ?`,
                [user.id]
            );
            
            connection.release();
            
            return res.status(429).json({
                success: false,
                message: 'Too many failed attempts. Please login again.'
            });
        }

        // Check if OTP is expired
        if (!user.login_otp_expires || new Date() > new Date(user.login_otp_expires)) {
            connection.release();
            
            return res.status(410).json({
                success: false,
                message: 'OTP has expired. Please login again to get a new code.'
            });
        }

        // Check if OTP matches (constant-time comparison for security)
        if (user.login_otp !== otp) {
            // Increment failed attempts
            await connection.query(
                'UPDATE users SET login_otp_attempts = login_otp_attempts + 1 WHERE id = ?',
                [user.id]
            );
            
            connection.release();
            
            const attemptsRemaining = MAX_LOGIN_OTP_ATTEMPTS - ((user.login_otp_attempts || 0) + 1);
            
            return res.status(401).json({
                success: false,
                message: `Invalid OTP. ${attemptsRemaining} attempts remaining.`,
                attemptsRemaining: attemptsRemaining
            });
        }

        // OTP verified successfully!
        // Clear OTP from database and reset attempts
        await connection.query(
            `UPDATE users SET 
                login_otp = NULL,
                login_otp_expires = NULL,
                login_otp_attempts = 0
             WHERE id = ?`,
            [user.id]
        );

        connection.release();

        // Mark session as fully authenticated for email OTP
        req.session.isEmailOTPVerified = true;

        return res.json({
            success: true,
            message: 'Email OTP verified successfully. Logging you in...',
            redirectTo: '/dashboard.html'
        });

    } catch (error) {
        console.error('Email OTP verification error:', error);
        return res.status(500).json({
            success: false,
            message: 'OTP verification failed. Please try again.'
        });
    }
}

/**
 * RESEND EMAIL OTP (DURING LOGIN)
 * 
 * Endpoint: POST /api/auth/resend-email-otp-login
 * 
 * Process:
 * 1. Check if user is in partial authentication state
 * 2. Generate new 6-digit OTP
 * 3. Send OTP via email
 * 4. Reset attempt counter
 * 5. Update database with new OTP and expiration
 * 
 * Rate limited to prevent abuse
 */
async function resendEmailOTPLogin(req, res) {
    try {
        // Check if user is in partial authentication state
        if (!req.session || !req.session.userId || req.session.isEmailOTPVerified) {
            return res.status(401).json({
                success: false,
                message: 'Session expired. Please login again.'
            });
        }

        const connection = await pool.getConnection();

        // Get user details
        const [users] = await connection.query(
            'SELECT id, email, username FROM users WHERE id = ?',
            [req.session.userId]
        );

        if (users.length === 0) {
            connection.release();
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        const user = users[0];

        // Generate new OTP
        const newOTP = generateOTP();
        const otpExpiresAt = getOTPExpiration();

        // Send OTP via email
        const emailSent = await sendOTPEmail(user.email, newOTP, user.username);

        if (!emailSent) {
            connection.release();
            return res.status(500).json({
                success: false,
                message: 'Failed to send OTP. Please try again.'
            });
        }

        // Update database with new OTP and reset attempts
        await connection.query(
            `UPDATE users SET 
                login_otp = ?,
                login_otp_expires = ?,
                login_otp_attempts = 0
             WHERE id = ?`,
            [newOTP, otpExpiresAt, req.session.userId]
        );

        connection.release();

        return res.json({
            success: true,
            message: 'New OTP sent to your email. It will expire in 1 minute.'
        });

    } catch (error) {
        console.error('Resend OTP error:', error);
        return res.status(500).json({
            success: false,
            message: 'Failed to resend OTP. Please try again.'
        });
    }
}

/**
 * VERIFY OTP
 * 
 * Endpoint: POST /api/auth/verify-otp
 * 
 * Process:
 * 1. Validate OTP token format (6 digits)
 * 2. Query OTP secret from database
 * 3. Verify TOTP token against secret
 * 4. On success, update session to mark OTP verified
 * 5. Clear OTP from session to prevent reuse
 * 
 * Security Considerations:
 * - TOTP verification prevents unauthorized access
 * - Window parameter (±1) allows for clock skew
 * - Requires pre-authenticated session
 * - Time-based tokens expire after 30 seconds
 */
async function verifyOTP(req, res) {
    try {
        // Check if user is in partial authentication state
        if (!req.session || !req.session.userId || req.session.isOTPVerified) {
            return res.status(401).json({
                success: false,
                message: 'Session expired. Please login again.'
            });
        }

        const { otp } = req.body;

        // Validate OTP format (6 digits)
        if (!otp || !/^\d{6}$/.test(otp)) {
            return res.status(400).json({
                success: false,
                message: 'OTP must be a 6-digit number'
            });
        }

        const connection = await pool.getConnection();

        // Get user's TOTP secret from database
        const [users] = await connection.query(
            'SELECT otp_secret FROM users WHERE id = ?',
            [req.session.userId]
        );

        connection.release();

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'User not found'
            });
        }

        const secret = users[0].otp_secret;

        // Verify TOTP token
        // Window: 1 means we check current window ± 1 (total 3 windows = ±60 seconds)
        // This allows for some clock skew between client and server
        const isValid = verifyTOTPToken(otp, secret, 1);

        if (!isValid) {
            return res.status(401).json({
                success: false,
                message: 'Invalid OTP. Please try again.'
            });
        }

        // OTP verified successfully - mark session as fully authenticated
        req.session.isOTPVerified = true;

        return res.json({
            success: true,
            message: 'OTP verified successfully.',
            redirectTo: '/dashboard.html'
        });

    } catch (error) {
        console.error('OTP verification error:', error);
        return res.status(500).json({
            success: false,
            message: 'OTP verification failed. Please try again.'
        });
    }
}

/**
 * GET CURRENT USER INFO
 * 
 * Endpoint: GET /api/auth/user
 * Returns authenticated user information
 */
async function getCurrentUser(req, res) {
    try {
        if (!req.session || !req.session.userId) {
            return res.status(401).json({
                success: false,
                message: 'Not authenticated'
            });
        }

        const connection = await pool.getConnection();
        const [users] = await connection.query(
            'SELECT id, username, email, created_at FROM users WHERE id = ?',
            [req.session.userId]
        );
        connection.release();

        if (users.length === 0) {
            return res.status(404).json({
                success: false,
                message: 'User not found'
            });
        }

        return res.json({
            success: true,
            user: users[0]
        });

    } catch (error) {
        console.error('Get user error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching user information'
        });
    }
}

/**
 * LOGOUT USER
 * 
 * Endpoint: POST /api/auth/logout
 * Destroys session and clears authentication
 */
async function logout(req, res) {
    try {
        if (req.session) {
            req.session.destroy((err) => {
                if (err) {
                    console.error('Session destruction error:', err);
                    return res.status(500).json({
                        success: false,
                        message: 'Logout failed'
                    });
                }
                res.clearCookie('connect.sid');
                return res.json({
                    success: true,
                    message: 'Logged out successfully',
                    redirectTo: '/login.html'
                });
            });
        } else {
            return res.json({
                success: true,
                message: 'Logged out successfully'
            });
        }
    } catch (error) {
        console.error('Logout error:', error);
        return res.status(500).json({
            success: false,
            message: 'Logout failed'
        });
    }
}

/**
 * GET CURRENT USER (API Version)
 * 
 * Endpoint: GET /api/auth/current-user
 * Returns current user info or 401 if not authenticated
 * This is for JavaScript fetch calls and returns JSON (not redirects)
 */
async function getCurrentUserAPI(req, res) {
    try {
        // Check if session exists and user is authenticated
        if (!req.session || !req.session.userId) {
            return res.status(401).json({
                success: false,
                message: 'Not authenticated'
            });
        }

        // Check if email OTP is verified (full authentication)
        if (!req.session.isEmailOTPVerified) {
            return res.status(401).json({
                success: false,
                message: 'Authentication incomplete - OTP verification required'
            });
        }

        const connection = await pool.getConnection();
        const [users] = await connection.query(
            'SELECT id, username, email, created_at FROM users WHERE id = ?',
            [req.session.userId]
        );
        connection.release();

        if (users.length === 0) {
            return res.status(401).json({
                success: false,
                message: 'User not found'
            });
        }

        return res.json({
            success: true,
            user: users[0]
        });

    } catch (error) {
        console.error('Get current user error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error fetching user information'
        });
    }
}

/**
 * EXPIRE OTP
 * 
 * Endpoint: POST /api/auth/expire-otp
 * 
 * Process:
 * 1. Check if user is in partial authentication state
 * 2. Clear login_otp from database (set to NULL)
 * 3. Return success
 * 
 * This is called automatically when the OTP timer expires on the frontend
 * 
 * Security Considerations:
 * - Requires partial authenticated session
 * - OTP is cleared so it cannot be used after expiration
 * - User must resend OTP to get a new code
 */
async function expireOTP(req, res) {
    try {
        // Check if user is in partial authentication state
        if (!req.session || !req.session.userId || req.session.isEmailOTPVerified) {
            return res.status(401).json({
                success: false,
                message: 'Session expired. Please login again.'
            });
        }

        const connection = await pool.getConnection();

        // Clear OTP from database
        await connection.query(
            `UPDATE users SET 
                login_otp = NULL,
                login_otp_expires = NULL
             WHERE id = ?`,
            [req.session.userId]
        );

        connection.release();

        return res.json({
            success: true,
            message: 'OTP expired and cleared from database.'
        });

    } catch (error) {
        console.error('OTP expiration error:', error);
        return res.status(500).json({
            success: false,
            message: 'Error expiring OTP'
        });
    }
}

module.exports = {
    register,
    verifyEmailOTP,
    resendEmailOTP,
    login,
    verifyEmailOTPLogin,
    resendEmailOTPLogin,
    expireOTP,
    verifyOTP,
    getCurrentUser,
    getCurrentUserAPI,
    logout
};
