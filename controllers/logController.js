const DailyLog = require('../models/DailyLog');
const Habit = require('../models/Habit');

// Helper to get today's date in YYYY-MM-DD
const getToday = () => {
  const now = new Date();
  return now.toISOString().split('T')[0];
};

// Helper to get date string
const toDateStr = (date) => {
  return new Date(date).toISOString().split('T')[0];
};

// GET /api/logs/today
exports.getToday = async (req, res) => {
  try {
    const today = getToday();
    let log = await DailyLog.findOne({ userId: req.user._id, date: today });

    // If no log exists, create one with all active habits
    if (!log) {
      const habits = await Habit.find({ userId: req.user._id, isActive: true }).sort({ order: 1 });
      const maxPossibleScore = habits.reduce((sum, h) => sum + h.maxScore, 0);

      log = await DailyLog.create({
        userId: req.user._id,
        date: today,
        entries: habits.map(h => ({
          habitId: h._id,
          completed: false,
          score: 0
        })),
        maxPossibleScore
      });
    }

    // Sync: add any new active habits that are missing from today's log
    const activeHabits = await Habit.find({ userId: req.user._id, isActive: true }).sort({ order: 1 });
    const existingHabitIds = new Set(log.entries.map(e => e.habitId.toString()));
    let needsSave = false;

    for (const habit of activeHabits) {
      if (!existingHabitIds.has(habit._id.toString())) {
        log.entries.push({
          habitId: habit._id,
          completed: false,
          score: 0
        });
        needsSave = true;
      }
    }

    if (needsSave) {
      // Recalculate maxPossibleScore with all active habits
      log.maxPossibleScore = activeHabits.reduce((sum, h) => sum + h.maxScore, 0);
      await log.save();
    }

    // Populate habit details alongside entries
    const habits = await Habit.find({ userId: req.user._id }).lean();
    const habitMap = {};
    habits.forEach(h => { habitMap[h._id.toString()] = h; });

    const enrichedEntries = log.entries.map(entry => {
      const habit = habitMap[entry.habitId.toString()];
      return {
        habitId: entry.habitId,
        completed: entry.completed,
        score: entry.score,
        habitName: habit ? habit.name : 'Unknown',
        habitIcon: habit ? habit.icon : '❓',
        scoringType: habit ? habit.scoringType : 'boolean',
        maxScore: habit ? habit.maxScore : 1,
        isActive: habit ? habit.isActive : false
      };
    }).filter(e => e.isActive);

    res.json({
      _id: log._id,
      date: log.date,
      entries: enrichedEntries,
      totalScore: log.totalScore,
      maxPossibleScore: log.maxPossibleScore,
      percentage: log.percentage,
      notes: log.notes
    });
  } catch (err) {
    console.error('Get today error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/logs/today
exports.updateToday = async (req, res) => {
  try {
    const today = getToday();
    const { entries, notes } = req.body;

    let log = await DailyLog.findOne({ userId: req.user._id, date: today });

    if (!log) {
      return res.status(404).json({ message: 'No log found for today. GET /today first.' });
    }

    if (entries && Array.isArray(entries)) {
      // Update entries
      entries.forEach(update => {
        const existingEntry = log.entries.find(
          e => e.habitId.toString() === update.habitId
        );
        if (existingEntry) {
          existingEntry.completed = update.completed;
          existingEntry.score = update.score;
        }
      });

      // Recalculate max possible score
      const habits = await Habit.find({ userId: req.user._id, isActive: true });
      log.maxPossibleScore = habits.reduce((sum, h) => sum + h.maxScore, 0);
    }

    if (notes !== undefined) {
      log.notes = notes;
    }

    await log.save(); // pre-save hook recalculates totalScore

    res.json({
      _id: log._id,
      date: log.date,
      totalScore: log.totalScore,
      maxPossibleScore: log.maxPossibleScore,
      percentage: log.percentage,
      notes: log.notes
    });
  } catch (err) {
    console.error('Update today error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/range?start=YYYY-MM-DD&end=YYYY-MM-DD
exports.getRange = async (req, res) => {
  try {
    const { start, end } = req.query;

    if (!start || !end) {
      return res.status(400).json({ message: 'start and end query parameters are required' });
    }

    const logs = await DailyLog.find({
      userId: req.user._id,
      date: { $gte: start, $lte: end }
    }).sort({ date: 1 });

    res.json(logs);
  } catch (err) {
    console.error('Get range error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/stats/weekly
exports.getWeeklyStats = async (req, res) => {
  try {
    const today = new Date();
    const dayOfWeek = today.getDay(); // 0 = Sunday
    const monday = new Date(today);
    monday.setDate(today.getDate() - ((dayOfWeek + 6) % 7)); // Get Monday
    const sunday = new Date(monday);
    sunday.setDate(monday.getDate() + 6);

    const startStr = toDateStr(monday);
    const endStr = toDateStr(sunday);

    const logs = await DailyLog.find({
      userId: req.user._id,
      date: { $gte: startStr, $lte: endStr }
    }).sort({ date: 1 });

    // Build daily data for the week
    const dayNames = ['Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat', 'Sun'];
    const weekData = [];

    for (let i = 0; i < 7; i++) {
      const d = new Date(monday);
      d.setDate(monday.getDate() + i);
      const dateStr = toDateStr(d);
      const log = logs.find(l => l.date === dateStr);

      weekData.push({
        day: dayNames[i],
        date: dateStr,
        percentage: log ? log.percentage : 0,
        totalScore: log ? log.totalScore : 0,
        maxPossibleScore: log ? log.maxPossibleScore : 0,
        hasData: !!log
      });
    }

    const loggedDays = logs.filter(l => l.maxPossibleScore > 0);
    const weeklyAverage = loggedDays.length > 0
      ? Math.round(loggedDays.reduce((sum, l) => sum + l.percentage, 0) / loggedDays.length)
      : 0;

    res.json({ weekData, weeklyAverage, startDate: startStr, endDate: endStr });
  } catch (err) {
    console.error('Weekly stats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/stats/monthly
exports.getMonthlyStats = async (req, res) => {
  try {
    const now = new Date();
    const year = req.query.year || now.getFullYear();
    const month = req.query.month || now.getMonth(); // 0-indexed

    const startDate = new Date(year, month, 1);
    const endDate = new Date(year, parseInt(month) + 1, 0);

    const startStr = toDateStr(startDate);
    const endStr = toDateStr(endDate);

    const logs = await DailyLog.find({
      userId: req.user._id,
      date: { $gte: startStr, $lte: endStr }
    }).sort({ date: 1 });

    const loggedDays = logs.filter(l => l.maxPossibleScore > 0);
    const monthlyAverage = loggedDays.length > 0
      ? Math.round(loggedDays.reduce((sum, l) => sum + l.percentage, 0) / loggedDays.length)
      : 0;

    // Build calendar data
    const calendarData = [];
    const daysInMonth = endDate.getDate();

    for (let d = 1; d <= daysInMonth; d++) {
      const dateStr = `${year}-${String(parseInt(month) + 1).padStart(2, '0')}-${String(d).padStart(2, '0')}`;
      const log = logs.find(l => l.date === dateStr);

      calendarData.push({
        date: dateStr,
        day: d,
        percentage: log ? log.percentage : null,
        totalScore: log ? log.totalScore : 0,
        hasData: !!log
      });
    }

    res.json({
      monthlyAverage,
      totalDaysLogged: loggedDays.length,
      calendarData,
      year: parseInt(year),
      month: parseInt(month)
    });
  } catch (err) {
    console.error('Monthly stats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/streak
exports.getStreak = async (req, res) => {
  try {
    // Get all logs sorted by date descending
    const logs = await DailyLog.find({
      userId: req.user._id
    }).sort({ date: -1 }).lean();

    let currentStreak = 0;
    let bestStreak = 0;
    let tempStreak = 0;
    const today = getToday();

    // Calculate current streak (consecutive days with >= 70% from today backwards)
    const checkDate = new Date(today);

    for (let i = 0; i < 365; i++) {
      const dateStr = toDateStr(checkDate);
      const log = logs.find(l => l.date === dateStr);

      if (log && log.maxPossibleScore > 0) {
        const pct = Math.round((log.totalScore / log.maxPossibleScore) * 100);
        if (pct >= 70) {
          currentStreak++;
        } else {
          break;
        }
      } else if (dateStr === today) {
        // Today might not have a log yet, skip
        checkDate.setDate(checkDate.getDate() - 1);
        continue;
      } else {
        break;
      }
      checkDate.setDate(checkDate.getDate() - 1);
    }

    // Calculate best streak
    let sorted = logs.sort((a, b) => a.date.localeCompare(b.date));
    tempStreak = 0;

    for (let i = 0; i < sorted.length; i++) {
      const log = sorted[i];
      if (log.maxPossibleScore > 0) {
        const pct = Math.round((log.totalScore / log.maxPossibleScore) * 100);
        if (pct >= 70) {
          tempStreak++;
          bestStreak = Math.max(bestStreak, tempStreak);

          // Check if next day is consecutive
          if (i < sorted.length - 1) {
            const current = new Date(log.date);
            const next = new Date(sorted[i + 1].date);
            const diff = (next - current) / (1000 * 60 * 60 * 24);
            if (diff > 1) tempStreak = 0;
          }
        } else {
          tempStreak = 0;
        }
      }
    }

    bestStreak = Math.max(bestStreak, currentStreak);

    res.json({ currentStreak, bestStreak });
  } catch (err) {
    console.error('Streak error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/summary
exports.getWeeklySummary = async (req, res) => {
  try {
    const today = new Date();
    const dayOfWeek = today.getDay();

    // This week
    const thisMonday = new Date(today);
    thisMonday.setDate(today.getDate() - ((dayOfWeek + 6) % 7));

    // Last week
    const lastMonday = new Date(thisMonday);
    lastMonday.setDate(thisMonday.getDate() - 7);
    const lastSunday = new Date(lastMonday);
    lastSunday.setDate(lastMonday.getDate() + 6);

    const thisSunday = new Date(thisMonday);
    thisSunday.setDate(thisMonday.getDate() + 6);

    // Get logs for both weeks
    const thisWeekLogs = await DailyLog.find({
      userId: req.user._id,
      date: { $gte: toDateStr(thisMonday), $lte: toDateStr(thisSunday) }
    });

    const lastWeekLogs = await DailyLog.find({
      userId: req.user._id,
      date: { $gte: toDateStr(lastMonday), $lte: toDateStr(lastSunday) }
    });

    const calcAvg = (logs) => {
      const valid = logs.filter(l => l.maxPossibleScore > 0);
      if (valid.length === 0) return 0;
      return Math.round(valid.reduce((sum, l) =>
        sum + Math.round((l.totalScore / l.maxPossibleScore) * 100), 0
      ) / valid.length);
    };

    const thisWeekAvg = calcAvg(thisWeekLogs);
    const lastWeekAvg = calcAvg(lastWeekLogs);
    const diff = thisWeekAvg - lastWeekAvg;

    let insight = '';
    let trend = 'neutral';

    if (lastWeekLogs.length === 0) {
      insight = "Welcome! Start tracking to see weekly insights.";
    } else if (diff > 10) {
      insight = `🚀 Amazing! You're performing ${diff}% better than last week!`;
      trend = 'up';
    } else if (diff > 0) {
      insight = `📈 Nice! You're ${diff}% ahead of last week. Keep it up!`;
      trend = 'up';
    } else if (diff === 0) {
      insight = "📊 Consistent performance! Same as last week.";
      trend = 'neutral';
    } else if (diff > -10) {
      insight = `📉 Slightly down by ${Math.abs(diff)}% from last week. You got this!`;
      trend = 'down';
    } else {
      insight = `💪 Down ${Math.abs(diff)}% from last week. Time to bounce back!`;
      trend = 'down';
    }

    res.json({
      thisWeekAvg,
      lastWeekAvg,
      diff,
      trend,
      insight,
      thisWeekDays: thisWeekLogs.length,
      lastWeekDays: lastWeekLogs.length
    });
  } catch (err) {
    console.error('Summary error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/logs/habit/:habitId/stats
exports.getHabitStats = async (req, res) => {
  try {
    const { habitId } = req.params;
    const habit = await Habit.findOne({ _id: habitId, userId: req.user._id });

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    // Get all logs for this user
    const logs = await DailyLog.find({ userId: req.user._id })
      .sort({ date: 1 }).lean();

    // Extract this habit's data from each log
    const habitHistory = [];
    let totalCompleted = 0;
    let totalDays = 0;
    let currentStreak = 0;
    let bestStreak = 0;
    let tempStreak = 0;
    let totalScore = 0;
    let totalMaxScore = 0;

    logs.forEach(log => {
      const entry = log.entries.find(e => e.habitId.toString() === habitId);
      if (entry) {
        totalDays++;
        if (entry.completed) totalCompleted++;
        totalScore += entry.score;
        totalMaxScore += habit.maxScore;

        habitHistory.push({
          date: log.date,
          completed: entry.completed,
          score: entry.score,
          maxScore: habit.maxScore
        });
      }
    });

    // Calculate streak (from most recent backwards)
    const today = getToday();
    const sortedDesc = [...habitHistory].sort((a, b) => b.date.localeCompare(a.date));

    for (const entry of sortedDesc) {
      if (entry.completed) {
        currentStreak++;
      } else {
        break;
      }
    }

    // Calculate best streak
    const sortedAsc = [...habitHistory].sort((a, b) => a.date.localeCompare(b.date));
    tempStreak = 0;
    for (let i = 0; i < sortedAsc.length; i++) {
      if (sortedAsc[i].completed) {
        tempStreak++;
        bestStreak = Math.max(bestStreak, tempStreak);
        if (i < sortedAsc.length - 1) {
          const curr = new Date(sortedAsc[i].date);
          const next = new Date(sortedAsc[i + 1].date);
          const diff = (next - curr) / (1000 * 60 * 60 * 24);
          if (diff > 1) tempStreak = 0;
        }
      } else {
        tempStreak = 0;
      }
    }
    bestStreak = Math.max(bestStreak, currentStreak);

    // Last 30 days daily data
    const last30 = [];
    const startDate = new Date();
    startDate.setDate(startDate.getDate() - 29);

    for (let i = 0; i < 30; i++) {
      const d = new Date(startDate);
      d.setDate(startDate.getDate() + i);
      const dateStr = toDateStr(d);
      const entry = habitHistory.find(h => h.date === dateStr);

      last30.push({
        date: dateStr,
        label: d.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
        completed: entry ? entry.completed : false,
        score: entry ? entry.score : 0,
        maxScore: habit.maxScore,
        hasData: !!entry
      });
    }

    // Weekly breakdown (last 4 weeks)
    const weeklyBreakdown = [];
    for (let w = 3; w >= 0; w--) {
      const weekStart = new Date();
      weekStart.setDate(weekStart.getDate() - (w * 7 + 6));
      let weekCompleted = 0;
      let weekTotal = 0;

      for (let d = 0; d < 7; d++) {
        const day = new Date(weekStart);
        day.setDate(weekStart.getDate() + d);
        const dateStr = toDateStr(day);
        const entry = habitHistory.find(h => h.date === dateStr);
        if (entry) {
          weekTotal++;
          if (entry.completed) weekCompleted++;
        }
      }

      weeklyBreakdown.push({
        label: `Week ${4 - w}`,
        completed: weekCompleted,
        total: weekTotal,
        rate: weekTotal > 0 ? Math.round((weekCompleted / weekTotal) * 100) : 0
      });
    }

    const completionRate = totalDays > 0 ? Math.round((totalCompleted / totalDays) * 100) : 0;
    const avgScore = totalMaxScore > 0 ? Math.round((totalScore / totalMaxScore) * 100) : 0;

    res.json({
      habit: {
        _id: habit._id,
        name: habit.name,
        icon: habit.icon,
        scoringType: habit.scoringType,
        maxScore: habit.maxScore
      },
      stats: {
        totalDays,
        totalCompleted,
        completionRate,
        avgScore,
        currentStreak,
        bestStreak
      },
      last30,
      weeklyBreakdown
    });
  } catch (err) {
    console.error('Habit stats error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
