# 🔐 MFA System - Multi-Factor Authentication with TOTP

## Enterprise-Grade Authentication System

A production-ready, secure authentication system implementing time-based one-time password (TOTP) verification with comprehensive security features.

---

## 🎯 Project Overview

This system provides:
- **Password Authentication** - Bcrypt hashing with 10 salt rounds
- **TOTP-Based 2FA** - Time-Based One-Time Password using RFC 6238 standard
- **QR Code Provisioning** - Seamless setup with Google Authenticator, Microsoft Authenticator, Authy
- **Brute-Force Protection** - Account lockout after 5 failed attempts
- **Rate Limiting** - Per-endpoint request throttling
- **Secure Sessions** - httpOnly, secure, sameSite cookies
- **MITM Protection** - HTTPS support with self-signed certificates
- **Replay Attack Prevention** - Time window validation for TOTP tokens

---

## 🛠️ Technology Stack

### Backend
- **Node.js** - JavaScript runtime
- **Express.js** - Web framework
- **MySQL** - Database
- **bcrypt** - Password hashing
- **speakeasy** - TOTP generation and verification
- **qrcode** - QR code generation
- **express-session** - Session management
- **express-rate-limit** - Rate limiting
- **CORS** - Cross-origin request handling

### Frontend
- **HTML5** - Semantic markup
- **CSS3** - Modern styling with responsive design
- **JavaScript (Vanilla)** - Client-side logic and validation

### Database
- **MySQL 8.0+** (via XAMPP)

---

## 📋 Prerequisites

1. **Node.js** v14+ (Check: `node --version`)
2. **XAMPP** with MySQL running
3. **NPM** (comes with Node.js)

### XAMPP Setup
1. Download XAMPP from https://www.apachefriends.org/
2. Install and start XAMPP
3. Ensure MySQL is running (click "Start" next to MySQL in XAMPP Control Panel)

---

## 🚀 Quick Start Guide

### Step 1: Install Dependencies

The dependencies have already been installed. Verify with:

```bash
cd C:\xampp\htdocs\cat\mfa-project
npm list
```

Should show:
- ✅ express
- ✅ mysql2
- ✅ bcrypt
- ✅ speakeasy
- ✅ qrcode
- ✅ express-session
- ✅ express-rate-limit
- ✅ cors
- ✅ dotenv

### Step 2: Setup Database

1. **Open MySQL Command Line** or PHPMyAdmin
   
   **Option A - Command Line:**
   ```bash
   # Open mysql command line
   mysql -u root
   ```
   
   **Option B - PHPMyAdmin:**
   - Go to http://localhost/phpmyadmin
   - Click "SQL" tab

2. **Execute Database Setup Script**
   
   Copy and paste the entire contents of `DATABASE_SETUP.sql` and execute it.
   
   This creates:
   - Database: `mfa_system`
   - Table: `users` with all required columns
   
   **Verify:**
   ```sql
   USE mfa_system;
   SHOW TABLES;
   DESCRIBE users;
   ```

### Step 3: Configure Environment

Edit `.env` file with your settings:

```env
# Already configured for local development
PORT=3000
USE_HTTPS=false
DB_HOST=localhost
DB_USER=root
DB_PASSWORD=
DB_NAME=mfa_system
SESSION_SECRET=your-super-secret-session-key-change-this-in-production
```

**For Production:**
- Change `SESSION_SECRET` to a random string
- Set `DB_PASSWORD` to a strong password
- Change `DB_USER` to a dedicated database user
- Set `USE_HTTPS=true` with valid certificates
- Set `NODE_ENV=production`

### Step 4: Start the Server

```bash
npm start
```

Expected output:
```
✅ Database connection verified
🚀 HTTP Server running on http://localhost:3000
📋 Access the application: http://localhost:3000
```

### Step 5: Access the Application

Open your browser and navigate to:
- **Development**: http://localhost:3000
- **Login Page**: http://localhost:3000/login.html

---

## 📖 How to Use

### 1. Registration

1. Go to http://localhost:3000/register.html
2. Enter:
   - **Username** - Unique, alphanumeric, 3-20 characters
   - **Email** - Valid email address
   - **Password** - Minimum 8 characters
   - **Confirm Password** - Must match password
3. Click "Create Account"
4. **Setup Authenticator App**:
   - Scan the QR code with Google Authenticator, Microsoft Authenticator, or Authy
   - OR manually enter the displayed code
   - **Save the code securely** - needed for account recovery
5. Click "Setup Complete - Go to Login"

### 2. Login

1. Go to http://localhost:3000/login.html
2. Enter username and password
3. Click "Login"
4. On success, redirected to OTP verification page

### 3. OTP Verification

1. Open your authenticator app
2. Find the 6-digit code for "MFA System"
3. Enter the code in the OTP field
4. Click "Verify OTP"
5. On success, redirected to dashboard

### 4. Dashboard

- View your authenticated user profile
- See security overview and features
- Learn about the technology stack
- **Logout** button to end session

---

## 🔐 Security Features Explained

### 1. Password Hashing (bcrypt)

```
User enters password → bcrypt hashing (10 rounds) → Stored in database
                        ↓
Stored hash never matches plain-text passwords
Every hash is unique due to salt
```

**Why bcrypt?**
- Uses salt rounds (10) to slow down attackers
- Resistant to GPU attacks
- Industry standard for password hashing
- ~100ms per hash operation

### 2. TOTP (Time-Based One-Time Password)

```
Configuration:
- Time window: 30 seconds
- Algorithm: HMAC-SHA1
- Code length: 6 digits
- Tolerance: ±1 window (±60 seconds)

Generation:
1. Secret key stored on device (Google Authenticator)
2. Current Unix timestamp
3. Counter = floor(timestamp / 30)
4. HMAC-SHA1(secret, counter) → 6-digit code
5. Code changes every 30 seconds
```

**Security Benefits:**
- Time-based prevents token reuse
- Even if one code is captured, it expires in 30 seconds
- No network needed to generate codes
- Industry standard (RFC 6238)

### 3. Session Management

```
Secure Cookies:
- httpOnly: JavaScript cannot access (prevents XSS)
- secure: HTTPS only (set via USE_HTTPS)
- sameSite: strict (prevents CSRF attacks)
- maxAge: 1 hour expiration

Two-Stage Authentication:
1. Password verified → Partial session (OTP pending)
2. OTP verified → Full session (Authenticated)
```

### 4. Brute-Force Protection

```
Failed Login Tracking:
1. First attempt fails → failed_attempts = 1
2. 5th attempt fails → Account locked for 30 minutes
3. 30 minutes passed → Lock cleared, counter reset

Rate Limiting (per endpoint):
- Login: 5 attempts per 15 minutes
- OTP: 5 attempts per 15 minutes
- Registration: 5 attempts per hour

Combined effect: Exponential difficulty for attackers
```

### 5. MITM Protection

```
Security Headers (Express):
- Content-Security-Policy: Blocks inline scripts
- X-Frame-Options: Prevents clickjacking
- X-Content-Type-Options: Prevents MIME sniffing
- X-XSS-Protection: Additional XSS protection
- Strict-Transport-Security(HTTPS): Forces HTTPS

HTTPS (Self-Signed for Testing):
- $ openssl req -nodes -new -x509 -keyout ssl/private-key.pem -out ssl/certificate.pem -days 365
```

### 6. Replay Attack Prevention

```
Time Window Validation:
- Current time: 15:30:00
- Valid window: 15:29:30 - 15:30:00 (only current 30-sec period)
- Token from 15:29:00: REJECTED (already expired)
- Token from 15:30:30: REJECTED (not yet valid)

Result: Each token only valid for ~30 seconds
```

---

## 📁 Project Structure

```
mfa-project/
├── server.js                 # Main Express server
├── package.json              # Dependencies
├── .env                       # Environment configuration
├── DATABASE_SETUP.sql        # Database creation script
│
├── config/
│   └── db.js                 # MySQL connection pool
│
├── routes/
│   └── auth.js               # Authentication endpoints
│
├── controllers/
│   └── authController.js     # Authentication logic
│
├── middleware/
│   ├── authMiddleware.js    # Session validation
│   └── rateLimiter.js       # Rate limiting
│
├── utils/
│   └── otp.js               # TOTP generation and verification
│
├── public/
│   ├── login.html           # Login page
│   ├── register.html        # Registration page
│   ├── otp.html             # OTP verification page
│   ├── dashboard.html       # Authenticated dashboard
│   ├── css/
│   │   └── styles.css       # Complete styling
│   └── js/
│       ├── login.js         # Login logic
│       ├── register.js      # Registration logic
│       ├── otp.js           # OTP logic
│       └── dashboard.js     # Dashboard logic
│
└── ssl/ (optional, for HTTPS)
    ├── private-key.pem
    └── certificate.pem
```

---

## 🔌 API Endpoints

### Authentication Endpoints

#### POST /api/auth/register
Register new user with TOTP setup
```json
Request:
{
  "username": "testuser",
  "email": "test@example.com",
  "password": "TestPass123",
  "confirmPassword": "TestPass123"
}

Response (Success):
{
  "success": true,
  "message": "Registration successful...",
  "userId": 1,
  "qrCode": "data:image/png;base64,...",
  "manualEntry": "JBSWY3DPEBLW64TMMQ======"
}
```

#### POST /api/auth/login
Authenticate with username and password
```json
Request:
{
  "username": "testuser",
  "password": "TestPass123"
}

Response (Success):
{
  "success": true,
  "message": "Password verified. Please enter OTP.",
  "redirectTo": "/otp.html"
}
```

#### POST /api/auth/verify-otp
Verify TOTP token
```json
Request:
{
  "otp": "123456"
}

Response (Success):
{
  "success": true,
  "message": "OTP verified successfully.",
  "redirectTo": "/dashboard.html"
}
```

#### GET /api/auth/user
Get authenticated user info
```json
Response (Success):
{
  "success": true,
  "user": {
    "id": 1,
    "username": "testuser",
    "email": "test@example.com",
    "created_at": "2024-01-15T10:30:00.000Z"
  }
}
```

#### POST /api/auth/logout
Logout and destroy session
```json
Response (Success):
{
  "success": true,
  "message": "Logged out successfully",
  "redirectTo": "/login.html"
}
```

---

## 🧪 Testing

### Test Account (after registration)
- Username: `testuser`
- Password: `TestPass123`
- Email: `test@example.com`

### Test Flows

1. **Valid Login Flow**
   - Username: testuser
   - Password: TestPass123
   - OTP: Valid code from authenticator
   - Result: Access to dashboard ✅

2. **Invalid Password**
   - Username: testuser
   - Password: WrongPassword
   - Result: Error message, counter increments ❌

3. **Account Lockout**
   - 5 failed login attempts
   - Account locked for 30 minutes
   - 6th attempt: "Account temporarily locked" ❌

4. **Expired OTP**
   - Enter OTP that expired (>30 seconds old)
   - Result: "Invalid OTP. Please try again." ❌

5. **Rate Limiting**
   - Try 6 requests in 15 minutes to /api/auth/login
   - Result: "Too many login attempts" ❌

---

## 🐛 Troubleshooting

### Database Connection Error
```
Error: connect ECONNREFUSED 127.0.0.1:3306
```
**Solution:**
1. Ensure MySQL is running (XAMPP Control Panel)
2. Check DB_HOST in .env (should be `localhost`)
3. Verify DB_USER and DB_PASSWORD

### "Cannot find module" Error
```
Error: Cannot find module 'express'
```
**Solution:**
```bash
npm install
```

### Port Already in Use
```
Error: listen EADDRINUSE :::3000
```
**Solution:**
1. Change PORT in .env
2. Or kill process: `npx kill-port 3000`

### QR Code Not Displaying
**Solution:**
1. Ensure QRCode package installed: `npm list qrcode`
2. Check browser console for errors (F12)
3. Try refreshing page

### OTP Always Invalid
**Solution:**
1. Verify device time is correct (sync with NTP)
2. Check authenticator app code
3. Ensure you entered 6 digits without spaces
4. Try a new code (they refresh every 30 seconds)

---

## 🚀 Production Deployment

### Pre-Deployment Checklist

- [ ] Change `SESSION_SECRET` in .env to random string
- [ ] Set `NODE_ENV=production`
- [ ] Configure `DB_PASSWORD` and dedicated DB user
- [ ] Generate valid SSL certificates (not self-signed)
- [ ] Set `USE_HTTPS=true`
- [ ] Enable rate limiting: Update `RATE_LIMIT_*` values
- [ ] Setup database backups
- [ ] Enable audit logging (uncomment in DATABASE_SETUP.sql)
- [ ] Configure email notifications for failed attempts
- [ ] Setup monitoring and alerting

### Deployment Steps

1. **Setup Server**
   ```bash
   # Install Node.js LTS
   # Install MySQL Server
   # Configure firewall
   ```

2. **Clone/Upload Code**
   ```bash
   git clone <repository>
   npm install --production
   ```

3. **Setup Database**
   ```bash
   mysql -u root -p < DATABASE_SETUP.sql
   ```

4. **Configure SSL Certificates**
   ```bash
   # Use valid certificates from Let's Encrypt or similar
   mkdir ssl
   # Copy your certificate files
   ```

5. **Configure Environment**
   ```bash
   # Edit .env with production values
   ```

6. **Start with Process Manager**
   ```bash
   # Using PM2 (recommended)
   npm install -g pm2
   pm2 start server.js --name "mfa-system"
   pm2 save
   pm2 startup
   ```

7. **Setup Proxy (nginx/Apache)**
   ```nginx
   server {
       listen 443 ssl;
       server_name yourdomain.com;
       
       ssl_certificate /path/to/certificate.pem;
       ssl_certificate_key /path/to/private-key.pem;
       
       location / {
           proxy_pass http://localhost:3000;
           proxy_set_header X-Real-IP $remote_addr;
           proxy_set_header X-Forwarded-For $proxy_add_x_forwarded_for;
           proxy_set_header Host $host;
       }
   }
   ```

---

## 📊 Database Schema

### users Table

| Column | Type | Constraints | Purpose |
|--------|------|-------------|---------|
| id | INT | PRIMARY KEY, AUTO_INCREMENT | User identifier |
| username | VARCHAR(50) | UNIQUE | Login username |
| email | VARCHAR(100) | UNIQUE | Contact email |
| password | VARCHAR(255) | NOT NULL | Bcrypt hashed password |
| otp_secret | VARCHAR(255) | NOT NULL | Base32 encoded TOTP secret |
| is_verified | BOOLEAN | DEFAULT FALSE | 2FA setup status |
| failed_attempts | INT | DEFAULT 0 | Failed login counter |
| lock_until | DATETIME | NULL | Account lockout timestamp |
| created_at | TIMESTAMP | DEFAULT CURRENT | Account creation time |
| updated_at | TIMESTAMP | AUTO UPDATE | Last update time |

---

## 📝 Security Audit Checklist

✅ **Authentication**
- [x] Password hashing with bcrypt (10 rounds)
- [x] TOTP-based 2FA (RFC 6238)
- [x] Secure password comparison (timing attack resistant)
- [x] Account lockout after failed attempts

✅ **Session Management**
- [x] httpOnly cookies (XSS resistant)
- [x] sameSite cookies (CSRF resistant)
- [x] Secure flag for HTTPS
- [x] Session expiration (1 hour)

✅ **Network Security**
- [x] HTTPS support
- [x] CORS validation
- [x] Security headers (CSP, X-Frame-Options, etc.)
- [x] Rate limiting per endpoint

✅ **Data Protection**
- [x] Environment variables for sensitive config
- [x] Connection pooling for database
- [x] Query parameterization (SQL injection safe)
- [x] Input validation and sanitization

✅ **Attack Prevention**
- [x] TOTP replay attack prevention (time window)
- [x] MITM protection (HTTPS + headers)
- [x] Brute-force protection (account lockout + rate limit)
- [x] XSS protection (CSP + httpOnly cookies)
- [x] CSRF protection (sameSite + session)

---

## 📚 RFC & Standards

- **RFC 6238** - TOTP Algorithm
- **RFC 2104** - HMAC Algorithm
- **OWASP** - Web Security Guidelines
- **CWE-352** - Cross-Site Request Forgery (CSRF)
- **CWE-79** - Cross-Site Scripting (XSS)
- **CWE-89** - SQL Injection

---

## 📧 Support & Contributing

For issues, questions, or contributions:
1. Check the troubleshooting section
2. Review server logs (check console output)
3. Debug with browser DevTools (F12)

---

## ⚖️ License

MIT License - Free for personal and commercial use

---

## 🔒 Important Security Notes

1. **Never commit sensitive files to version control:**
   - .env file
   - SSL private keys
   - Database backups with user data

2. **Always keep dependencies updated:**
   ```bash
   npm outdated
   npm update
   ```

3. **Regular security audits:**
   - Run `npm audit`
   - Check for known vulnerabilities in dependencies

4. **Change default credentials:**
   - Database password
   - Session secret
   - Admin credentials (if applicable)

5. **Monitor for suspicious activity:**
   - Failed login attempts
   - Brute-force attacks
   - Account lockouts

---

**Last Updated:** March 4, 2026  
**Version:** 1.0.0  
**Status:** Production Ready ✅
