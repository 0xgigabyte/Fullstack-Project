const activityService = require('../services/activityService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const ingestActivity = asyncHandler(async (req, res) => {
  const result = await activityService.ingestActivity(req.body);
  return sendSuccess(res, {
    statusCode: result.duplicate ? 200 : 201,
    message: result.duplicate ? 'Duplicate activity ignored' : 'Activity recorded',
    data: result,
  });
});

const listDemoCompanies = asyncHandler(async (_req, res) => {
  const companies = await activityService.listDemoCompanies();
  return sendSuccess(res, {
    statusCode: 200,
    data: companies,
  });
});

const listActivities = asyncHandler(async (req, res) => {
  const { activities, pagination } = await activityService.listActivities(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: activities,
    meta: { pagination },
  });
});

const associateVisitor = asyncHandler(async (req, res) => {
  const result = await activityService.associateVisitor(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Visitor activities associated',
    data: result,
  });
});

const reverseActivity = asyncHandler(async (req, res) => {
  const result = await activityService.reverseActivity(req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Activity reversed and company score recalculated',
    data: result,
  });
});

module.exports = {
  ingestActivity,
  listDemoCompanies,
  listActivities,
  associateVisitor,
  reverseActivity,
};
