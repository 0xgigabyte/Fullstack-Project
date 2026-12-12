const path = require('path');
require('dotenv').config({ path: path.resolve(__dirname, '../../.env') });
const mongoose = require('mongoose');
const { env } = require('../config/env');
const { connectDB } = require('../config/db');

const { initializeModels } = require('../config/databaseModels');

const isTransientAtlasError = (error) => /SSL routines|MongoNetworkError|Connection pool|ECONNRESET|server selection|Could not connect to any servers|MongooseServerSelectionError/i.test(String(error.message));

async function initializeDatabase() {
  if (!env.mongodbUri) throw new Error('MONGODB_URI is required');
  for (let attempt = 1; attempt <= 4; attempt += 1) {
    try {
      if (mongoose.connection.readyState !== 1) await connectDB(env.mongodbUri, env.mongodbDbName);
      if (mongoose.connection.readyState !== 1) throw new Error('MongoDB connection did not become ready');
      const report = await initializeModels();
      console.log(JSON.stringify({ database: mongoose.connection.name, collections: report }, null, 2));
      return;
    } catch (error) {
      if (!isTransientAtlasError(error) || attempt === 4) throw error;
      console.warn(`Database initialization attempt ${attempt} hit a transient Atlas connection error; retrying.`);
      if (mongoose.connection.readyState !== 0) {
        await Promise.race([mongoose.disconnect().catch(() => {}), new Promise((resolve) => setTimeout(resolve, 2000))]);
      }
      await new Promise((resolve) => setTimeout(resolve, 15000));
    }
  }
}

initializeDatabase()
  .catch((error) => {
    console.error(`Database initialization failed: ${error.message}`);
    process.exitCode = 1;
  })
  .finally(async () => {
    if (mongoose.connection.readyState !== 0) {
      await Promise.race([
        mongoose.disconnect().catch(() => {}),
        new Promise((resolve) => setTimeout(resolve, 2500)),
      ]);
    }
    process.exit(process.exitCode || 0);
  });
