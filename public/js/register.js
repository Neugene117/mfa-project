/**
 * Registration Page JavaScript
 * Handles user registration with email OTP verification and TOTP setup
 */

let registrationData = null;
let otpTimerInterval = null;

// Registration form submission
document.getElementById('registerForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const email = document.getElementById('email').value.trim();
    const password = document.getElementById('password').value;
    const confirmPassword = document.getElementById('confirmPassword').value;

    // Clear previous messages
    clearErrorMessages();

    // Validate input
    if (!validateInput(username, email, password, confirmPassword)) {
        return;
    }

    try {
        // Show loading state
        const submitBtn = document.querySelector('button[type="submit"]');
        const submitText = document.getElementById('submitText');
        const submitSpinner = document.getElementById('submitSpinner');
        submitBtn.disabled = true;
        submitText.style.display = 'none';
        submitSpinner.style.display = 'inline-block';

        // Send registration request to backend
        const response = await fetch('/api/auth/register', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                username: username,
                email: email,
                password: password,
                confirmPassword: confirmPassword
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // Registration successful - show OTP verification form
            registrationData = data;
            displayOTPVerification(data);
        } else {
            // Registration failed
            showMessage('registerMessage', data.message || 'Registration failed', 'error');
        }

    } catch (error) {
        console.error('Registration error:', error);
        showMessage('registerMessage', 'An error occurred during registration. Please try again.', 'error');
    } finally {
        // Reset loading state
        const submitBtn = document.querySelector('button[type="submit"]');
        const submitText = document.getElementById('submitText');
        const submitSpinner = document.getElementById('submitSpinner');
        submitBtn.disabled = false;
        submitText.style.display = 'inline';
        submitSpinner.style.display = 'none';
    }
});

// OTP form submission
document.getElementById('otpForm')?.addEventListener('submit', async (e) => {
    e.preventDefault();

    if (!registrationData || !registrationData.userId) {
        showOTPMessage('otpMessage', 'Error: User ID not found', 'error');
        return;
    }

    const otpCode = document.getElementById('otpCode').value.trim();

    // Validate OTP format
    if (!/^\d{6}$/.test(otpCode)) {
        showError('otpError', 'OTP must be a 6-digit number');
        return;
    }

    try {
        const submitBtn = document.querySelector('#otpForm button[type="submit"]');
        const submitText = document.getElementById('otpSubmitText');
        const submitSpinner = document.getElementById('otpSubmitSpinner');
        submitBtn.disabled = true;
        submitText.style.display = 'none';
        submitSpinner.style.display = 'inline-block';

        // Send OTP verification request
        const response = await fetch('/api/auth/verify-email-otp', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                userId: registrationData.userId,
                otp: otpCode
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // Email OTP verified - show TOTP QR code setup
            clearOTPTimer();
            displayTOTPSetup(registrationData);
            showOTPMessage('otpMessage', 'Email verified successfully! Setting up 2FA...', 'success');
        } else {
            // OTP verification failed
            showOTPMessage('otpMessage', data.message || 'OTP verification failed', 'error');
            document.getElementById('otpCode').value = '';
            document.getElementById('otpCode').focus();
        }

    } catch (error) {
        console.error('OTP verification error:', error);
        showOTPMessage('otpMessage', 'An error occurred during OTP verification. Please try again.', 'error');
    } finally {
        const submitBtn = document.querySelector('#otpForm button[type="submit"]');
        const submitText = document.getElementById('otpSubmitText');
        const submitSpinner = document.getElementById('otpSubmitSpinner');
        submitBtn.disabled = false;
        submitText.style.display = 'inline';
        submitSpinner.style.display = 'none';
    }
});

// Resend OTP button
document.getElementById('resendBtn')?.addEventListener('click', async () => {
    if (!registrationData || !registrationData.userId) {
        alert('Error: User ID not found');
        return;
    }

    try {
        const resendBtn = document.getElementById('resendBtn');
        resendBtn.disabled = true;
        const originalHtml = resendBtn.innerHTML;
        resendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> SENDING...';

        const response = await fetch('/api/auth/resend-email-otp', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include',
            body: JSON.stringify({
                userId: registrationData.userId
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showOTPMessage('otpMessage', 'New OTP sent to your email!', 'success');
            // Reset timer
            clearOTPTimer();
            startOTPTimer();
            // Clear input field
            document.getElementById('otpCode').value = '';
            document.getElementById('otpCode').focus();
        } else {
            showOTPMessage('otpMessage', data.message || 'Failed to resend OTP', 'error');
        }

    } catch (error) {
        console.error('Resend OTP error:', error);
        showOTPMessage('otpMessage', 'An error occurred. Please try again.', 'error');
    } finally {
        const resendBtn = document.getElementById('resendBtn');
        resendBtn.disabled = false;
        resendBtn.innerHTML = originalHtml;
    }
});

/**
 * Validate registration input
 */
function validateInput(username, email, password, confirmPassword) {
    // Username validation
    if (!username) {
        showError('usernameError', 'Username is required');
        return false;
    }
    if (username.length < 3 || username.length > 20) {
        showError('usernameError', 'Username must be 3-20 characters');
        return false;
    }
    if (!/^[a-zA-Z0-9_]+$/.test(username)) {
        showError('usernameError', 'Username can only contain letters, numbers, and underscores');
        return false;
    }

    // Email validation
    if (!email) {
        showError('emailError', 'Email is required');
        return false;
    }
    const emailRegex = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;
    if (!emailRegex.test(email)) {
        showError('emailError', 'Invalid email format');
        return false;
    }

    // Password validation
    if (!password) {
        showError('passwordError', 'Password is required');
        return false;
    }
    if (password.length < 8) {
        showError('passwordError', 'Password must be at least 8 characters');
        return false;
    }

    // Confirm password validation
    if (password !== confirmPassword) {
        showError('confirmPasswordError', 'Passwords do not match');
        return false;
    }

    return true;
}

/**
 * Display OTP verification form after successful registration
 */
function displayOTPVerification(data) {
    // Hide form and show OTP verification section
    document.getElementById('registerForm').style.display = 'none';
    document.querySelector('.form-footer').style.display = 'none';
    document.getElementById('otpVerificationSection').style.display = 'block';

    // Display credentials QR code if available
    if (data.credentialsQRCode) {
        document.getElementById('credentialsQRImage').src = data.credentialsQRCode;
        document.getElementById('credentialsQRDisplay').style.display = 'block';
    }

    // Focus on OTP input
    document.getElementById('otpCode').focus();

    // Start OTP expiration timer
    startOTPTimer();
}

/**
 * Display TOTP QR code setup after email verification
 */
function displayTOTPSetup(data) {
    // Hide OTP form and show QR code section
    document.getElementById('otpVerificationSection').style.display = 'none';
    document.getElementById('qrCodeSection').style.display = 'block';

    // Display QR code
    if (data.qrCode) {
        document.getElementById('qrCode').src = data.qrCode;
    }
    if (data.manualEntry) {
        document.getElementById('manualEntry').textContent = data.manualEntry;
        document.getElementById('qrSecretCode').textContent = data.manualEntry;
    }
}

/**
 * Start OTP expiration timer (10 minutes)
 */
function startOTPTimer() {
    let timeLeft = 1 * 60; // 1 minute in seconds

    otpTimerInterval = setInterval(() => {
        const minutes = Math.floor(timeLeft / 60);
        const seconds = timeLeft % 60;

        document.getElementById('timerMinutes').textContent = minutes.toString().padStart(2, '0');
        document.getElementById('timerSeconds').textContent = seconds.toString().padStart(2, '0');

        if (timeLeft <= 0) {
            clearOTPTimer();
            showOTPMessage('otpMessage', 'OTP expired. Please request a new one.', 'error');
            document.getElementById('resendBtn').click();
        }

        timeLeft--;
    }, 1000);
}

/**
 * Clear OTP timer
 */
function clearOTPTimer() {
    if (otpTimerInterval) {
        clearInterval(otpTimerInterval);
        otpTimerInterval = null;
    }
}

/**
 * Copy manual entry to clipboard
 */
function copyToClipboard() {
    const manualEntry = document.getElementById('manualEntry').textContent;
    navigator.clipboard.writeText(manualEntry).then(() => {
        // Show success feedback
        const btn = document.getElementById('copyBtn');
        if (btn) {
            const originalIcon = btn.innerHTML;
            btn.innerHTML = '<i class="fas fa-check"></i>';
            btn.style.backgroundColor = '#28a745';
            setTimeout(() => {
                btn.innerHTML = originalIcon;
                btn.style.backgroundColor = '';
            }, 2000);
        }
    }).catch(err => {
        console.error('Failed to copy:', err);
        alert('Failed to copy to clipboard');
    });
}

/**
 * Toggle password visibility
 */
function togglePasswordVisibility(fieldId) {
    const input = document.getElementById(fieldId);
    const btnId = fieldId === 'password' ? 'togglePasswordBtn1' : 'togglePasswordBtn2';
    const btn = document.getElementById(btnId);
    const icon = btn?.querySelector('i');

    if (input.type === 'password') {
        input.type = 'text';
        if (icon) {
            icon.classList.remove('fa-eye');
            icon.classList.add('fa-eye-slash');
        }
    } else {
        input.type = 'password';
        if (icon) {
            icon.classList.remove('fa-eye-slash');
            icon.classList.add('fa-eye');
        }
    }
}

// Password toggle button click handlers
document.getElementById('togglePasswordBtn1')?.addEventListener('click', (e) => {
    e.preventDefault();
    togglePasswordVisibility('password');
});

document.getElementById('togglePasswordBtn2')?.addEventListener('click', (e) => {
    e.preventDefault();
    togglePasswordVisibility('confirmPassword');
});

/**
 * Check password strength
 */
document.getElementById('password')?.addEventListener('input', (e) => {
    const password = e.target.value;
    const strengthSpan = document.getElementById('passwordStrength');

    // Remove all strength classes
    strengthSpan.classList.remove('fair', 'good', 'strong');

    if (!password) {
        strengthSpan.textContent = 'Weak';
        return;
    }

    if (password.length < 8) {
        strengthSpan.textContent = 'Weak';
    } else if (password.length < 12) {
        strengthSpan.textContent = 'Fair';
        strengthSpan.classList.add('fair');
    } else if (/[A-Z]/.test(password) && /[0-9]/.test(password) && /[!@#$%^&*]/.test(password)) {
        strengthSpan.textContent = 'Strong';
        strengthSpan.classList.add('strong');
    } else {
        strengthSpan.textContent = 'Good';
        strengthSpan.classList.add('good');
    }

    clearErrorMessages();
});

/**
 * Auto-format OTP input to numbers only
 */
document.getElementById('otpCode')?.addEventListener('input', (e) => {
    e.target.value = e.target.value.replace(/\D/g, '').substring(0, 6);
});

/**
 * Clear all error messages
 */
function clearErrorMessages() {
    document.querySelectorAll('.error-message').forEach(el => {
        el.classList.remove('show');
        el.textContent = '';
    });
}

/**
 * Show error message
 */
function showError(elementId, message) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.classList.add('show');
    }
}

/**
 * Show form message (success or error)
 */
function showMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.className = `form-message ${type}`;
    }
}

/**
 * Show OTP form message
 */
function showOTPMessage(elementId, message, type) {
    const element = document.getElementById(elementId);
    if (element) {
        element.textContent = message;
        element.className = `form-message ${type}`;
    }
}

/**
 * Real-time field validation
 */
document.getElementById('username')?.addEventListener('input', clearErrorMessages);
document.getElementById('email')?.addEventListener('input', clearErrorMessages);
document.getElementById('confirmPassword')?.addEventListener('input', clearErrorMessages);

/**
 * Cleanup on page unload
 */
window.addEventListener('unload', () => {
    clearOTPTimer();
});
