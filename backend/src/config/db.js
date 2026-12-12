const mongoose = require('mongoose');

let lastDbError = null;

mongoose.connection.on('connected', () => {
  lastDbError = null;
});

mongoose.connection.on('error', (err) => {
  lastDbError = err ? `${err.name}: ${err.message}` : 'Database connection error';
});

mongoose.connection.on('disconnected', () => {
  if (!lastDbError) {
    lastDbError = 'Disconnected from MongoDB Atlas';
  }
});

const connectDB = async (uri, dbName = 'marketpulse') => {
  if (!uri) {
    throw new Error('MONGODB_URI is required to connect to MongoDB Atlas');
  }
  try {
    const conn = await mongoose.connect(uri, {
      dbName,
      serverSelectionTimeoutMS: 8000,
      autoIndex: false,
    });
    lastDbError = null;
    return conn;
  } catch (err) {
    lastDbError = err ? `${err.name}: ${err.message}` : 'Database connection failed';
    throw err;
  }
};

const getDatabaseStatus = () => {
  return mongoose.connection.readyState === 1 ? 'connected' : 'disconnected';
};

const getDatabaseMeta = () => ({
  status: getDatabaseStatus(),
  name: mongoose.connection.readyState === 1 ? mongoose.connection.name : null,
  lastError: getDatabaseStatus() === 'connected' ? null : lastDbError,
});

module.exports = {
  connectDB,
  getDatabaseStatus,
  getDatabaseMeta,
};
