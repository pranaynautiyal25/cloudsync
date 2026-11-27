const mongoose = require('mongoose');

// Connect to MongoDB using the address in .env
async function connectDatabase() {
  await mongoose.connect(process.env.MONGO_URI);
  console.log('Connected to MongoDB');
}

module.exports = connectDatabase;