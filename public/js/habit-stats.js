
/* ===================================================
   LifeScore — Habit Stats Page Logic
   Individual habit analysis with charts
   =================================================== */

const HabitStatsApp = {
  trendChart: null,
  weeklyChart: null,
  habits: [],

  async init() {
    if (!requireAuth()) return;

    Toast.init();
    initSidebar();
    loadUserInfo();
    initLogout();

    // Load habits for the selector
    await this.loadHabits();

    // Check for preselected habit from URL
    const params = new URLSearchParams(window.location.search);
    const preselected = params.get('id');
    if (preselected) {
      const select = document.getElementById('habit-select');
      select.value = preselected;
      await this.loadHabitStats(preselected);
    }

    // Remove loading
    const loading = document.getElementById('loading-overlay');
    if (loading) {
      loading.classList.add('hidden');
      setTimeout(() => loading.remove(), 500);
    }

    // Select change handler
    document.getElementById('habit-select').addEventListener('change', async (e) => {
      const habitId = e.target.value;
      if (habitId) {
        await this.loadHabitStats(habitId);
        // Update URL without reload
        history.replaceState(null, '', `/habit-stats?id=${habitId}`);
      } else {
        document.getElementById('habit-stats-content').classList.remove('visible');
        document.getElementById('habit-stats-empty').style.display = '';
      }
    });
  },

  async loadHabits() {
    try {
      this.habits = await API.getHabits();
      const select = document.getElementById('habit-select');

      this.habits.forEach(habit => {
        const option = document.createElement('option');
        option.value = habit._id;
        option.textContent = `${habit.icon} ${habit.name}`;
        select.appendChild(option);
      });
    } catch (err) {
      Toast.error('Failed to load habits: ' + err.message);
    }
  },

  async loadHabitStats(habitId) {
    try {
      const data = await API.getHabitStats(habitId);
      this.renderStats(data);
    } catch (err) {
      Toast.error('Failed to load habit stats: ' + err.message);
    }
  },

  renderStats(data) {
    // Show content, hide empty
    document.getElementById('habit-stats-empty').style.display = 'none';
    document.getElementById('habit-stats-content').classList.add('visible');

    const { habit, stats, last30, weeklyBreakdown } = data;

    // Header
    document.getElementById('hs-icon').textContent = habit.icon;
    document.getElementById('hs-name').textContent = habit.name;
    document.getElementById('hs-type').textContent =
      habit.scoringType === 'scale'
        ? `Scale · 1-${habit.maxScore} Points`
        : 'Boolean · Checkbox';

    // Stat cards
    document.getElementById('hs-completion').textContent = `${stats.completionRate}%`;
    document.getElementById('hs-streak').textContent = `${stats.currentStreak}`;
    document.getElementById('hs-best-streak').textContent = `${stats.bestStreak}`;
    document.getElementById('hs-total-days').textContent = `${stats.totalDays}`;

    // Completion donut
    const circumference = 2 * Math.PI * 58;
    const fill = document.getElementById('hs-donut-fill');
    const donutValue = document.getElementById('hs-donut-value');
    const completedCount = document.getElementById('hs-completed-count');

    const pct = stats.completionRate;
    const offset = circumference - (pct / 100) * circumference;
    fill.style.strokeDasharray = circumference;
    fill.style.strokeDashoffset = offset;
    fill.style.stroke = getScoreColor(pct);
    donutValue.textContent = `${pct}%`;
    completedCount.textContent = `${stats.totalCompleted} of ${stats.totalDays} days`;

    // 30-day trend chart
    this.renderTrendChart(last30, habit);

    // Weekly breakdown chart
    this.renderWeeklyBreakdownChart(weeklyBreakdown);
  },

  renderTrendChart(last30, habit) {
    const ctx = document.getElementById('habit-trend-chart');
    if (!ctx) return;

    if (this.trendChart) this.trendChart.destroy();

    const labels = last30.map(d => d.label);
    const isScale = habit.scoringType === 'scale';

    let dataValues, gradient;

    if (isScale) {
      dataValues = last30.map(d => d.hasData ? d.score : null);
      gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 250);
      gradient.addColorStop(0, 'rgba(124, 110, 240, 0.25)');
      gradient.addColorStop(1, 'rgba(124, 110, 240, 0.0)');
    } else {
      dataValues = last30.map(d => d.hasData ? (d.completed ? 1 : 0) : null);
      gradient = ctx.getContext('2d').createLinearGradient(0, 0, 0, 250);
      gradient.addColorStop(0, 'rgba(0, 212, 170, 0.25)');
      gradient.addColorStop(1, 'rgba(0, 212, 170, 0.0)');
    }

    this.trendChart = new Chart(ctx, {
      type: isScale ? 'line' : 'bar',
      data: {
        labels,
        datasets: [{
          label: isScale ? 'Score' : 'Completed',
          data: dataValues,
          borderColor: isScale ? '#7c6ef0' : '#00d4aa',
          backgroundColor: isScale ? gradient : dataValues.map(v => v === 1 ? 'rgba(0, 212, 170, 0.6)' : v === 0 ? 'rgba(255, 92, 108, 0.3)' : 'rgba(85, 85, 110, 0.1)'),
          borderWidth: isScale ? 2.5 : 0,
          fill: isScale,
          tension: 0.4,
          pointRadius: isScale ? 3 : 0,
          pointHoverRadius: isScale ? 6 : 0,
          pointBackgroundColor: isScale ? '#7c6ef0' : undefined,
          borderRadius: isScale ? 0 : 4,
          barPercentage: 0.7,
          spanGaps: true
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
              label: (ctx) => {
                if (ctx.parsed.y === null) return 'No data';
                if (isScale) return `Score: ${ctx.parsed.y}/${habit.maxScore}`;
                return ctx.parsed.y === 1 ? '✅ Completed' : '❌ Missed';
              }
            }
          }
        },
        scales: {
          x: {
            grid: { display: false },
            ticks: { color: '#55556e', font: { size: 9 }, maxRotation: 60, autoSkip: true, maxTicksLimit: 10 }
          },
          y: {
            min: 0,
            max: isScale ? habit.maxScore : 1,
            grid: { color: 'rgba(255,255,255,0.03)', drawBorder: false },
            ticks: {
              color: '#55556e',
              font: { size: 11 },
              stepSize: isScale ? Math.ceil(habit.maxScore / 4) : 1,
              callback: (v) => isScale ? v : (v === 1 ? '✓' : '✕')
            }
          }
        }
      }
    });
  },

  renderWeeklyBreakdownChart(weeklyBreakdown) {
    const ctx = document.getElementById('habit-weekly-chart');
    if (!ctx) return;

    if (this.weeklyChart) this.weeklyChart.destroy();

    const labels = weeklyBreakdown.map(w => w.label);
    const values = weeklyBreakdown.map(w => w.rate);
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
          label: 'Completion Rate',
          data: values,
          backgroundColor: colors,
          borderRadius: 8,
          borderSkipped: false,
          barPercentage: 0.5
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
            padding: 12,
            cornerRadius: 8,
            displayColors: false,
            callbacks: {
              label: (ctx) => {
                const w = weeklyBreakdown[ctx.dataIndex];
                return `${w.completed}/${w.total} days (${ctx.parsed.y}%)`;
              }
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
              callback: v => v + '%',
              stepSize: 25
            }
          }
        }
      }
    });
  }
};

document.addEventListener('DOMContentLoaded', () => HabitStatsApp.init());
