const mongoose = require('mongoose');

const entrySchema = new mongoose.Schema({
  habitId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'Habit',
    required: true
  },
  completed: {
    type: Boolean,
    default: false
  },
  score: {
    type: Number,
    default: 0,
    min: 0,
    max: 10
  }
}, { _id: false });

const dailyLogSchema = new mongoose.Schema({
  userId: {
    type: mongoose.Schema.Types.ObjectId,
    ref: 'User',
    required: true
  },
  date: {
    type: String, // YYYY-MM-DD format for easy querying
    required: true
  },
  entries: [entrySchema],
  totalScore: {
    type: Number,
    default: 0
  },
  maxPossibleScore: {
    type: Number,
    default: 0
  },
  notes: {
    type: String,
    maxlength: 500,
    default: ''
  }
}, {
  timestamps: true,
  toJSON: { virtuals: true },
  toObject: { virtuals: true }
});

// Virtual for percentage
dailyLogSchema.virtual('percentage').get(function() {
  if (this.maxPossibleScore === 0) return 0;
  return Math.round((this.totalScore / this.maxPossibleScore) * 100);
});

// Compound unique index
dailyLogSchema.index({ userId: 1, date: 1 }, { unique: true });

// Calculate scores before saving
dailyLogSchema.pre('save', function(next) {
  this.totalScore = this.entries.reduce((sum, entry) => sum + entry.score, 0);
  next();
});

module.exports = mongoose.model('DailyLog', dailyLogSchema);
