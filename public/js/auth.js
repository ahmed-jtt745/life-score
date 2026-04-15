/* ===================================================
   LifeScore — Auth Page Logic
   Login / Signup with tab switching + strong password validation
   =================================================== */

document.addEventListener('DOMContentLoaded', () => {
  // If already logged in, redirect to dashboard
  if (API.isAuthenticated()) {
    window.location.href = '/dashboard';
    return;
  }

  Toast.init();

  const tabs = document.querySelectorAll('.auth-tab');
  const forms = document.querySelectorAll('.auth-form');
  const messageEl = document.getElementById('auth-message');
  const switchLink = document.getElementById('auth-switch-link');
  const switchText = document.getElementById('auth-switch-text');

  // Tab switching
  function switchTab(tabName) {
    tabs.forEach(t => {
      const isActive = t.dataset.tab === tabName;
      t.classList.toggle('active', isActive);
      t.setAttribute('aria-selected', isActive);
    });

    forms.forEach(f => {
      f.classList.toggle('active', f.dataset.form === tabName);
    });

    // Update footer text
    if (tabName === 'login') {
      switchText.innerHTML = 'Don\'t have an account? <a href="#" id="auth-switch-link">Sign up</a>';
    } else {
      switchText.innerHTML = 'Already have an account? <a href="#" id="auth-switch-link">Log in</a>';
    }

    // Re-attach event listener to new link
    document.getElementById('auth-switch-link').addEventListener('click', (e) => {
      e.preventDefault();
      switchTab(tabName === 'login' ? 'signup' : 'login');
    });

    hideMessage();
  }

  tabs.forEach(tab => {
    tab.addEventListener('click', () => switchTab(tab.dataset.tab));
  });

  switchLink.addEventListener('click', (e) => {
    e.preventDefault();
    switchTab('signup');
  });

  // Message display
  function showMessage(text, type = 'error') {
    messageEl.textContent = text;
    messageEl.className = `auth-message ${type}`;
  }

  function hideMessage() {
    messageEl.className = 'auth-message';
    messageEl.textContent = '';
  }

  // Button loading state
  function setLoading(btn, loading) {
    const text = btn.querySelector('.btn-text');
    const spinner = btn.querySelector('.spinner');
    if (loading) {
      text.style.display = 'none';
      spinner.style.display = 'inline-block';
      btn.disabled = true;
    } else {
      text.style.display = 'inline';
      spinner.style.display = 'none';
      btn.disabled = false;
    }
  }

  // ── Password Strength Validation ───────────────
  function validatePasswordStrength(password) {
    const checks = {
      length: password.length >= 8,
      uppercase: /[A-Z]/.test(password),
      lowercase: /[a-z]/.test(password),
      number: /[0-9]/.test(password),
      special: /[!@#$%^&*()_+\-=\[\]{};':"\\|,.<>\/?]/.test(password)
    };

    return checks;
  }

  function getPasswordStrengthLevel(checks) {
    const passed = Object.values(checks).filter(Boolean).length;
    if (passed <= 1) return { level: 'weak', label: 'Weak', color: 'var(--danger)' };
    if (passed <= 2) return { level: 'weak', label: 'Weak', color: 'var(--danger)' };
    if (passed <= 3) return { level: 'fair', label: 'Fair', color: 'var(--warning)' };
    if (passed <= 4) return { level: 'good', label: 'Good', color: 'var(--accent-light)' };
    return { level: 'strong', label: 'Strong', color: 'var(--success)' };
  }

  function updatePasswordStrengthUI(password) {
    const indicator = document.getElementById('password-strength');
    if (!indicator) return;

    if (!password) {
      indicator.style.display = 'none';
      return;
    }

    indicator.style.display = 'block';
    const checks = validatePasswordStrength(password);
    const strength = getPasswordStrengthLevel(checks);
    const passed = Object.values(checks).filter(Boolean).length;

    indicator.innerHTML = `
      <div class="pw-strength-bar">
        <div class="pw-strength-fill" style="width:${(passed / 5) * 100}%;background:${strength.color}"></div>
      </div>
      <div class="pw-strength-label" style="color:${strength.color}">${strength.label}</div>
      <div class="pw-checks">
        <span class="${checks.length ? 'pass' : 'fail'}">✓ 8+ characters</span>
        <span class="${checks.uppercase ? 'pass' : 'fail'}">✓ Uppercase</span>
        <span class="${checks.lowercase ? 'pass' : 'fail'}">✓ Lowercase</span>
        <span class="${checks.number ? 'pass' : 'fail'}">✓ Number</span>
        <span class="${checks.special ? 'pass' : 'fail'}">✓ Special char</span>
      </div>
    `;
  }

  // Attach live password strength checker
  const signupPw = document.getElementById('signup-password');
  if (signupPw) {
    signupPw.addEventListener('input', (e) => {
      updatePasswordStrengthUI(e.target.value);
    });
  }

  // Login form
  document.getElementById('login-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMessage();

    const email = document.getElementById('login-email').value.trim();
    const password = document.getElementById('login-password').value;
    const btn = document.getElementById('login-btn');

    if (!email || !password) {
      showMessage('Please fill in all fields');
      return;
    }

    setLoading(btn, true);

    try {
      const data = await API.login(email, password);
      API.setAuth(data.token, data.user);
      showMessage('Login successful! Redirecting...', 'success');
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 500);
    } catch (err) {
      showMessage(err.message);
    } finally {
      setLoading(btn, false);
    }
  });

  // Signup form
  document.getElementById('signup-form').addEventListener('submit', async (e) => {
    e.preventDefault();
    hideMessage();

    const name = document.getElementById('signup-name').value.trim();
    const email = document.getElementById('signup-email').value.trim();
    const password = document.getElementById('signup-password').value;
    const confirm = document.getElementById('signup-confirm').value;
    const btn = document.getElementById('signup-btn');

    if (!name || !email || !password || !confirm) {
      showMessage('Please fill in all fields');
      return;
    }

    // Strong password validation
    const checks = validatePasswordStrength(password);
    if (!checks.length) {
      showMessage('Password must be at least 8 characters');
      return;
    }
    if (!checks.uppercase) {
      showMessage('Password must contain at least one uppercase letter');
      return;
    }
    if (!checks.lowercase) {
      showMessage('Password must contain at least one lowercase letter');
      return;
    }
    if (!checks.number) {
      showMessage('Password must contain at least one number');
      return;
    }
    if (!checks.special) {
      showMessage('Password must contain at least one special character (!@#$%...)');
      return;
    }

    if (password !== confirm) {
      showMessage('Passwords do not match');
      return;
    }

    setLoading(btn, true);

    try {
      const data = await API.signup(name, email, password);
      API.setAuth(data.token, data.user);
      showMessage('Account created! Redirecting...', 'success');
      setTimeout(() => {
        window.location.href = '/dashboard';
      }, 500);
    } catch (err) {
      showMessage(err.message);
    } finally {
      setLoading(btn, false);
    }
  });
});
