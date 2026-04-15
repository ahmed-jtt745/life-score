const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const {
  getToday,
  updateToday,
  getRange,
  getWeeklyStats,
  getMonthlyStats,
  getStreak,
  getWeeklySummary,
  getHabitStats
} = require('../controllers/logController');

router.use(protect); // All routes require auth

router.get('/today', getToday);
router.put('/today', updateToday);
router.get('/range', getRange);
router.get('/stats/weekly', getWeeklyStats);
router.get('/stats/monthly', getMonthlyStats);
router.get('/streak', getStreak);
router.get('/summary', getWeeklySummary);
router.get('/habit/:habitId/stats', getHabitStats);

module.exports = router;
