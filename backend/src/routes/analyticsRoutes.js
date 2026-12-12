const express = require('express');
const analyticsController = require('../controllers/analyticsController');
const authenticate = require('../middleware/authMiddleware');
const { authorizeRoles } = require('../middleware/rbacMiddleware');
const { ROLE_VALUES } = require('../constants/roles');

const router = express.Router();

router.use(authenticate);

router.get('/dashboard', authorizeRoles(...ROLE_VALUES), analyticsController.getDashboard);

module.exports = router;
