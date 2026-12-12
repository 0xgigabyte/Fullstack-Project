const express = require('express');
const userController = require('../controllers/userController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');
const { ROLES } = require('../constants/roles');
const {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
} = require('../validators/userValidator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  validateRequest(listUsersQuerySchema, 'query'),
  userController.listUsers
);

router.post(
  '/',
  authorizeRoles(ROLES.ADMIN),
  validateRequest(createUserSchema),
  userController.createUser
);

router.get(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  userController.getUserById
);

router.put(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN),
  validateRequest(updateUserSchema),
  userController.updateUser
);

router.delete(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN),
  userController.deactivateUser
);

module.exports = router;
