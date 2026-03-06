/**
 * OTP Verification Page JavaScript
 * Handles email-based OTP verification
 */

let timeRemaining = 60; // 1 minute
let timerInterval = null;
let maxTime = 60;

// Start timer on page load
window.addEventListener('load', () => {
    displayUserEmail();
    startTimer();
});

/**
 * Display user email on the page
 */
function displayUserEmail() {
    try {
        // Get user email from session/localStorage or from a data attribute
        const userEmail = sessionStorage.getItem('userEmail') || localStorage.getItem('userEmail') || 'your@email.com';
        const emailDisplay = document.getElementById('userEmail');
        if (emailDisplay) {
            emailDisplay.textContent = userEmail;
        }
    } catch (error) {
        console.error('Error displaying user email:', error);
    }
}

// Auto-format OTP input (6 digits only)
document.getElementById('otp').addEventListener('input', (e) => {
    // Remove non-digit characters
    e.target.value = e.target.value.replace(/\D/g, '');

    // Format as 6 digits
    if (e.target.value.length > 6) {
        e.target.value = e.target.value.slice(0, 6);
    }

    clearErrorMessages();
});

// Handle form submission
document.getElementById('otpForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const otp = document.getElementById('otp').value.trim();

    // Clear previous messages
    clearErrorMessages();

    // Validate OTP format
    if (!otp || !/^\d{6}$/.test(otp)) {
        showError('otpError', 'OTP must be a 6-digit number');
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

        // Send OTP verification request
        const response = await fetch('/api/auth/verify-email-otp-login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include', // Include cookies for session management
            body: JSON.stringify({
                otp: otp
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // OTP verified successfully
            showMessage('message', data.message || 'Email verified successfully!', 'success');
            setTimeout(() => {
                window.location.href = data.redirectTo || '/dashboard.html';
            }, 500);
        } else {
            // OTP verification failed
            showMessage('message', data.message || 'Invalid OTP. Please try again.', 'error');
            // Clear the input for retry
            document.getElementById('otp').value = '';
            document.getElementById('otp').focus();
        }

    } catch (error) {
        console.error('OTP verification error:', error);
        showMessage('message', 'An error occurred during OTP verification. Please try again.', 'error');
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

/**
 * Resend OTP button
 */
document.getElementById('resendBtn')?.addEventListener('click', async (e) => {
    e.preventDefault();

    try {
        const resendBtn = document.getElementById('resendBtn');
        resendBtn.disabled = true;
        const originalHtml = resendBtn.innerHTML;
        resendBtn.innerHTML = '<i class="fas fa-spinner fa-spin"></i> SENDING...';

        // Send resend OTP request
        const response = await fetch('/api/auth/resend-email-otp-login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include'
        });

        const data = await response.json();

        if (response.ok && data.success) {
            showMessage('message', 'New code sent to your email!', 'success');
            // Reset timer
            clearOTPTimer();
            timeRemaining = maxTime;
            startTimer();
            // Clear input field
            document.getElementById('otp').value = '';
            document.getElementById('otp').focus();
        } else {
            showMessage('message', data.message || 'Failed to resend OTP', 'error');
        }

    } catch (error) {
        console.error('Resend OTP error:', error);
        showMessage('message', 'An error occurred. Please try again.', 'error');
    } finally {
        const resendBtn = document.getElementById('resendBtn');
        resendBtn.disabled = false;
        resendBtn.innerHTML = originalHtml;
    }
});

/**
 * Start OTP timer (10 minutes)
 * Email OTP tokens are valid for 10 minutes
 */
function startTimer() {
    // Clear existing timer if any
    if (timerInterval) {
        clearInterval(timerInterval);
    }

    timerInterval = setInterval(() => {
        timeRemaining--;
        updateTimerDisplay();

        if (timeRemaining <= 0) {
            clearOTPTimer();
            // Automatically expire OTP in database
            expireOTPInDatabase();
            showMessage('message', 'OTP expired. Please request a new code.', 'error');
        }
    }, 1000);
}

/**
 * Automatically expire OTP in database when timer reaches 0
 * This clears the login_otp and sets it to NULL
 */
async function expireOTPInDatabase() {
    try {
        const response = await fetch('/api/auth/expire-otp', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include'
        });

        const data = await response.json();
        
        if (response.ok && data.success) {
            console.log('✓ OTP expired in database');
            // Disable the verify button since OTP is no longer valid
            const submitBtn = document.querySelector('button[type="submit"]');
            if (submitBtn) {
                submitBtn.disabled = true;
            }
        }
    } catch (error) {
        console.error('Error expiring OTP:', error);
        // Continue even if DB update fails - user can still resend
    }
}

/**
 * Update timer display (MM:SS format)
 */
function updateTimerDisplay() {
    const minutes = Math.floor(timeRemaining / 60);
    const seconds = timeRemaining % 60;

    const minutesSpan = document.getElementById('timeRemaining');
    const secondsSpan = document.getElementById('timerSeconds');

    if (minutesSpan) {
        minutesSpan.textContent = minutes.toString().padStart(2, '0');
    }

    if (secondsSpan) {
        secondsSpan.textContent = seconds.toString().padStart(2, '0');
    }

    // Update timer bar
    const timerFill = document.getElementById('timerFill');
    if (timerFill) {
        const percentage = (timeRemaining / maxTime) * 100;
        timerFill.style.width = percentage + '%';
    }
}

/**
 * Clear OTP timer
 */
function clearOTPTimer() {
    if (timerInterval) {
        clearInterval(timerInterval);
        timerInterval = null;
    }
}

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
 * Logout user
 */
async function logout(event) {
    if (event) {
        event.preventDefault();
    }

    try {
        const response = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'include'
        });

        const data = await response.json();

        if (data.success) {
            window.location.href = data.redirectTo || '/login.html';
        }
    } catch (error) {
        console.error('Logout error:', error);
        window.location.href = '/login.html';
    }
}

// Cleanup timer on page unload
window.addEventListener('beforeunload', () => {
    clearOTPTimer();
});
