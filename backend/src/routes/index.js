const express = require('express');
const healthRoutes = require('./healthRoutes');
const authRoutes = require('./authRoutes');
const userRoutes = require('./userRoutes');
const companyRoutes = require('./companyRoutes');
const contactRoutes = require('./contactRoutes');
const leadRoutes = require('./leadRoutes');
const activityRoutes = require('./activityRoutes');
const analyticsRoutes = require('./analyticsRoutes');
const campaignRoutes = require('./campaignRoutes');
const requireDatabase = require('../middleware/dbReadyMiddleware');

const router = express.Router();

router.use('/health', healthRoutes);

router.use('/auth', requireDatabase, authRoutes);
router.use('/users', requireDatabase, userRoutes);
router.use('/companies', requireDatabase, companyRoutes);
router.use('/contacts', requireDatabase, contactRoutes);
router.use('/leads', requireDatabase, leadRoutes);
router.use('/activities', requireDatabase, activityRoutes);
router.use('/analytics', requireDatabase, analyticsRoutes);
router.use('/campaigns', requireDatabase, campaignRoutes);

module.exports = router;
