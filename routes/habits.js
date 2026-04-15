const express = require('express');
const router = express.Router();
const protect = require('../middleware/auth');
const {
  getHabits,
  getAllHabits,
  createHabit,
  updateHabit,
  deleteHabit,
  reorderHabits
} = require('../controllers/habitController');

router.use(protect); // All routes require auth

router.get('/', getHabits);
router.get('/all', getAllHabits);
router.post('/', createHabit);
router.put('/reorder', reorderHabits);
router.put('/:id', updateHabit);
router.delete('/:id', deleteHabit);

module.exports = router;
