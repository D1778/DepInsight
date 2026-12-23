const mongoose = require('mongoose');
const Project = require('../models/Project');

async function connectDB() {
  try {
    await mongoose.connect(process.env.MONGODB_URI);
    console.log('MongoDB connected');
  } catch (err) {
    console.error('MongoDB connection failed:', err.message);
    process.exit(1);
  }

  // Mongoose never drops indexes on its own. Without this, a database created before
  // authentication keeps the old global unique index on `name`, which would stop two
  // users from having a project with the same name.
  try {
    await Project.syncIndexes();
  } catch (err) {
    console.error('Could not update Project indexes:', err.message);
    process.exit(1);
  }
}

module.exports = { connectDB };
