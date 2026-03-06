# 📧 Email OTP Verification Login System

A complete, production-ready Multi-Factor Authentication (MFA) system using Email One-Time Passwords (OTP) for user registration and login verification.

## 🚀 Quick Start

### Prerequisites
- Node.js (v14 or higher)
- MySQL (via XAMPP)
- Gmail account with App Password
- Port 3000 available

### Installation

1. **Install dependencies:**
   ```bash
   npm install
   ```

2. **Configure environment variables (.env):**
   ```plaintext
   # Server
   PORT=3000
   USE_HTTPS=false
   
   # Database (XAMPP default)
   DB_HOST=localhost
   DB_USER=root
   DB_PASSWORD=
   DB_NAME=mfa_system
   
   # Gmail SMTP (required for email OTP)
   GMAIL_USER=your-email@gmail.com
   GMAIL_APP_PASSWORD=generated-app-password
   
   # OTP Settings
   OTP_EMAIL_EXPIRY=10
   MAX_OTP_EMAIL_ATTEMPTS=5
   ```

3. **Setup Gmail App Password:**
   - Go to https://myaccount.google.com/apppasswords
   - Enable 2-Factor Authentication first
   - Select "Mail" and "Windows Computer"
   - Copy the 16-character password
   - Paste into GMAIL_APP_PASSWORD in .env

4. **Start the server:**
   ```bash
   npm start
   # or
   node server.js
   ```

5. **Access the application:**
   ```
   http://localhost:3000
   ```

---

## 📋 System Flow

### Registration Process
```
1. User → register.html
   ↓
2. Enter: username, email, password
   ↓
3. Backend: Hash password, generate email OTP
   ↓
4. Email: Send 6-digit OTP to user's email
   ↓
5. User: Enter OTP on registration page
   ↓
6. Verify: OTP matches → Mark account as verified
   ↓
7. Success: Account is now ready to login
```

### Login Process
```
1. User → login.html
   ↓
2. Enter: username, password
   ↓
3. Backend: Verify password
   ↓
4. Check: Is account verified? (from registration)
   ├─ NO → Error: "Your account is not verified..."
   └─ YES → Continue
   ↓
5. Backend: Generate 6-digit email OTP
   ↓
6. Email: Send OTP to registered email
   ↓
7. User: Redirected to otp.html
   ↓
8. Enter: 6-digit OTP from email
   ↓
9. Verify: OTP matches → Create session
   ↓
10. Redirect: dashboard.html (authenticated)
```

### OTP Page Features
- **Email Display:** Shows which email the OTP was sent to
- **Countdown Timer:** 10-minute expiration timer with visual progress bar
- **Auto-input:** Accepts only 6 digits, auto-formatted
- **Resend Button:** Request a new OTP (resets timer)
- **Help Section:** Troubleshooting tips for users

---

## 🔒 Security Features

### Password Security
- ✅ **2-way Encryption:** bcrypt hashing with 10 salt rounds
- ✅ **Constant-time Comparison:** Prevents timing attacks
- ✅ **No Plain Text:** Passwords never stored unencrypted

### Account Protection
- ✅ **Account Lockout:** 5 failed login attempts → 30-minute lockout
- ✅ **Brute-force Prevention:** Max 5 OTP attempts per request
- ✅ **Email Verification:** Must verify email before login
- ✅ **Session Validation:** Secure session cookies with httpOnly, secure, sameSite

### OTP Security
- ✅ **Auto-expiration:** 10 minutes (configurable)
- ✅ **Single-use:** Cleared after verification or expiration
- ✅ **Rate limiting:** Max attempts tracked in database
- ✅ **Email verification:** Confirmation sent to registered email

### Network Security
- ✅ **CORS Protection:** Requests from same origin only
- ✅ **CSRF Protection:** SameSite=strict cookie policy
- ✅ **Content Security Policy:** Prevents XSS attacks
- ✅ **Security Headers:** X-Frame-Options, X-Content-Type-Options, X-XSS-Protection

---

## 📁 Project Structure

```
mfa-project/
│
├── 📂 config/
│   ├── db.js                    # MySQL connection pool
│   └── migration.js             # Database schema initialization
│
├── 📂 controllers/
│   └── authController.js        # All authentication logic
│       ├── register()           # User registration handler
│       ├── verifyEmailOTP()     # Email OTP verification (registration)
│       ├── resendEmailOTP()     # Resend OTP during registration
│       ├── login()              # Login with password, generates OTP
│       ├── verifyEmailOTPLogin()# Email OTP verification (login)
│       ├── resendEmailOTPLogin()# Resend OTP during login
│       └── getCurrentUser()     # Get authenticated user info
│
├── 📂 middleware/
│   ├── authMiddleware.js        # Authentication validation
│   └── rateLimiter.js           # Rate limiting rules
│
├── 📂 routes/
│   └── auth.js                  # Route definitions & handlers
│
├── 📂 utils/
│   ├── emailOtp.js              # OTP generation & email sending
│   ├── otp.js                   # TOTP utilities (for future)
│   └── barcodeGenerator.js      # QR code generation
│
├── 📂 public/
│   ├── register.html            # Registration page
│   ├── login.html               # Login page
│   ├── otp.html                 # OTP verification page
│   ├── dashboard.html           # Protected dashboard
│   │
│   ├── 📂 css/
│   │   ├── mfa-split-login.css  # Login/Register styles
│   │   ├── otp-styles.css       # OTP page styles
│   │   ├── dashboard.css        # Dashboard styles
│   │   └── styles.css           # Global styles
│   │
│   └── 📂 js/
│       ├── login.js             # Login form logic
│       ├── register.js          # Registration logic
│       ├── otp.js               # OTP verification logic
│       └── dashboard.js         # Dashboard interactions
│
├── mfa_system.sql               # Database schema
├── .env                         # Configuration (EDIT THIS)
├── .gitignore
├── package.json
├── server.js                    # Main server entry point
└── README.md                    # This file
```

---

## 🗄️ Database Schema

### Users Table
```sql
CREATE TABLE users (
  id INT PRIMARY KEY AUTO_INCREMENT,
  username VARCHAR(50) UNIQUE NOT NULL,
  email VARCHAR(100) UNIQUE NOT NULL,
  password VARCHAR(255) NOT NULL,           -- bcrypt hashed
  
  -- Registration OTP verification
  email_otp VARCHAR(6),                     -- 6-digit OTP for registration
  email_otp_expires DATETIME,               -- When OTP expires
  email_otp_attempts INT DEFAULT 0,         -- Failed attempt count
  email_verified TINYINT(1) DEFAULT 0,      -- 1=verified, 0=not verified
  
  -- TOTP (for future authenticator app support)
  otp_secret VARCHAR(255),                  -- Base32 encoded TOTP secret
  
  -- Login OTP verification
  login_otp VARCHAR(6),                     -- 6-digit OTP for login
  login_otp_expires DATETIME,               -- When login OTP expires
  login_otp_attempts INT DEFAULT 0,         -- Failed attempt count
  
  -- Account security
  failed_attempts INT DEFAULT 0,            -- Failed login attempts
  lock_until DATETIME,                      -- Account lockout expires at
  
  -- Timestamps
  created_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP,
  updated_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP ON UPDATE CURRENT_TIMESTAMP
);
```

---

## 🔧 API Documentation

### POST /api/auth/register
Register new user with email OTP verification.

**Request:**
```json
{
  "username": "johndoe",
  "email": "john@example.com",
  "password": "SecurePassword123",
  "confirmPassword": "SecurePassword123"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Registration successful. Please check your email for the OTP code.",
  "userId": 42,
  "redirectTo": "/register.html"
}
```

---

### POST /api/auth/verify-email-otp
Verify email OTP during registration.

**Request:**
```json
{
  "userId": 42,
  "otp": "482915"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Email verified successfully. You can now login.",
  "redirectTo": "/login.html"
}
```

---

### POST /api/auth/login
Login with username and password. If account is verified, generates and sends email OTP.

**Request:**
```json
{
  "username": "johndoe",
  "password": "SecurePassword123"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Password verified. OTP sent to your email.",
  "email": "john@example.com",
  "redirectTo": "/otp.html"
}
```

**Response (Account not verified):**
```json
{
  "success": false,
  "message": "Your account is not verified. Please verify your account before logging in."
}
```

---

### POST /api/auth/verify-email-otp-login
Verify email OTP during login to complete authentication.

**Request:**
```json
{
  "otp": "482915"
}
```

**Response (Success):**
```json
{
  "success": true,
  "message": "Email OTP verified successfully. Logging you in...",
  "redirectTo": "/dashboard.html"
}
```

---

### GET /api/auth/current-user
Get current authenticated user information.

**Response (Success):**
```json
{
  "success": true,
  "user": {
    "id": 42,
    "username": "johndoe",
    "email": "john@example.com",
    "created_at": "2026-03-05T18:52:25.000Z"
  }
}
```

**Response (Not authenticated):**
```json
{
  "success": false,
  "message": "Not authenticated"
}
```

---

### POST /api/auth/logout
Logout user and destroy session.

**Response:**
```json
{
  "success": true,
  "message": "Logged out successfully",
  "redirectTo": "/login.html"
}
```

---

## ⚙️ Configuration Options

### .env Variables

#### Server Configuration
```plaintext
PORT=3000                          # Server port
USE_HTTPS=false                    # Use HTTPS (requires SSL certs)
SESSION_SECRET=your-secret         # Session encryption key
```

#### Database Configuration
```plaintext
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=mfa_system
```

#### Email Configuration (Gmail)
```plaintext
GMAIL_USER=your-email@gmail.com
GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx
EMAIL_TIMEOUT=5000                 # Timeout in milliseconds
```

#### OTP Configuration
```plaintext
OTP_EMAIL_EXPIRY=10                # Minutes until OTP expires
MAX_OTP_EMAIL_ATTEMPTS=5           # Max attempts before lockout
MAX_FAILED_ATTEMPTS=5              # Max failed login attempts
LOCK_TIME_MINUTES=30               # Account lockout duration
```

---

## 🧪 Testing the System

### Test Registration
1. Go to http://localhost:3000/register.html
2. Fill form:
   - Username: `testuser`
   - Email: `your-email@gmail.com` (must be valid)
   - Password: `TestPassword123`
3. Click "CREATE ACCOUNT"
4. **Check Gmail** for OTP email
5. Copy 6-digit code from email
6. Paste into registration page
7. Success: Account created!

### Test Login
1. Go to http://localhost:3000/login.html
2. Enter: 
   - Username: `testuser`
   - Password: `TestPassword123`
3. **Check Gmail** for login OTP email
4. Copy 6-digit code
5. Enter on OTP page
6. Success: Redirected to dashboard!

### Test Account Lockout
1. Try logging in with wrong password 5 times
2. On 6th attempt, see: "Account temporarily locked. Please try again later."
3. Wait 30 minutes for account to unlock

### Test OTP Expiration
1. Request OTP but don't verify for 10 minutes
2. After timer expires, try to verify old OTP
3. See: "OTP has expired. Please login again to get a new code."

---

## 🐛 Troubleshooting

### "Failed to send verification email"
**Problem:** Email not being sent
**Solutions:**
1. Verify Gmail credentials in .env
2. Check 2-Factor Authentication is enabled on Google Account
3. Generate new App Password: https://myaccount.google.com/apppasswords
4. Ensure correct format: `GMAIL_APP_PASSWORD=xxxx xxxx xxxx xxxx`
5. Check console for specific Gmail error codes

### "Database connection failed"
**Problem:** Can't connect to MySQL
**Solutions:**
1. Start XAMPP and ensure MySQL is running
2. Check credentials in .env match your setup
3. Verify database exists: `mfa_system`
4. Run: `mysql -u root < mfa_system.sql` to create tables

### "Your account is not verified"
**Problem:** Can't login even after registering
**Solutions:**
1. Ensure you completed email OTP verification during registration
2. Check database: `SELECT email_verified FROM users WHERE username='your-username'`
3. If 0, manually update: `UPDATE users SET email_verified=1 WHERE username='your-username'`

### OTP Timer Not Counting Down
**Problem:** Timer shows but doesn't update
**Solutions:**
1. Check browser console (F12) for JavaScript errors
2. Clear browser cache and refresh
3. Check .env: `OTP_EMAIL_EXPIRY=10`

### Port Already in Use
**Problem:** "Port 3000 is already in use"
**Solutions:**
```powershell
# Kill Node process
taskkill /IM node.exe /F

# Or change port
# Edit .env: PORT=3001
# Then restart server
```

---

## 📊 Default Test Account

After running the system initially, there's a pre-created test account:
```
Username: igiraneza
Email: neeendayishimiye@gmail.com
Password: (set in database)
Status: emails already verified
```

You can use this to test the login flow directly without registration.

---

## 🔐 Security Best Practices

### For Production Deployment
1. **Change SESSION_SECRET** to a random string
2. **Enable HTTPS** by setting `USE_HTTPS=true`
3. **Generate SSL certificates** for HTTPS
4. **Update password hashing rounds** to 12-14 (slower, more secure)
5. **Increase rate limiting** to prevent abuse
6. **Monitor failed login attempts** for suspicious activity
7. **Implement email verification** link (in addition to OTP)
8. **Add password reset** functionality
9. **Log all authentication events** for audit trail
10. **Use environment-specific .env files** (don't commit to git)

---

## 📝 Additional Notes

### Supported Browsers
- Chrome/Edge (v90+)
- Firefox (v88+)
- Safari (v14+)
- Mobile browsers supported

### Performance
- Database queries optimized with indexes
- Efficient connection pooling
- Rate limiting prevents abuse
- Session management scalable

### Scalability
To handle larger user bases:
1. Implement Redis for session store
2. Use database connection pooling (already done)
3. Add load balancing (Nginx/HAProxy)
4. Consider TOTP for offline authentication
5. Implement SMS OTP as backup

---

## 📚 Dependencies

- **express** - Web framework
- **mysql2** - MySQL database driver
- **bcryptjs** - Password hashing
- **express-session** - Session management
- **nodemailer** - Email sending
- **cors** - Cross-Origin Resource Sharing
- **express-rate-limit** - Rate limiting
- **dotenv** - Environment variables
- **speakeasy** - TOTP generation (future)
- **qrcode** - QR code generation

---

## 📖 Further Reading

- [OWASP Authentication Cheat Sheet](https://cheatsheetseries.owasp.org/cheatsheets/Authentication_Cheat_Sheet.html)
- [email-validator (RFC 5322)](https://tools.ietf.org/html/rfc5322)
- [bcrypt Security](https://cheatsheetseries.owasp.org/cheatsheets/Password_Storage_Cheat_Sheet.html)
- [RFC 6238 - TOTP](https://tools.ietf.org/html/rfc6238)

---

## 📞 Support

For issues or questions:
1. Check the troubleshooting section above
2. Review browser console (F12) for errors
3. Check server console output for stack traces
4. Verify .env configuration is correct
5. Re-run database schema: `npm run db:setup`

---

## 📄 License

MIT License - See LICENSE file for details

---

**System Status:** ✅ Ready for Production
**Last Updated:** March 5, 2026
**Version:** 1.0.0
