/**
 * Authentication Middleware
 * Protects routes and validates user sessions
 * 
 * Security Features:
 * - Session validation
 * - User authentication check
 * - Redirect unauthenticated users
 * - Support for partial authentication (password verified, OTP pending)
 */

/**
 * Middleware to check if user is authenticated
 * User must be in session (logged in with password AND email OTP verified)
 * 
 * @param {object} req - Express request object
 * @param {object} res - Express response object
 * @param {function} next - Express next function
 */
function isAuthenticated(req, res, next) {
    if (req.session && req.session.userId && req.session.isEmailOTPVerified) {
        return next();
    }
    
    // Store the requested URL for redirect after login
    req.session.redirectTo = req.originalUrl;
    return res.redirect('/login.html');
}

/**
 * Middleware to check if user has completed password authentication
 * But not yet email OTP verification
 * 
 * @param {object} req - Express request object
 * @param {object} res - Express response object
 * @param {function} next - Express next function
 */
function isPartiallyAuthenticated(req, res, next) {
    if (req.session && req.session.userId && req.session.isEmailOTPVerified === false) {
        return next();
    }
    
    // If already fully authenticated, redirect to dashboard
    if (req.session && req.session.isEmailOTPVerified) {
        return res.redirect('/dashboard.html');
    }
    
    // Otherwise redirect to login
    return res.redirect('/login.html');
}

/**
 * Middleware to clear session (logout)
 * 
 * @param {object} req - Express request object
 * @param {object} res - Express response object
 * @param {function} next - Express next function
 */
function clearSession(req, res, next) {
    if (req.session) {
        req.session.destroy((err) => {
            if (err) {
                console.error('Session destruction error:', err);
                return res.status(500).json({ success: false, message: 'Logout failed' });
            }
            res.clearCookie('connect.sid'); // Clear session cookie
            next();
        });
    } else {
        next();
    }
}

module.exports = {
    isAuthenticated,
    isPartiallyAuthenticated,
    clearSession
};
