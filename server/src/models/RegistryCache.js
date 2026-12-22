const mongoose = require('mongoose');

const registryCacheSchema = new mongoose.Schema({
  name: {
    type: String,
    required: [true, 'Package name is required'],
    unique: true,
    trim: true,
  },
  data: mongoose.Schema.Types.Mixed,
  // TTL index: MongoDB removes the document 6 hours after fetchedAt
  fetchedAt: {
    type: Date,
    default: Date.now,
    expires: 6 * 60 * 60,
  },
});

module.exports = mongoose.model('RegistryCache', registryCacheSchema);
