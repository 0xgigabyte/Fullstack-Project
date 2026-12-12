const http = require('http');
const mongoose = require('mongoose');
const app = require('./app');
const { env, extractDbNameFromUri, validateRequiredEnv } = require('./config/env');
const { connectDB } = require('./config/db');
const { initializeModels } = require('./config/databaseModels');

const safeDatabaseError = (error) => String(error.message).replace(/mongodb(?:\+srv)?:\/\/[^@\s]+@/gi, 'mongodb://[redacted]@');

const startServer = async () => {
  try {
    validateRequiredEnv();
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error('Configuration error:', error.message);
    process.exit(1);
  }

  if (!extractDbNameFromUri(env.mongodbUri)) {
    // eslint-disable-next-line no-console
    console.warn(
      `Notice: MONGODB_URI path is empty; defaulting database name to "${env.mongodbDbName}".`
    );
  }

  const server = http.createServer(app);
  let reconnectTimer = null;
  let reconnecting = false;
  server.listen(env.port, () => {
    // eslint-disable-next-line no-console
    console.log(`MarketPulse API listening on port ${env.port} (${env.nodeEnv})`);
  });

  try {
    await connectDB(env.mongodbUri, env.mongodbDbName);
    const initializedCollections = await initializeModels();
    // eslint-disable-next-line no-console
    console.log(`Connected to MongoDB Atlas (database: ${mongoose.connection.name})`);
    // eslint-disable-next-line no-console
    console.log(`Database schema ready (${initializedCollections.length} collections).`);
  } catch (error) {
    // eslint-disable-next-line no-console
    console.error(`MongoDB Atlas connection failed (${error.name}): ${safeDatabaseError(error)}`);
    // eslint-disable-next-line no-console
    console.error('Server remains up in degraded mode; /api/health reports database: disconnected.');
    if (mongoose.connection.readyState !== 0) await mongoose.disconnect().catch(() => {});
    reconnectTimer = setInterval(async () => {
      if (reconnecting || mongoose.connection.readyState !== 0) return;
      reconnecting = true;
      try {
        await connectDB(env.mongodbUri, env.mongodbDbName);
        const initializedCollections = await initializeModels();
        // eslint-disable-next-line no-console
        console.log(`MongoDB Atlas reconnected (database: ${mongoose.connection.name}; ${initializedCollections.length} collections initialized)`);
        clearInterval(reconnectTimer);
      } catch (retryError) {
        // eslint-disable-next-line no-console
        console.error(`MongoDB reconnect attempt failed (${retryError.name}): ${safeDatabaseError(retryError)}`);
      } finally {
        reconnecting = false;
      }
    }, 15000);
    reconnectTimer.unref();
  }

  const shutdown = async () => {
    if (reconnectTimer) clearInterval(reconnectTimer);
    server.close(async () => {
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      process.exit(0);
    });
  };

  process.on('SIGINT', shutdown);
  process.on('SIGTERM', shutdown);
};

startServer();
