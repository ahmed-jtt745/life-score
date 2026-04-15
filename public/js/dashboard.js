/* ===================================================
   LifeScore — Dashboard Logic
   Charts, stats, progress ring, and all data loading
   =================================================== */

const DashboardApp = {
  dailyChart: null,
  weeklyChart: null,
  todayData: null,

  async init() {
    if (!requireAuth()) return;

    Toast.init();
    initSidebar();
    loadUserInfo();
    initLogout();

    // Set greeting and date
    const greetEl = document.getElementById('greeting');
    const dateEl = document.getElementById('date-display');
    if (greetEl) greetEl.textContent = getGreeting();
    if (dateEl) dateEl.textContent = formatDate(new Date().toISOString().split('T')[0]);

    // Load all data
    await this.loadAllData();

    // Remove loading screen
    const loading = document.getElementById('loading-overlay');
    if (loading) {
      loading.classList.add('hidden');
      setTimeout(() => loading.remove(), 500);
    }

    // Setup add habit modal
    this.initAddHabitModal();
  },

  async loadAllData() {
    try {
      const [todayData, weeklyStats, monthlyStats, streakData, summaryData] = await Promise.all([
        API.getToday(),
        API.getWeeklyStats(),
        API.getMonthlyStats(),
        API.getStreak(),
        API.getWeeklySummary()
      ]);

      this.todayData = todayData;
      this.renderTodayStats(todayData);
      this.renderProgressRing(todayData);
      this.renderMotivation(todayData);
      this.renderWeeklyStats(weeklyStats);
      this.renderMonthlyStats(monthlyStats);
      this.renderStreak(streakData);
      this.renderInsight(summaryData);
      this.renderWeeklyChart(weeklyStats);

      // Render habits
      HabitManager.renderHabits(todayData);

      // Also load 14 day data for chart
      this.load14DayChart();

    } catch (err) {
      console.error('Dashboard load error:', err);
      Toast.error('Failed to load data: ' + err.message);
    }
  },

  // Today's stats
  renderTodayStats(data) {
    const todayEl = document.getElementById('stat-today');
    const completedEl = document.getElementById('stat-completed');

    if (todayEl) todayEl.textContent = `${data.percentage || 0}%`;
    if (completedEl) {
      const done = data.entries.filter(e => e.completed).length;
      completedEl.textContent = `${done}/${data.entries.length}`;
    }
  },

  // Weekly stats
  renderWeeklyStats(data) {
    const el = document.getElementById('stat-weekly');
    if (el) el.textContent = `${data.weeklyAverage}%`;
  },

  // Monthly stats
  renderMonthlyStats(data) {
    const el = document.getElementById('stat-monthly');
    if (el) el.textContent = `${data.monthlyAverage}%`;
  },

  // Circular progress ring
  renderProgressRing(data) {
    const fill = document.getElementById('progress-fill');
    const valueEl = document.getElementById('progress-value');
    const pct = data.percentage || 0;

    if (fill) {
      const circumference = 2 * Math.PI * 85; // r=85
      const offset = circumference - (pct / 100) * circumference;
      fill.style.strokeDasharray = circumference;
      fill.style.strokeDashoffset = offset;
      fill.style.stroke = getScoreColor(pct);
    }

    if (valueEl) valueEl.textContent = `${pct}%`;
  },

  // Motivational message
  renderMotivation(data) {
    const el = document.getElementById('motivational-message');
    if (el) el.textContent = getMotivationalMessage(data.percentage || 0);
  },

  // Streak display
  renderStreak(data) {
    const countEl = document.getElementById('streak-count');
    const bestEl = document.getElementById('streak-best');
    if (countEl) countEl.textContent = data.currentStreak;
    if (bestEl) bestEl.textContent = `${data.bestStreak} days`;
  },

  // Weekly insight
  renderInsight(data) {
    const el = document.getElementById('insight-text');
    if (el) el.textContent = data.insight;
  },

  // 14-day line chart
  async load14DayChart() {
    try {
      const end = new Date().toISOString().split('T')[0];
      const start = new Date();
      start.setDate(start.getDate() - 13);
      const startStr = start.toISOString().split('T')[0];

      const logs = await API.getLogsRange(startStr, end);

      // Build 14 day array
      const labels = [];
      const values = [];

      for (let i = 0; i < 14; i++) {
        const d = new Date(start);
        d.setDate(start.getDate() + i);
        const dateStr = d.toISOString().split('T')[0];
        const log = logs.find(l => l.date === dateStr);

        labels.push(d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }));
        values.push(log && log.maxPossibleScore > 0
          ? Math.round((log.totalScore / log.maxPossibleScore) * 100)
          : 0
        );
      }

      this.createDailyChart(labels, values);
    } catch (err) {
      console.error('14 day chart error:', err);
    }
  },

  // Create daily line chart
  createDailyChart(labels, values) {
    const ctx = document.getElementById('daily-chart');
    if (!ctx) return;

    if (this.dailyChart) this.dailyChart.destroy();

    const gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 250);
    gradient.addColorStop(0, 'rgba(124, 110, 240, 0.3)');
    gradient.addColorStop(1, 'rgba(124, 110, 240, 0.0)');

    this.dailyChart = new Chart(ctx, {
      type: 'line',
      data: {
        labels,
        datasets: [{
          label: 'Score %',
          data: values,
          borderColor: '#7c6ef0',
          backgroundColor: gradient,
          borderWidth: 2.5,
          fill: true,
          tension: 0.4,
          pointRadius: 4,
          pointHoverRadius: 7,
          pointBackgroundColor: '#7c6ef0',
          pointBorderColor: '#0e0e1a',
          pointBorderWidth: 2,
          pointHoverBackgroundColor: '#9d93f5',
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        interaction: { intersect: false, mode: 'index' },
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(20, 20, 37, 0.95)',
            titleColor: '#f0f0f7',
            bodyColor: '#8585a8',
            borderColor: 'rgba(255,255,255,0.06)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (ctx) => `Score: ${ctx.parsed.y}%`
            }
          }
        },
        scales: {
          x: {
            grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
            ticks: { color: '#55556e', font: { size: 11 }, maxRotation: 45 }
          },
          y: {
            min: 0, max: 100,
            grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
            ticks: {
              color: '#55556e',
              font: { size: 11 },
              callback: (v) => v + '%',
              stepSize: 25
            }
          }
        }
      }
    });
  },

  // Weekly bar chart
  renderWeeklyChart(data) {
    const ctx = document.getElementById('weekly-chart');
    if (!ctx) return;

    if (this.weeklyChart) this.weeklyChart.destroy();

    const labels = data.weekData.map(d => d.day);
    const values = data.weekData.map(d => d.percentage);
    const colors = values.map(v => {
      if (v >= 80) return 'rgba(0, 212, 170, 0.8)';
      if (v >= 60) return 'rgba(0, 212, 170, 0.5)';
      if (v >= 40) return 'rgba(255, 192, 72, 0.7)';
      if (v >= 20) return 'rgba(255, 92, 108, 0.6)';
      return 'rgba(255, 92, 108, 0.3)';
    });

    this.weeklyChart = new Chart(ctx, {
      type: 'bar',
      data: {
        labels,
        datasets: [{
          label: 'Score %',
          data: values,
          backgroundColor: colors,
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.6,
        }]
      },
      options: {
        responsive: true,
        maintainAspectRatio: false,
        plugins: {
          legend: { display: false },
          tooltip: {
            backgroundColor: 'rgba(20, 20, 37, 0.95)',
            titleColor: '#f0f0f7',
            bodyColor: '#8585a8',
            borderColor: 'rgba(255,255,255,0.06)',
            borderWidth: 1,
            padding: 12,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (ctx) => `Score: ${ctx.parsed.y}%`
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#55556e', font: { size: 12, weight: '500' } }
          },
          y: {
            min: 0, max: 100,
            grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
            ticks: {
              color: '#55556e',
              font: { size: 11 },
              callback: (v) => v + '%',
              stepSize: 25
            }
          }
        }
      }
    });
  },

  // Update stats after habit toggle
  updateStats(result) {
    // Refresh progress ring and stats
    const pct = result.percentage || 0;
    const fill = document.getElementById('progress-fill');
    const valueEl = document.getElementById('progress-value');
    const todayStatEl = document.getElementById('stat-today');
    const msgEl = document.getElementById('motivational-message');

    if (fill) {
      const circumference = 2 * Math.PI * 85;
      fill.style.strokeDashoffset = circumference - (pct / 100) * circumference;
      fill.style.stroke = getScoreColor(pct);
    }
    if (valueEl) valueEl.textContent = `${pct}%`;
    if (todayStatEl) todayStatEl.textContent = `${pct}%`;
    if (msgEl) msgEl.textContent = getMotivationalMessage(pct);

    // Update completed count
    if (this.todayData) {
      // Re-fetch to get accurate count
      this.refreshCompletedCount();
    }

    Toast.success('Habit updated!');
  },

  async refreshCompletedCount() {
    try {
      const data = await API.getToday();
      this.todayData = data;
      const completedEl = document.getElementById('stat-completed');
      if (completedEl) {
        const done = data.entries.filter(e => e.completed).length;
        completedEl.textContent = `${done}/${data.entries.length}`;
      }
    } catch (e) {
      // Ignore
    }
  },

  // Add Habit Modal
  initAddHabitModal() {
    const openBtn = document.getElementById('add-habit-btn');
    const modal = document.getElementById('add-habit-modal');
    const closeBtn = document.getElementById('close-add-habit');
    const form = document.getElementById('add-habit-form');

    let selectedEmoji = '✅';
    let selectedType = 'boolean';

    if (!openBtn || !modal) return;

    openBtn.addEventListener('click', () => {
      modal.classList.add('active');
    });

    closeBtn.addEventListener('click', () => {
      modal.classList.remove('active');
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });

    // Emoji picker
    const emojis = document.querySelectorAll('.emoji-option');
    emojis.forEach(btn => {
      btn.addEventListener('click', () => {
        emojis.forEach(b => b.classList.remove('selected'));
        btn.classList.add('selected');
        selectedEmoji = btn.dataset.emoji;
      });
    });

    // Scoring type toggle
    const typeButtons = document.querySelectorAll('.scoring-type-btn');
    typeButtons.forEach(btn => {
      btn.addEventListener('click', () => {
        typeButtons.forEach(b => b.classList.remove('active'));
        btn.classList.add('active');
        selectedType = btn.dataset.type;
      });
    });

    // Form submit
    form.addEventListener('submit', async (e) => {
      e.preventDefault();

      const name = document.getElementById('habit-name-input').value.trim();
      if (!name) {
        Toast.error('Please enter a habit name');
        return;
      }

      try {
        await API.createHabit({
          name,
          icon: selectedEmoji,
          scoringType: selectedType,
          maxScore: selectedType === 'scale' ? 10 : 1
        });

        Toast.success(`"${name}" habit added!`);
        modal.classList.remove('active');
        form.reset();
        emojis.forEach(b => b.classList.remove('selected'));
        emojis[0].classList.add('selected');
        selectedEmoji = '✅';

        // Reload data
        await this.loadAllData();
      } catch (err) {
        Toast.error(err.message);
      }
    });
  }
};

// Initialize on load
document.addEventListener('DOMContentLoaded', () => DashboardApp.init());
