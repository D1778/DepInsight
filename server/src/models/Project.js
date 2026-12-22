const mongoose = require('mongoose');

const projectSchema = new mongoose.Schema(
  {
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
      unique: true,
      minlength: [2, 'Project name must be at least 2 characters'],
      maxlength: [60, 'Project name must be at most 60 characters'],
    },
    source: {
      type: String,
      enum: ['paste', 'upload', 'github'],
    },
    repoUrl: {
      type: String,
      trim: true,
    },
    latestScore: {
      type: Number,
      min: 0,
      max: 100,
    },
    latestGrade: {
      type: String,
      enum: ['A', 'B', 'C', 'D', 'E', 'F'],
    },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Project', projectSchema);
