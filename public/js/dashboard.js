/**
 * MFA System Dashboard - JavaScript
 * Handles interactive elements and user interface updates
 */

// ========================
// DOM Elements
// ========================

const sidebar = document.querySelector('.sidebar');
const sidebarToggle = document.getElementById('sidebarToggle');
const profileDropdown = document.getElementById('profileDropdown');
const usernameDisplay = document.getElementById('usernameDisplay');
const navItems = document.querySelectorAll('.nav-item');

// ========================
// Initialization
// ========================

document.addEventListener('DOMContentLoaded', function () {
    initializeSidebar();
    initializeUser();
    initializeProfileDropdown();
    initializeNavigation();
    loadUserData();
});

// ========================
// Sidebar Toggle
// ========================

/**
 * Initialize sidebar toggle button for mobile devices
 */
function initializeSidebar() {
    if (sidebarToggle) {
        sidebarToggle.addEventListener('click', function (e) {
            e.stopPropagation();
            toggleSidebar();
        });
    }

    // Close sidebar when clicking outside on mobile
    if (window.innerWidth <= 768) {
        document.addEventListener('click', function (e) {
            if (sidebar && !sidebar.contains(e.target) && !sidebarToggle.contains(e.target)) {
                sidebar.classList.remove('active');
            }
        });
    }

    // Handle window resize
    window.addEventListener('resize', function () {
        if (window.innerWidth > 768) {
            sidebar.classList.remove('active');
        }
    });
}

/**
 * Toggle sidebar visibility on mobile
 */
function toggleSidebar() {
    sidebar.classList.toggle('active');
}

// ========================
// User Data
// ========================

/**
 * Initialize user data loading
 */
function initializeUser() {
    // Load user data - don't immediately verify, just load what we have
    loadUserData();
}

/**
 * Verify user is authenticated
 */
function verifyAuthentication() {
    fetch('/api/auth/current-user', {
        method: 'GET',
        credentials: 'include'
    })
        .then(response => {
            if (response.status === 401) {
                window.location.href = '/login.html';
                return null;
            }
            return response.json();
        })
        .then(data => {
            if (data === null || !data.success) {
                window.location.href = '/login.html';
            }
        })
        .catch(error => {
            console.error('Authentication verification error:', error);
            // On error, try to proceed - user might have valid session
        });
}

/**
 * Load and display user data from session/localStorage
 */
function loadUserData() {
    // Try to get user data from the API first
    fetchUserData();
}

/**
 * Fetch user data from the API
 */
function fetchUserData() {
    fetch('/api/auth/current-user', {
        method: 'GET',
        credentials: 'include'
    })
        .then(response => {
            // Handle non-authenticated responses
            if (response.status === 401) {
                // Not authenticated - redirect to login
                window.location.href = '/login.html';
                return null;
            }
            
            if (!response.ok) {
                throw new Error('Failed to fetch user data');
            }
            
            return response.json();
        })
        .then(data => {
            if (data === null) {
                // Already handled redirect
                return;
            }
            
            if (data.success && data.user) {
                const user = data.user;
                updateUsernameDisplay(user.username);
                updateAccountInfo(user.username, user.email, user.created_at);

                // Store in localStorage for quick access
                localStorage.setItem('username', user.username);
                localStorage.setItem('email', user.email);
                if (user.id) localStorage.setItem('userId', user.id);
            } else {
                // Invalid response but not 401 - still show something
                updateUsernameDisplay('User');
            }
        })
        .catch(error => {
            console.error('Error fetching user data:', error);
            // Try localStorage as fallback
            const storedUsername = localStorage.getItem('username');
            const storedEmail = localStorage.getItem('email');
            
            if (storedUsername) {
                updateUsernameDisplay(storedUsername);
                updateAccountInfo(storedUsername, storedEmail);
            } else {
                updateUsernameDisplay('User');
            }
        });
}

/**
 * Update username display across the dashboard
 */
function updateUsernameDisplay(username) {
    if (usernameDisplay) {
        usernameDisplay.textContent = username;
    }

    // Update all username displays
    const allUsernameElements = document.querySelectorAll('[id*="Username"]');
    allUsernameElements.forEach(el => {
        el.textContent = username;
    });
}

/**
 * Update account information section
 */
function updateAccountInfo(username, email, createdAt) {
    const infoUsername = document.getElementById('infoUsername');
    const infoEmail = document.getElementById('infoEmail');
    const infoCreated = document.getElementById('infoCreated');

    if (infoUsername) infoUsername.textContent = username || 'N/A';
    if (infoEmail) infoEmail.textContent = email || 'N/A';
    if (infoCreated) {
        if (createdAt) {
            const date = new Date(createdAt);
            infoCreated.textContent = date.toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        } else {
            infoCreated.textContent = new Date().toLocaleDateString('en-US', {
                year: 'numeric',
                month: 'long',
                day: 'numeric'
            });
        }
    }
}

// ========================
// User Profile Dropdown
// ========================

/**
 * Initialize profile dropdown menu
 */
function initializeProfileDropdown() {
    if (profileDropdown) {
        profileDropdown.addEventListener('click', function (e) {
            e.stopPropagation();
            // Add dropdown menu functionality here
            console.log('Profile dropdown clicked');
        });
    }
}

// ========================
// Navigation
// ========================

/**
 * Initialize navigation items
 */
function initializeNavigation() {
    navItems.forEach(item => {
        item.addEventListener('click', function (e) {
            if (this.href === '#') {
                e.preventDefault();
            }

            // Remove active class from all items
            navItems.forEach(nav => nav.classList.remove('active'));

            // Add active class to clicked item
            this.classList.add('active');

            // Close sidebar on mobile after navigation
            if (window.innerWidth <= 768) {
                setTimeout(() => {
                    sidebar.classList.remove('active');
                }, 300);
            }
        });
    });
}

// ========================
// Logout Function
// ========================

/**
 * Handle user logout
 */
async function logout(event) {
    if (event) {
        event.preventDefault();
        event.stopPropagation();
    }

    try {
        const response = await fetch('/api/auth/logout', {
            method: 'POST',
            credentials: 'include'
        });

        const data = await response.json();

        // Clear localStorage
        localStorage.removeItem('username');
        localStorage.removeItem('email');
        localStorage.removeItem('userId');
        sessionStorage.removeItem('email');

        // Redirect to login
        if (data.redirectTo) {
            window.location.href = data.redirectTo;
        } else {
            window.location.href = '/login.html';
        }
    } catch (error) {
        console.error('Logout error:', error);
        // Force redirect even if logout fails
        localStorage.removeItem('username');
        localStorage.removeItem('email');
        localStorage.removeItem('userId');
        window.location.href = '/login.html';
    }
}

// ========================
// Event Listeners Config
// ========================

// Prevent sidebar from closing when clicking inside it
if (sidebar) {
    sidebar.addEventListener('click', function (e) {
        e.stopPropagation();
    });
}

// Keyboard navigation support
document.addEventListener('keydown', function (e) {
    // Close sidebar with Escape key on mobile
    if (e.key === 'Escape' && sidebar && sidebar.classList.contains('active')) {
        sidebar.classList.remove('active');
    }
});

// Prevent back button navigation after logout
window.addEventListener('pageshow', (event) => {
    if (event.persisted) {
        // Page was restored from bfcache - reload to check authentication
        location.reload();
    }
});

// ========================
// Console Messages
// ========================

console.log('%c🔒 MFA System Dashboard', 'color: #c40000; font-size: 16px; font-weight: bold;');
console.log('%cWelcome to the enterprise admin dashboard', 'color: #c40000; font-size: 12px;');
