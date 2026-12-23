const os = require('os');
const mongoose = require('mongoose');
const { MongoMemoryServer } = require('mongodb-memory-server');

// Starts an in-memory MongoDB and connects mongoose to it.
//
// `runtimeAdapters` hands the driver its `os` module directly. Otherwise the driver loads it
// with a dynamic import(), which Jest only allows under --experimental-vm-modules; without it
// the driver sends an empty handshake and the connection fails ("Missing required
// sub-document 'driver'"). Passing it makes the tests work however Jest is started.
async function startTestDb() {
  const mongod = await MongoMemoryServer.create();
  try {
    await mongoose.connect(mongod.getUri(), { runtimeAdapters: { os } });
  } catch (err) {
    await mongod.stop();
    throw err;
  }
  return mongod;
}

// Always stops the memory server, even if disconnecting throws.
async function stopTestDb(mongod) {
  try {
    await mongoose.disconnect();
  } finally {
    if (mongod) await mongod.stop();
  }
}

module.exports = { startTestDb, stopTestDb };
