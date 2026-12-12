const express = require('express');
const companyController = require('../controllers/companyController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');
const { ROLES } = require('../constants/roles');
const {
  listCompaniesQuerySchema,
  companyDetailQuerySchema,
  createCompanySchema,
  updateCompanySchema,
  assignCompanySchema,
} = require('../validators/companyValidator');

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
  validateRequest(listCompaniesQuerySchema, 'query'),
  companyController.listCompanies
);

router.post(
  '/',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.MARKETING_MANAGER),
  validateRequest(createCompanySchema),
  companyController.createCompany
);

router.get(
  '/:id/intent',
  validateObjectId('id'),
  authorizeRoles(
    ROLES.ADMIN,
    ROLES.SALES_MANAGER,
    ROLES.SALES_REPRESENTATIVE,
    ROLES.MARKETING_MANAGER
  ),
  companyController.getCompanyIntent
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
  validateRequest(companyDetailQuerySchema, 'query'),
  companyController.getCompanyById
);

router.put(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  validateRequest(updateCompanySchema),
  companyController.updateCompany
);

router.patch(
  '/:id/assign',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  validateRequest(assignCompanySchema),
  companyController.assignCompany
);

router.delete(
  '/:id',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN),
  companyController.archiveCompany
);

module.exports = router;
