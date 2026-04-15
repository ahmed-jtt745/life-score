/* ===================================================
   LifeScore — History Page Logic
   Calendar rendering, month navigation, day detail modal
   =================================================== */

const HistoryApp = {
  currentYear: new Date().getFullYear(),
  currentMonth: new Date().getMonth(), // 0-indexed
  monthlyData: null,
  allLogs: [],

  async init() {
    if (!requireAuth()) return;

    Toast.init();
    initSidebar();
    loadUserInfo();
    initLogout();

    // Load current month
    await this.loadMonth(this.currentYear, this.currentMonth);

    // Remove loading
    const loading = document.getElementById('loading-overlay');
    if (loading) {
      loading.classList.add('hidden');
      setTimeout(() => loading.remove(), 500);
    }

    this.initNavigation();
    this.initDayModal();
  },

  // Navigation buttons
  initNavigation() {
    const prevBtn = document.getElementById('cal-prev');
    const nextBtn = document.getElementById('cal-next');
    const todayBtn = document.getElementById('cal-today-btn');

    prevBtn.addEventListener('click', () => {
      this.currentMonth--;
      if (this.currentMonth < 0) {
        this.currentMonth = 11;
        this.currentYear--;
      }
      this.loadMonth(this.currentYear, this.currentMonth);
    });

    nextBtn.addEventListener('click', () => {
      this.currentMonth++;
      if (this.currentMonth > 11) {
        this.currentMonth = 0;
        this.currentYear++;
      }
      this.loadMonth(this.currentYear, this.currentMonth);
    });

    todayBtn.addEventListener('click', () => {
      this.currentYear = new Date().getFullYear();
      this.currentMonth = new Date().getMonth();
      this.loadMonth(this.currentYear, this.currentMonth);
    });
  },

  // Load a month's data
  async loadMonth(year, month) {
    try {
      const data = await API.getMonthlyStats(year, month);
      this.monthlyData = data;

      // Also get the full logs for detail view
      const startDate = new Date(year, month, 1);
      const endDate = new Date(year, month + 1, 0);
      const startStr = startDate.toISOString().split('T')[0];
      const endStr = endDate.toISOString().split('T')[0];
      this.allLogs = await API.getLogsRange(startStr, endStr);

      this.renderMonthLabel(year, month);
      this.renderStats(data);
      this.renderCalendar(year, month, data.calendarData);
    } catch (err) {
      console.error('Load month error:', err);
      Toast.error('Failed to load history: ' + err.message);
    }
  },

  // Month label
  renderMonthLabel(year, month) {
    const el = document.getElementById('cal-month-label');
    const monthNames = ['January', 'February', 'March', 'April', 'May', 'June',
      'July', 'August', 'September', 'October', 'November', 'December'];
    if (el) el.textContent = `${monthNames[month]} ${year}`;
  },

  // Stats cards
  renderStats(data) {
    const avgEl = document.getElementById('history-avg');
    const daysEl = document.getElementById('history-days');
    const bestEl = document.getElementById('history-best-day');

    if (avgEl) avgEl.textContent = `${data.monthlyAverage}%`;
    if (daysEl) daysEl.textContent = data.totalDaysLogged;

    // Find best day
    if (bestEl) {
      const bestDay = data.calendarData
        .filter(d => d.hasData)
        .sort((a, b) => (b.percentage || 0) - (a.percentage || 0))[0];

      if (bestDay) {
        bestEl.textContent = `${bestDay.percentage}%`;
      } else {
        bestEl.textContent = '—';
      }
    }
  },

  // Render calendar grid
  renderCalendar(year, month, calendarData) {
    const grid = document.getElementById('calendar-days');
    if (!grid) return;

    grid.innerHTML = '';

    // Figure out what day of week the 1st falls on (Mon=0 convention)
    const firstDay = new Date(year, month, 1).getDay();
    const startOffset = (firstDay + 6) % 7; // Convert Sunday=0 to Monday=0

    // Today's date for comparison
    const today = new Date();
    const todayStr = today.toISOString().split('T')[0];

    // Empty cells before the first day
    for (let i = 0; i < startOffset; i++) {
      const empty = document.createElement('div');
      empty.className = 'calendar-day empty';
      grid.appendChild(empty);
    }

    // Days of the month
    calendarData.forEach(dayData => {
      const cell = document.createElement('div');
      cell.className = 'calendar-day';
      cell.textContent = dayData.day;

      // Check if it's today
      if (dayData.date === todayStr) {
        cell.classList.add('today');
      }

      // Check if future
      const cellDate = new Date(dayData.date + 'T00:00:00');
      if (cellDate > today && dayData.date !== todayStr) {
        cell.classList.add('future');
      } else if (dayData.hasData) {
        cell.classList.add('has-data');

        // Color code by performance
        const pct = dayData.percentage;
        if (pct >= 90) cell.classList.add('perf-high');
        else if (pct >= 70) cell.classList.add('perf-good');
        else if (pct >= 50) cell.classList.add('perf-mid');
        else if (pct >= 30) cell.classList.add('perf-low');
        else cell.classList.add('perf-none');

        // Click to show details
        cell.addEventListener('click', () => this.showDayDetail(dayData.date));
      } else if (!cell.classList.contains('future')) {
        // Past day with no data
        cell.style.color = 'var(--text-muted)';
      }

      grid.appendChild(cell);
    });
  },

  // Day detail modal
  initDayModal() {
    const modal = document.getElementById('day-detail-modal');
    const closeBtn = document.getElementById('close-day-modal');

    closeBtn.addEventListener('click', () => {
      modal.classList.remove('active');
    });

    modal.addEventListener('click', (e) => {
      if (e.target === modal) modal.classList.remove('active');
    });
  },

  async showDayDetail(dateStr) {
    const modal = document.getElementById('day-detail-modal');
    const titleEl = document.getElementById('modal-day-title');
    const entriesEl = document.getElementById('modal-entries');
    const scoreEl = document.getElementById('modal-score');

    // Find the log
    const log = this.allLogs.find(l => l.date === dateStr);

    if (!log) {
      Toast.info('No data for this day');
      return;
    }

    // Set title
    titleEl.textContent = formatDate(dateStr);

    // Get habits for names
    let habits = [];
    try {
      habits = await API.getHabits();
    } catch (e) {
      // Fall back
    }

    const habitMap = {};
    habits.forEach(h => { habitMap[h._id] = h; });

    // Render entries
    entriesEl.innerHTML = '';

    if (log.entries && log.entries.length > 0) {
      log.entries.forEach(entry => {
        const habit = habitMap[entry.habitId];
        const div = document.createElement('div');
        div.className = 'modal-entry';
        div.innerHTML = `
          <span class="modal-entry-icon">${habit ? habit.icon : '❓'}</span>
          <span class="modal-entry-name">${habit ? habit.name : 'Unknown Habit'}</span>
          <span class="modal-entry-score ${entry.completed ? 'done' : 'missed'}">
            ${entry.completed ? (entry.score > 1 ? `${entry.score}pts` : '✓ Done') : '✕ Missed'}
          </span>
        `;
        entriesEl.appendChild(div);
      });
    } else {
      entriesEl.innerHTML = '<p style="text-align:center;color:var(--text-muted);padding:20px">No entries recorded</p>';
    }

    // Score
    const pct = log.maxPossibleScore > 0
      ? Math.round((log.totalScore / log.maxPossibleScore) * 100)
      : 0;

    scoreEl.textContent = `${pct}%`;
    scoreEl.style.color = getScoreColor(pct);

    // Show modal
    modal.classList.add('active');
  }
};

document.addEventListener('DOMContentLoaded', () => HistoryApp.init());
