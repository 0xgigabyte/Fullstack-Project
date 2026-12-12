const analyticsService = require('../services/analyticsService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const getDashboard = asyncHandler(async (req, res) => {
  const data = await analyticsService.getDashboardAnalytics(req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data,
  });
});

module.exports = { getDashboard };
