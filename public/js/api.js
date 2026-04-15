/* ===================================================
   LifeScore — Centralized API Helper
   Handles all HTTP requests with JWT auth
   =================================================== */

const API = {
  baseUrl: '/api',

  // Get stored token
  getToken() {
    return localStorage.getItem('lifescore_token');
  },

  // Store token and user data
  setAuth(token, user) {
    localStorage.setItem('lifescore_token', token);
    localStorage.setItem('lifescore_user', JSON.stringify(user));
  },

  // Get stored user
  getUser() {
    const data = localStorage.getItem('lifescore_user');
    return data ? JSON.parse(data) : null;
  },

  // Clear auth data
  clearAuth() {
    localStorage.removeItem('lifescore_token');
    localStorage.removeItem('lifescore_user');
  },

  // Check if authenticated
  isAuthenticated() {
    return !!this.getToken();
  },

  // Build headers
  getHeaders(includeAuth = true) {
    const headers = { 'Content-Type': 'application/json' };
    if (includeAuth) {
      const token = this.getToken();
      if (token) headers['Authorization'] = `Bearer ${token}`;
    }
    return headers;
  },

  // Generic request method
  async request(endpoint, options = {}) {
    const { method = 'GET', body, auth = true } = options;

    const config = {
      method,
      headers: this.getHeaders(auth),
    };

    if (body && method !== 'GET') {
      config.body = JSON.stringify(body);
    }

    try {
      const res = await fetch(`${this.baseUrl}${endpoint}`, config);
      const data = await res.json();

      if (!res.ok) {
        // Redirect to login on auth failure
        if (res.status === 401) {
          this.clearAuth();
          if (window.location.pathname !== '/') {
            window.location.href = '/';
          }
        }
        throw new Error(data.message || 'Request failed');
      }

      return data;
    } catch (err) {
      if (err.message === 'Failed to fetch') {
        throw new Error('Unable to connect to server. Please check your connection.');
      }
      throw err;
    }
  },

  // Auth endpoints
  async signup(name, email, password) {
    return this.request('/auth/signup', {
      method: 'POST',
      body: { name, email, password },
      auth: false
    });
  },

  async login(email, password) {
    return this.request('/auth/login', {
      method: 'POST',
      body: { email, password },
      auth: false
    });
  },

  async getMe() {
    return this.request('/auth/me');
  },

  // Habit endpoints
  async getHabits() {
    return this.request('/habits');
  },

  async createHabit(data) {
    return this.request('/habits', { method: 'POST', body: data });
  },

  async updateHabit(id, data) {
    return this.request(`/habits/${id}`, { method: 'PUT', body: data });
  },

  async deleteHabit(id) {
    return this.request(`/habits/${id}`, { method: 'DELETE' });
  },

  // Log endpoints
  async getToday() {
    return this.request('/logs/today');
  },

  async updateToday(entries, notes) {
    return this.request('/logs/today', {
      method: 'PUT',
      body: { entries, notes }
    });
  },

  async getLogsRange(start, end) {
    return this.request(`/logs/range?start=${start}&end=${end}`);
  },

  async getWeeklyStats() {
    return this.request('/logs/stats/weekly');
  },

  async getMonthlyStats(year, month) {
    let q = '/logs/stats/monthly';
    if (year !== undefined && month !== undefined) {
      q += `?year=${year}&month=${month}`;
    }
    return this.request(q);
  },

  async getStreak() {
    return this.request('/logs/streak');
  },

  async getWeeklySummary() {
    return this.request('/logs/summary');
  },

  async getHabitStats(habitId) {
    return this.request(`/logs/habit/${habitId}/stats`);
  }
};

/* ── Toast Notification System ────────────────── */
const Toast = {
  container: null,

  init() {
    this.container = document.getElementById('toast-container');
  },

  show(message, type = 'info', duration = 3500) {
    if (!this.container) this.init();

    const toast = document.createElement('div');
    toast.className = `toast ${type}`;
    toast.innerHTML = `
      <span>${type === 'success' ? '✓' : type === 'error' ? '✕' : 'ℹ'}</span>
      <span>${message}</span>
    `;

    this.container.appendChild(toast);

    setTimeout(() => {
      toast.classList.add('toast-exit');
      setTimeout(() => toast.remove(), 300);
    }, duration);
  },

  success(msg) { this.show(msg, 'success'); },
  error(msg) { this.show(msg, 'error'); },
  info(msg) { this.show(msg, 'info'); }
};

/* ── Particle Effect ──────────────────────────── */
function spawnParticles(x, y) {
  const container = document.getElementById('completion-particles');
  if (!container) return;

  const colors = ['#00d4aa', '#7c6ef0', '#ffc048', '#ff5c6c', '#33e0be'];
  const count = 12;

  for (let i = 0; i < count; i++) {
    const particle = document.createElement('div');
    particle.className = 'particle';
    const angle = (Math.PI * 2 * i) / count;
    const distance = 40 + Math.random() * 60;
    const tx = Math.cos(angle) * distance;
    const ty = Math.sin(angle) * distance;

    particle.style.cssText = `
      left: ${x}px;
      top: ${y}px;
      background: ${colors[i % colors.length]};
      --tx: ${tx}px;
      --ty: ${ty}px;
      width: ${4 + Math.random() * 6}px;
      height: ${4 + Math.random() * 6}px;
    `;

    container.appendChild(particle);
    setTimeout(() => particle.remove(), 800);
  }
}

/* ── Utility Functions ────────────────────────── */
function getGreeting() {
  const hour = new Date().getHours();
  if (hour < 12) return 'Good morning ☀️';
  if (hour < 17) return 'Good afternoon 🌤️';
  if (hour < 21) return 'Good evening 🌅';
  return 'Good night 🌙';
}

function formatDate(dateStr) {
  const d = new Date(dateStr + 'T00:00:00');
  return d.toLocaleDateString('en-US', {
    weekday: 'long',
    year: 'numeric',
    month: 'long',
    day: 'numeric'
  });
}

function getMotivationalMessage(percentage) {
  if (percentage >= 90) return '🔥 Unstoppable! You\'re crushing it!';
  if (percentage >= 70) return '💪 Great work! Keep the momentum!';
  if (percentage >= 50) return '👍 Solid effort. Push a little harder!';
  if (percentage >= 30) return '📈 Room to grow. Tomorrow is yours!';
  if (percentage > 0) return '🌱 Every step counts. Start small!';
  return 'Start your day! 🌅';
}

function getScoreColor(percentage) {
  if (percentage >= 80) return 'var(--success)';
  if (percentage >= 60) return 'var(--success-light)';
  if (percentage >= 40) return 'var(--warning)';
  if (percentage >= 20) return 'var(--danger-light)';
  return 'var(--danger)';
}

/* ── Mobile Sidebar Logic ─────────────────────── */
function initSidebar() {
  const toggle = document.getElementById('mobile-menu-toggle');
  const sidebar = document.getElementById('sidebar');
  const overlay = document.getElementById('sidebar-overlay');

  if (!toggle || !sidebar) return;

  toggle.addEventListener('click', () => {
    sidebar.classList.toggle('open');
    overlay.classList.toggle('active');
  });

  if (overlay) {
    overlay.addEventListener('click', () => {
      sidebar.classList.remove('open');
      overlay.classList.remove('active');
    });
  }
}

/* ── Auth Guard ───────────────────────────────── */
function requireAuth() {
  if (!API.isAuthenticated()) {
    window.location.href = '/';
    return false;
  }
  return true;
}

/* ── User Info in Sidebar ─────────────────────── */
function loadUserInfo() {
  const user = API.getUser();
  if (!user) return;

  const nameEl = document.getElementById('user-name');
  const emailEl = document.getElementById('user-email');
  const avatarEl = document.getElementById('user-avatar');

  if (nameEl) nameEl.textContent = user.name;
  if (emailEl) emailEl.textContent = user.email;
  if (avatarEl) avatarEl.textContent = user.name.charAt(0).toUpperCase();
}

/* ── Logout Handler ───────────────────────────── */
function initLogout() {
  const btn = document.getElementById('logout-btn');
  if (btn) {
    btn.addEventListener('click', () => {
      API.clearAuth();
      window.location.href = '/';
    });
  }
}
