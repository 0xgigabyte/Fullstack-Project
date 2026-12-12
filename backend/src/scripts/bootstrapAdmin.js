const path = require('path');
const dotenv = require('dotenv');
const bcrypt = require('bcryptjs');
const mongoose = require('mongoose');

dotenv.config({ path: path.resolve(__dirname, '../../.env') });

const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { env } = require('../config/env');
const { connectDB } = require('../config/db');

const runBootstrap = async () => {
  const mongodbUri = process.env.MONGODB_URI;
  const name = (process.env.BOOTSTRAP_ADMIN_NAME || '').trim();
  const email = (process.env.BOOTSTRAP_ADMIN_EMAIL || '').trim().toLowerCase();
  const password = process.env.BOOTSTRAP_ADMIN_PASSWORD || '';

  if (!mongodbUri) {
    throw new Error('MONGODB_URI is required in backend/.env');
  }
  if (!name || !email || !password) {
    throw new Error(
      'BOOTSTRAP_ADMIN_NAME, BOOTSTRAP_ADMIN_EMAIL, and BOOTSTRAP_ADMIN_PASSWORD must be set in backend/.env'
    );
  }

  await connectDB(mongodbUri, env.mongodbDbName);

  const existingAdmin = await User.exists({ role: ROLES.ADMIN });
  if (existingAdmin) {
    // eslint-disable-next-line no-console
    console.log('Bootstrap aborted: an Admin user already exists.');
    return { created: false, reason: 'ADMIN_EXISTS' };
  }

  const emailInUse = await User.exists({ email });
  if (emailInUse) {
    throw new Error(`Cannot bootstrap Admin: email ${email} is already registered`);
  }

  const passwordHash = await bcrypt.hash(password, 10);
  const admin = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.ADMIN,
    isActive: true,
    mustChangePassword: true,
  });

  // eslint-disable-next-line no-console
  console.log(`Initial Admin created successfully (${admin.email})`);
  return { created: true, email: admin.email };
};

if (require.main === module) {
  runBootstrap()
    .then(async () => {
      await mongoose.disconnect();
      process.exit(0);
    })
    .catch(async (error) => {
      // eslint-disable-next-line no-console
      console.error('Admin bootstrap failed:', error.message);
      if (mongoose.connection.readyState !== 0) {
        await mongoose.disconnect();
      }
      process.exit(1);
    });
}

module.exports = { runBootstrap };
