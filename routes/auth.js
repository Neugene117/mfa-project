/**
 * Authentication Routes
 * Defines all authentication endpoints with appropriate middleware
 * 
 * Routes:
 * - POST /register - User registration with email OTP
 * - POST /verify-email-otp - Verify email OTP during registration
 * - POST /resend-email-otp - Resend OTP if user didn't receive it
 * - POST /login - Username/password authentication
 * - POST /verify-otp - TOTP token verification
 * - GET /user - Get current authenticated user info
 * - POST /logout - Destroy session and logout
 */

const express = require('express');
const router = express.Router();
const authController = require('../controllers/authController');
const { loginLimiter, otpLimiter, registrationLimiter } = require('../middleware/rateLimiter');
const { isPartiallyAuthenticated, isAuthenticated } = require('../middleware/authMiddleware');

/**
 * POST /api/auth/register
 * Register a new user with email OTP verification
 * Rate limited to prevent spam account creation
 */
router.post('/register', registrationLimiter, authController.register);

/**
 * POST /api/auth/verify-email-otp
 * Verify email OTP sent during registration
 * Rate limited to prevent brute-force OTP guessing
 */
router.post('/verify-email-otp', otpLimiter, authController.verifyEmailOTP);

/**
 * POST /api/auth/resend-email-otp
 * Resend email OTP if user didn't receive it
 * Rate limited to prevent abuse
 */
router.post('/resend-email-otp', registrationLimiter, authController.resendEmailOTP);

/**
 * POST /api/auth/login
 * Authenticate user with username and password
 * Rate limited to prevent brute-force attacks
 * Creates partial session (OTP verification pending)
 */
router.post('/login', loginLimiter, authController.login);

/**
 * POST /api/auth/verify-otp
 * Verify TOTP token to complete authentication
 * Rate limited to prevent brute-force OTP guessing
 * Requires partially authenticated session
 */
router.post('/verify-otp', otpLimiter, isPartiallyAuthenticated, authController.verifyOTP);

/**
 * POST /api/auth/verify-email-otp-login
 * Verify email OTP sent during login (6-digit code)
 * Rate limited to prevent brute-force OTP guessing
 * Requires partially authenticated session (password verified, OTP pending)
 */
router.post('/verify-email-otp-login', otpLimiter, isPartiallyAuthenticated, authController.verifyEmailOTPLogin);

/**
 * POST /api/auth/resend-email-otp-login
 * Resend email OTP if user didn't receive it during login
 * Rate limited to prevent abuse
 * Requires partially authenticated session
 */
router.post('/resend-email-otp-login', registrationLimiter, isPartiallyAuthenticated, authController.resendEmailOTPLogin);

/**
 * POST /api/auth/expire-otp
 * Automatically expire OTP when timer reaches zero
 * Clears login_otp from database
 * Requires partially authenticated session
 */
router.post('/expire-otp', isPartiallyAuthenticated, authController.expireOTP);

/**
 * GET /api/auth/user
 * Get current authenticated user information
 * Requires fully authenticated session
 */
router.get('/user', isAuthenticated, authController.getCurrentUser);

/**
 * GET /api/auth/current-user
 * Get current authenticated user information (API version)
 * Returns JSON instead of redirecting
 * Used by JavaScript frontend code
 */
router.get('/current-user', authController.getCurrentUserAPI);

/**
 * POST /api/auth/logout
 * Logout user and destroy session
 */
router.post('/logout', authController.logout);

module.exports = router;
