require('dotenv').config();

const { app } = require('./app');
const { connectDB } = require('./config/db');

const PORT = process.env.PORT || 5000;

async function start() {
  if (!process.env.JWT_SECRET) {
    console.error(
      'JWT_SECRET is not set. Add a long random string to server/.env (see .env.example) and restart.'
    );
    process.exit(1);
  }

  await connectDB();
  app.listen(PORT, () => {
    console.log(`Server listening on port ${PORT}`);
  });
}

start();
