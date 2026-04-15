/* ===================================================
   LifeScore — Habit Management Module
   Handles habit card rendering and toggling
   =================================================== */

const HabitManager = {
  todayData: null,
  habits: [],

  // Render all habit cards
  renderHabits(todayData) {
    this.todayData = todayData;
    const grid = document.getElementById('habits-grid');
    if (!grid) return;

    grid.innerHTML = '';

    if (!todayData.entries || todayData.entries.length === 0) {
      grid.innerHTML = `
        <div class="card" style="grid-column:1/-1; text-align:center; padding:40px; color:var(--text-muted)">
          <p style="font-size:1.2rem;margin-bottom:8px">No habits yet</p>
          <p>Click "Add Habit" to get started!</p>
        </div>
      `;
      return;
    }

    todayData.entries.forEach((entry, index) => {
      const card = this.createHabitCard(entry, index);
      grid.appendChild(card);
    });
  },

  // Create a single habit card element
  createHabitCard(entry, index) {
    const card = document.createElement('div');
    card.className = `habit-card animate-in animate-delay-${Math.min(index + 1, 6)}`;
    if (entry.completed) card.classList.add('completed');
    card.dataset.habitId = entry.habitId;

    if (entry.scoringType === 'scale') {
      card.innerHTML = `
        <div class="habit-icon">${entry.habitIcon}</div>
        <div class="habit-info" style="flex:1">
          <div class="habit-name">${entry.habitName}</div>
          <div class="habit-status">${entry.completed ? `Score: ${entry.score}/${entry.maxScore}` : 'Not scored yet'}</div>
          <div class="habit-scale" style="margin-top:8px">
            <input type="range" class="habit-scale-input" min="0" max="${entry.maxScore}" value="${entry.score}"
                   data-habit-id="${entry.habitId}" data-max="${entry.maxScore}">
            <div class="habit-scale-value">${entry.score} / ${entry.maxScore}</div>
          </div>
        </div>
      `;

      // Scale slider event
      const slider = card.querySelector('.habit-scale-input');
      const valueLabel = card.querySelector('.habit-scale-value');

      slider.addEventListener('input', (e) => {
        const val = parseInt(e.target.value);
        valueLabel.textContent = `${val} / ${entry.maxScore}`;
      });

      slider.addEventListener('change', async (e) => {
        const val = parseInt(e.target.value);
        const completed = val > 0;

        card.classList.toggle('completed', completed);
        const statusEl = card.querySelector('.habit-status');
        statusEl.textContent = completed ? `Score: ${val}/${entry.maxScore}` : 'Not scored yet';

        if (completed && val >= entry.maxScore * 0.7) {
          const rect = card.getBoundingClientRect();
          spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2);
        }

        await this.updateHabitScore(entry.habitId, completed, val);
      });

      // Prevent card click from interfering with slider
      card.style.cursor = 'default';

    } else {
      // Boolean habit
      card.innerHTML = `
        <div class="habit-icon">${entry.habitIcon}</div>
        <div class="habit-info">
          <div class="habit-name">${entry.habitName}</div>
          <div class="habit-status">${entry.completed ? 'Completed ✓' : 'Not yet'}</div>
        </div>
        <label class="habit-toggle" onclick="event.stopPropagation()">
          <input type="checkbox" ${entry.completed ? 'checked' : ''} data-habit-id="${entry.habitId}">
          <div class="habit-toggle-slider"></div>
        </label>
      `;

      // Toggle event
      const checkbox = card.querySelector('input[type="checkbox"]');
      checkbox.addEventListener('change', async (e) => {
        const completed = e.target.checked;
        const score = completed ? entry.maxScore : 0;

        card.classList.toggle('completed', completed);
        const statusEl = card.querySelector('.habit-status');
        statusEl.textContent = completed ? 'Completed ✓' : 'Not yet';

        if (completed) {
          const rect = card.getBoundingClientRect();
          spawnParticles(rect.left + rect.width / 2, rect.top + rect.height / 2);
        }

        await this.updateHabitScore(entry.habitId, completed, score);
      });

      // Card click toggles the checkbox
      card.addEventListener('click', (e) => {
        if (e.target.closest('.habit-toggle')) return;
        checkbox.checked = !checkbox.checked;
        checkbox.dispatchEvent(new Event('change'));
      });
    }

    return card;
  },

  // Update a habit score on the server
  async updateHabitScore(habitId, completed, score) {
    try {
      const result = await API.updateToday([{ habitId, completed, score }]);

      // Update dashboard stats
      if (typeof DashboardApp !== 'undefined' && DashboardApp.updateStats) {
        DashboardApp.updateStats(result);
      }
    } catch (err) {
      Toast.error('Failed to save: ' + err.message);
    }
  }
};
