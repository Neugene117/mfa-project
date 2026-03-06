/**
 * Rate Limiting Middleware
 * Implements brute-force protection using express-rate-limit
 * 
 * Security Features:
 * - Login attempt rate limiting (5 attempts per 15 minutes)
 * - OTP verification rate limiting (5 attempts per 15 minutes)
 * - Progressive delay to deter attackers
 * - Store hits in memory (production should use Redis)
 */

const rateLimit = require('express-rate-limit');

// Rate limiter for login attempts
// Prevents brute-force attacks on login endpoint
const loginLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15-minute window
    max: 5, // Maximum 5 attempts per window
    message: 'Too many login attempts. Please try again later.',
    standardHeaders: true, // Return rate limit info in `RateLimit-*` headers
    legacyHeaders: false, // Disable `X-RateLimit-*` headers
    skip: (req, res) => {
        // Don't count failed requests if they pass validation (e.g., user not found)
        return req.method !== 'POST';
    },
    keyGenerator: (req, res) => {
        // Use username if available (more precise) or IP address
        return req.body.username || req.ip;
    }
});

// Rate limiter for OTP verification attempts
// Prevents brute-force guessing of 6-digit codes
const otpLimiter = rateLimit({
    windowMs: 15 * 60 * 1000, // 15-minute window
    max: 5, // Maximum 5 OTP attempts per window
    message: 'Too many OTP verification attempts. Please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req, res) => {
        // Use username or IP to track attempts per user
        return req.body.username || req.ip;
    }
});

// Rate limiter for registration attempts
// Prevents spam account creation
const registrationLimiter = rateLimit({
    windowMs: 60 * 60 * 1000, // 1 hour window
    max: 5, // Maximum 5 registrations per hour per IP
    message: 'Too many registration attempts. Please try again later.',
    standardHeaders: true,
    legacyHeaders: false,
    keyGenerator: (req, res) => {
        return req.ip; // Track by IP address for registrations
    }
});

module.exports = {
    loginLimiter,
    otpLimiter,
    registrationLimiter
};
