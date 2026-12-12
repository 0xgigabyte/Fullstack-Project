const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');

const SALT_ROUNDS = 10;

const signAccessToken = (user) => {
  return jwt.sign(
    { sub: user._id.toString(), role: user.role },
    env.jwtSecret,
    { expiresIn: env.jwtExpiresIn }
  );
};

const sanitizeUser = (userDoc) => {
  if (!userDoc) return null;
  const obj = typeof userDoc.toObject === 'function' ? userDoc.toObject() : { ...userDoc };
  delete obj.passwordHash;
  delete obj.__v;
  return obj;
};

const register = async ({ name, email, password }) => {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
  }

  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);
  // Public registration is strictly locked to the lowest-privilege role.
  const user = await User.create({
    name,
    email,
    passwordHash,
    role: ROLES.SALES_REPRESENTATIVE,
    managerId: null,
    isActive: true,
  });

  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
};

const login = async ({ email, password }) => {
  const user = await User.findOne({ email }).select('+passwordHash');
  if (!user) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  if (!user.isActive) {
    throw new AppError(401, 'UNAUTHORIZED', 'Your account has been deactivated');
  }

  const passwordMatches = await bcrypt.compare(password, user.passwordHash);
  if (!passwordMatches) {
    throw new AppError(401, 'UNAUTHORIZED', 'Invalid email or password');
  }

  user.lastLoginAt = new Date();
  await user.save();

  const token = signAccessToken(user);
  return { token, user: sanitizeUser(user) };
};

const getMe = async (userId) => {
  const user = await User.findById(userId).populate('managerId', 'name email role');
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }
  return sanitizeUser(user);
};

const updateProfile = async (userId, updates) => {
  const user = await User.findById(userId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (updates.email && updates.email !== user.email) {
    const emailTaken = await User.findOne({ email: updates.email, _id: { $ne: userId } });
    if (emailTaken) {
      throw new AppError(409, 'CONFLICT', 'Email address is already in use');
    }
    user.email = updates.email;
  }

  if (updates.name !== undefined) {
    user.name = updates.name;
  }

  await user.save();
  const populated = await User.findById(user._id).populate('managerId', 'name email role');
  return sanitizeUser(populated);
};

const changePassword = async (userId, { currentPassword, newPassword }) => {
  if (currentPassword === newPassword) {
    throw new AppError(400, 'VALIDATION_ERROR', 'New password must differ from current password');
  }

  const user = await User.findById(userId).select('+passwordHash');
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const isValid = await bcrypt.compare(currentPassword, user.passwordHash);
  if (!isValid) {
    throw new AppError(401, 'UNAUTHORIZED', 'Current password is incorrect');
  }

  user.passwordHash = await bcrypt.hash(newPassword, SALT_ROUNDS);
  user.mustChangePassword = false;
  await user.save();
};

module.exports = {
  SALT_ROUNDS,
  signAccessToken,
  sanitizeUser,
  register,
  login,
  getMe,
  updateProfile,
  changePassword,
};
