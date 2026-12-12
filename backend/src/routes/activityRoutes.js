const express = require('express');
const activityController = require('../controllers/activityController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const validateRequest = require('../middleware/validateRequest');
const validateObjectId = require('../middleware/validateObjectId');
const { trackingRateLimiter } = require('../middleware/rateLimiter');
const { env } = require('../config/env');
const AppError = require('../utils/AppError');
const { ROLES } = require('../constants/roles');
const {
  ingestActivitySchema,
  listActivitiesQuerySchema,
  associateVisitorSchema,
  reverseActivitySchema,
} = require('../validators/activityValidator');

const router = express.Router();

const verifyOptionalTrackingKey = (req, _res, next) => {
  if (env.demoTrackingKey && req.headers['x-demo-tracking-key'] !== env.demoTrackingKey) {
    return next(new AppError(401, 'UNAUTHORIZED', 'Invalid demo tracking key'));
  }
  return next();
};

// Public demo website endpoints
router.post(
  '/',
  trackingRateLimiter,
  verifyOptionalTrackingKey,
  validateRequest(ingestActivitySchema),
  activityController.ingestActivity
);

router.get('/demo-companies', trackingRateLimiter, activityController.listDemoCompanies);

// Authenticated MarketPulse management endpoints
router.use(authenticate);

router.get(
  '/',
  authorizeRoles(
    ROLES.ADMIN,
    ROLES.SALES_MANAGER,
    ROLES.SALES_REPRESENTATIVE,
    ROLES.MARKETING_MANAGER
  ),
  validateRequest(listActivitiesQuerySchema, 'query'),
  activityController.listActivities
);

router.post(
  '/associate',
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER, ROLES.SALES_REPRESENTATIVE),
  validateRequest(associateVisitorSchema),
  activityController.associateVisitor
);

router.post(
  '/:id/reverse',
  validateObjectId('id'),
  authorizeRoles(ROLES.ADMIN, ROLES.SALES_MANAGER),
  validateRequest(reverseActivitySchema),
  activityController.reverseActivity
);

module.exports = router;
