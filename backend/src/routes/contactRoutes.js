const express = require('express');
const contactController = require('../controllers/contactController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');
const { ROLES } = require('../constants/roles');
const {
  listContactsQuerySchema,
  createContactSchema,
  updateContactSchema,
} = require('../validators/contactValidator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(
    ROLES.ADMIN,
    ROLES.SALES_MANAGER,
    ROLES.SALES_REPRESENTATIVE,
    ROLES.MARKETING_MANAGER
  ),
  validateRequest(listContactsQuerySchema, 'query'),
  contactController.listContacts
);

router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(createContactSchema),
  contactController.createContact
);

router.get(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(
    ROLES.ADMIN,
    ROLES.SALES_MANAGER,
    ROLES.SALES_REPRESENTATIVE,
    ROLES.MARKETING_MANAGER
  ),
  contactController.getContactById
);

router.put(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(updateContactSchema),
  contactController.updateContact
);

router.delete(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  contactController.archiveContact
);

module.exports = router;
