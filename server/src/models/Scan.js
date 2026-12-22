const mongoose = require('mongoose');

const count = { type: Number, default: 0, min: 0 };

const summarySchema = new mongoose.Schema(
  {
    total: count,
    upToDate: count,
    patch: count,
    minor: count,
    major: count,
    deprecated: count,
    abandoned: count,
    notFound: count,
    skipped: count,
  },
  { _id: false }
);

const packageSchema = new mongoose.Schema(
  {
    name: { type: String, required: true, trim: true },
    type: { type: String, enum: ['dependency', 'devDependency'], default: 'dependency' },
    declaredRange: String,
    currentVersion: String,
    latestVersion: String,
    safeVersion: String,
    isBreaking: { type: Boolean, default: false },
    status: {
      type: String,
      enum: ['upToDate', 'patch', 'minor', 'major', 'deprecated', 'notFound', 'skipped'],
    },
    lastPublished: Date,
    activity: {
      type: String,
      enum: ['active', 'inactive', 'abandoned', 'unknown'],
      default: 'unknown',
    },
    license: String,
    licenseRisk: {
      type: String,
      enum: ['none', 'review', 'unknown'],
      default: 'unknown',
    },
    deprecatedMessage: String,
    packageScore: { type: Number, min: 0, max: 100 },
  },
  { _id: false }
);

const scanSchema = new mongoose.Schema(
  {
    project: {
      type: mongoose.Schema.Types.ObjectId,
      ref: 'Project',
      required: [true, 'Project is required'],
      index: true,
    },
    score: { type: Number, min: 0, max: 100, default: null },
    grade: { type: String, enum: ['A', 'B', 'C', 'D', 'E', 'F', null], default: null },
    summary: { type: summarySchema, default: () => ({}) },
    packages: { type: [packageSchema], default: [] },
  },
  { timestamps: true }
);

module.exports = mongoose.model('Scan', scanSchema);
