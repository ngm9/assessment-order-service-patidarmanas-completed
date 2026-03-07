const mongoose = require('mongoose');

mongoose.set('strictQuery', false);

const uri = 'mongodb://ut_user:ut_password@mongo:27017/utkrusht?authSource=admin';

async function connect() {
  try {
    await mongoose.connect(uri, {
      autoIndex: true,
      maxPoolSize: 10
    });
    console.log('Connected to MongoDB');
  } catch (err) {
    console.error('MongoDB connection error:', err.message);
  }
}

connect();

module.exports = mongoose;
