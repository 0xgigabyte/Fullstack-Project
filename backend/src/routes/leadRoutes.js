const express = require('express');
const leadController = require('../controllers/leadController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');
const { ROLES } = require('../constants/roles');
const {
  listLeadsQuerySchema,
  createLeadSchema,
  updateLeadSchema,
  updateLeadStatusSchema,
  assignLeadSchema,
  addLeadNoteSchema,
} = require('../validators/leadValidator');

const router = express.Router();

router.use(authenticate);

router.get(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(listLeadsQuerySchema, 'query'),
  leadController.listLeads
);

router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(createLeadSchema),
  leadController.createLead
);

router.get(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  leadController.getLeadById
);

router.put(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(updateLeadSchema),
  leadController.updateLead
);

router.patch(
  '/:id/status',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(updateLeadStatusSchema),
  leadController.updateLeadStatus
);

router.patch(
  '/:id/assign',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  validateRequest(assignLeadSchema),
  leadController.assignLead
);

router.post(
  '/:id/notes',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(addLeadNoteSchema),
  leadController.addLeadNote
);

router.delete(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  leadController.archiveLead
);

module.exports = router;
