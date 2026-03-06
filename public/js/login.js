/**
 * Login Page JavaScript
 * Handles user login with username and password
 */

document.getElementById('loginForm').addEventListener('submit', async (e) => {
    e.preventDefault();

    const username = document.getElementById('username').value.trim();
    const password = document.getElementById('password').value;

    // Clear previous messages
    clearErrorMessages();

    // Validate input
    if (!username || !password) {
        showError('usernameError', 'Username and password are required');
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

        // Send login request to backend
        const response = await fetch('/api/auth/login', {
            method: 'POST',
            headers: {
                'Content-Type': 'application/json'
            },
            credentials: 'include', // Include cookies for session management
            body: JSON.stringify({
                username: username,
                password: password
            })
        });

        const data = await response.json();

        if (response.ok && data.success) {
            // Success - store email and redirect to OTP page
            showMessage('message', data.message, 'success');
            
            // Store user email for OTP page
            if (data.email) {
                sessionStorage.setItem('userEmail', data.email);
                localStorage.setItem('userEmail', data.email);
            }
            
            setTimeout(() => {
                window.location.href = data.redirectTo || '/otp.html';
            }, 500);
        } else {
            // Failed login
            showMessage('message', data.message || 'Login failed', 'error');
        }

    } catch (error) {
        console.error('Login error:', error);
        showMessage('message', 'An error occurred during login. Please try again.', 'error');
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
 * Toggle password visibility
 */
function togglePasswordVisibility() {
    const passwordInput = document.getElementById('password');
    const toggleBtn = document.getElementById('togglePasswordBtn');
    const toggleIcon = toggleBtn?.querySelector('i');

    if (passwordInput.type === 'password') {
        passwordInput.type = 'text';
        if (toggleIcon) {
            toggleIcon.classList.remove('fa-eye');
            toggleIcon.classList.add('fa-eye-slash');
        }
    } else {
        passwordInput.type = 'password';
        if (toggleIcon) {
            toggleIcon.classList.remove('fa-eye-slash');
            toggleIcon.classList.add('fa-eye');
        }
    }
}

// Password toggle button click handler
document.getElementById('togglePasswordBtn')?.addEventListener('click', (e) => {
    e.preventDefault();
    togglePasswordVisibility();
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
 * Real-time password validation
 */
document.getElementById('password')?.addEventListener('input', () => {
    clearErrorMessages();
});

document.getElementById('username')?.addEventListener('input', () => {
    clearErrorMessages();
});
