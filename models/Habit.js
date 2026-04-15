const mongoose = require('mongoose');

const habitSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true,
    index: true
  },
  name: {
    type: String,
    required: [true, 'Habit name is required'],
    trim: true,
    maxlength: 50
  },
  icon: {
    type: String,
    default: '✅'
  },
  scoringType: {
    type: String,
    enum: ['boolean', 'scale'],
    default: 'boolean'
  },
  maxScore: {
    type: Number,
    default: 1,
    min: 1,
    max: 10
  },
  isActive: {
    type: Boolean,
    default: true
  },
  order: {
    type: Number,
    default: 0
  }
}, {
  timestamps: true
});

// Compound index for efficient queries
habitSchema.index({ userId: 1, isActive: 1, order: 1 });

// Default habits to seed on user signup
habitSchema.statics.seedDefaults = async function(userId) {
  const defaults = [
    { name: 'Drink Water', icon: '💧', scoringType: 'boolean', maxScore: 1, order: 0 },
    { name: 'Exercise', icon: '🏋️', scoringType: 'boolean', maxScore: 1, order: 1 },
    { name: 'Study', icon: '📚', scoringType: 'scale', maxScore: 10, order: 2 },
    { name: 'No Junk Food', icon: '🥗', scoringType: 'boolean', maxScore: 1, order: 3 },
    { name: 'Sleep 8hrs', icon: '😴', scoringType: 'boolean', maxScore: 1, order: 4 },
    { name: 'Read', icon: '📖', scoringType: 'boolean', maxScore: 1, order: 5 }
  ];

  const habits = defaults.map(h => ({ ...h, userId }));
  return await this.insertMany(habits);
};

module.exports = mongoose.model('Habit', habitSchema);
