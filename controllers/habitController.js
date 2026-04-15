const Habit = require('../models/Habit');

// GET /api/habits
exports.getHabits = async (req, res) => {
  try {
    const habits = await Habit.find({ userId: req.user._id, isActive: true })
      .sort({ order: 1 });
    res.json(habits);
  } catch (err) {
    console.error('Get habits error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// GET /api/habits/all (including inactive)
exports.getAllHabits = async (req, res) => {
  try {
    const habits = await Habit.find({ userId: req.user._id })
      .sort({ order: 1 });
    res.json(habits);
  } catch (err) {
    console.error('Get all habits error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// POST /api/habits
exports.createHabit = async (req, res) => {
  try {
    const { name, icon, scoringType, maxScore } = req.body;

    if (!name) {
      return res.status(400).json({ message: 'Habit name is required' });
    }

    // Get the next order number
    const lastHabit = await Habit.findOne({ userId: req.user._id })
      .sort({ order: -1 });
    const order = lastHabit ? lastHabit.order + 1 : 0;

    const habit = await Habit.create({
      userId: req.user._id,
      name,
      icon: icon || '✅',
      scoringType: scoringType || 'boolean',
      maxScore: scoringType === 'scale' ? (maxScore || 10) : 1,
      order
    });

    res.status(201).json(habit);
  } catch (err) {
    console.error('Create habit error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/habits/:id
exports.updateHabit = async (req, res) => {
  try {
    const { name, icon, scoringType, maxScore, isActive } = req.body;

    const habit = await Habit.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    if (name !== undefined) habit.name = name;
    if (icon !== undefined) habit.icon = icon;
    if (scoringType !== undefined) habit.scoringType = scoringType;
    if (maxScore !== undefined) habit.maxScore = maxScore;
    if (isActive !== undefined) habit.isActive = isActive;

    await habit.save();
    res.json(habit);
  } catch (err) {
    console.error('Update habit error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// DELETE /api/habits/:id (soft delete)
exports.deleteHabit = async (req, res) => {
  try {
    const habit = await Habit.findOne({
      _id: req.params.id,
      userId: req.user._id
    });

    if (!habit) {
      return res.status(404).json({ message: 'Habit not found' });
    }

    habit.isActive = false;
    await habit.save();

    res.json({ message: 'Habit deactivated', habit });
  } catch (err) {
    console.error('Delete habit error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};

// PUT /api/habits/reorder
exports.reorderHabits = async (req, res) => {
  try {
    const { habitIds } = req.body; // Array of habit IDs in new order

    if (!habitIds || !Array.isArray(habitIds)) {
      return res.status(400).json({ message: 'habitIds array is required' });
    }

    const updates = habitIds.map((id, index) =>
      Habit.findOneAndUpdate(
        { _id: id, userId: req.user._id },
        { order: index }
      )
    );

    await Promise.all(updates);
    res.json({ message: 'Habits reordered successfully' });
  } catch (err) {
    console.error('Reorder habits error:', err);
    res.status(500).json({ message: 'Server error' });
  }
};
