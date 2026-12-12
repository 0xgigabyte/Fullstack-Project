const companyService = require('../services/companyService');
const activityService = require('../services/activityService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listCompanies = asyncHandler(async (req, res) => {
  const { companies, pagination } = await companyService.listCompanies(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: companies,
    meta: { pagination },
  });
});

const createCompany = asyncHandler(async (req, res) => {
  const company = await companyService.createCompany(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Company created successfully',
    data: company,
  });
});

const getCompanyById = asyncHandler(async (req, res) => {
  const result = await companyService.getCompanyById(req.params.id, req.user, req.query);
  return sendSuccess(res, {
    statusCode: 200,
    data: result,
  });
});

const updateCompany = asyncHandler(async (req, res) => {
  const company = await companyService.updateCompany(req.params.id, req.body);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company updated successfully',
    data: company,
  });
});

const assignCompany = asyncHandler(async (req, res) => {
  const company = await companyService.assignCompany(
    req.params.id,
    req.body.assignedTo,
    req.user
  );
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company assignment updated',
    data: company,
  });
});

const archiveCompany = asyncHandler(async (req, res) => {
  const result = await companyService.archiveCompany(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Company archived',
    data: result,
  });
});

const getCompanyIntent = asyncHandler(async (req, res) => {
  const intent = await activityService.getCompanyIntent(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: intent,
  });
});

module.exports = {
  listCompanies,
  createCompany,
  getCompanyById,
  updateCompany,
  assignCompany,
  archiveCompany,
  getCompanyIntent,
};
