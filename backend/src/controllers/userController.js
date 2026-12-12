const userService = require('../services/userService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listUsers = asyncHandler(async (req, res) => {
  const { users, pagination } = await userService.listUsers(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: users,
    meta: { pagination },
  });
});

const createUser = asyncHandler(async (req, res) => {
  const user = await userService.createUser(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'User created successfully',
    data: user,
  });
});

const getUserById = asyncHandler(async (req, res) => {
  const user = await userService.getUserById(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: user,
  });
});

const updateUser = asyncHandler(async (req, res) => {
  const user = await userService.updateUser(req.params.id, req.body, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User updated successfully',
    data: user,
  });
});

const deactivateUser = asyncHandler(async (req, res) => {
  const result = await userService.deactivateUser(req.params.id, req.user._id);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'User deactivated',
    data: result,
  });
});

module.exports = {
  listUsers,
  createUser,
  getUserById,
  updateUser,
  deactivateUser,
};
