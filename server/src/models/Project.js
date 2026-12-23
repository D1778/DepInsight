const mongoose = require('mongoose');

// Names are compared case-insensitively ("MyApp" and "myapp" are the same name).
// Lookups by name must use this same collation to be able to use the index below.
const NAME_COLLATION = { locale: 'en', strength: 2 };

const projectSchema = new mongoose.Schema(
  {
    owner: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'User',
      required: [true, 'Project owner is required'],
      index: true,
    },
    name: {
      type: String,
      required: [true, 'Project name is required'],
      trim: true,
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

// One project name per user, regardless of case. Different users can reuse a name.
projectSchema.index({ owner: 1, name: 1 }, { unique: true, collation: NAME_COLLATION });

projectSchema.statics.nameCollation = NAME_COLLATION;

module.exports = mongoose.model('Project', projectSchema);
