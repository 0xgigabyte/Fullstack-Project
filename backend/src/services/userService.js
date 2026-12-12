const bcrypt = require('bcryptjs');
const User = require('../models/User');
const { ROLES } = require('../constants/roles');
const { SALT_ROUNDS, sanitizeUser } = require('./authService');
const AppError = require('../utils/AppError');

const escapeRegex = (str) => str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');

const validateManagerAssignment = async (managerId, targetRole, targetUserId = null) => {
  if (!managerId) return null;

  if (targetUserId && managerId.toString() === targetUserId.toString()) {
    throw new AppError(400, 'VALIDATION_ERROR', 'A user cannot be their own manager');
  }

  if (targetRole !== ROLES.SALES_REPRESENTATIVE) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'Only Sales Representative accounts can be assigned a Sales Manager'
    );
  }

  const manager = await User.findById(managerId);
  if (!manager || !manager.isActive || manager.role !== ROLES.SALES_MANAGER) {
    throw new AppError(
      400,
      'VALIDATION_ERROR',
      'managerId must reference an active Sales Manager'
    );
  }
  return manager._id;
};

const listUsers = async (query, actor) => {
  const { page = 1, limit = 20, search = '', role, isActive, managerId, scope } = query;
  const filter = {};

  if (actor.role === ROLES.SALES_MANAGER) {
    // Sales Managers only view Sales Representatives (own managed team by default, or all active reps if scope=reps).
    filter.role = ROLES.SALES_REPRESENTATIVE;
    if (scope === 'reps') {
      filter.isActive = true;
    } else {
      filter.managerId = actor._id;
    }
  } else {
    if (role) filter.role = role;
    if (isActive !== undefined) filter.isActive = isActive;
    if (managerId) filter.managerId = managerId;
  }

  if (actor.role === ROLES.SALES_MANAGER && isActive !== undefined && scope !== 'reps') {
    filter.isActive = isActive;
  }

  if (search) {
    const safeRegex = new RegExp(escapeRegex(search), 'i');
    filter.$or = [{ name: safeRegex }, { email: safeRegex }];
  }

  const skip = (page - 1) * limit;
  const [users, total] = await Promise.all([
    User.find(filter)
      .populate('managerId', 'name email')
      .sort({ createdAt: -1 })
      .skip(skip)
      .limit(limit),
    User.countDocuments(filter),
  ]);

  const totalPages = Math.ceil(total / limit) || 1;
  return {
    users: users.map(sanitizeUser),
    pagination: {
      page,
      limit,
      total,
      totalPages,
      hasNextPage: page < totalPages,
      hasPrevPage: page > 1,
    },
  };
};

const createUser = async ({ name, email, password, role, managerId, isActive }, actor = null) => {
  const existing = await User.findOne({ email });
  if (existing) {
    throw new AppError(409, 'CONFLICT', 'An account with this email already exists');
  }

  const resolvedManagerId = await validateManagerAssignment(managerId, role);
  const passwordHash = await bcrypt.hash(password, SALT_ROUNDS);

  const created = await User.create({
    name,
    email,
    passwordHash,
    role,
    managerId: resolvedManagerId,
    createdBy: actor?._id || null,
    isActive: isActive !== undefined ? isActive : true,
  });

  const populated = await User.findById(created._id).populate('managerId', 'name email');
  return sanitizeUser(populated);
};

const getUserById = async (targetUserId, actor) => {
  const user = await User.findById(targetUserId).populate('managerId', 'name email role');
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  if (actor.role === ROLES.SALES_MANAGER) {
    const isManagedRep =
      user.role === ROLES.SALES_REPRESENTATIVE &&
      user.managerId &&
      user.managerId._id.toString() === actor._id.toString();
    if (!isManagedRep) {
      throw new AppError(403, 'FORBIDDEN', 'You can only view Sales Representatives in your team');
    }
  }

  return sanitizeUser(user);
};

const updateUser = async (targetUserId, updates, actorId) => {
  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  const isSelf = user._id.toString() === actorId.toString();
  if (isSelf) {
    if (updates.isActive === false) {
      throw new AppError(409, 'CONFLICT', 'You cannot deactivate your own Admin account');
    }
    if (updates.role && updates.role !== ROLES.ADMIN) {
      throw new AppError(409, 'CONFLICT', 'You cannot remove your own Admin role');
    }
  }

  if (updates.email && updates.email !== user.email) {
    const emailTaken = await User.findOne({ email: updates.email, _id: { $ne: targetUserId } });
    if (emailTaken) {
      throw new AppError(409, 'CONFLICT', 'Email address is already in use');
    }
    user.email = updates.email;
  }

  const nextRole = updates.role !== undefined ? updates.role : user.role;
  if (updates.managerId !== undefined) {
    user.managerId = await validateManagerAssignment(updates.managerId, nextRole, user._id);
  } else if (updates.role !== undefined && nextRole !== ROLES.SALES_REPRESENTATIVE) {
    // Clear managerId if user is promoted/moved out of Sales Representative role.
    user.managerId = null;
  }

  if (updates.name !== undefined) user.name = updates.name;
  if (updates.role !== undefined) user.role = updates.role;
  if (updates.isActive !== undefined) user.isActive = updates.isActive;

  await user.save();
  const populated = await User.findById(user._id).populate('managerId', 'name email');
  return sanitizeUser(populated);
};

const deactivateUser = async (targetUserId, actorId) => {
  if (targetUserId.toString() === actorId.toString()) {
    throw new AppError(409, 'CONFLICT', 'You cannot deactivate your own Admin account');
  }

  const user = await User.findById(targetUserId);
  if (!user) {
    throw new AppError(404, 'NOT_FOUND', 'User not found');
  }

  user.isActive = false;
  await user.save();

  return { _id: user._id, isActive: user.isActive };
};

module.exports = {
  listUsers,
  createUser,
  getUserById,
  updateUser,
  deactivateUser,
};
