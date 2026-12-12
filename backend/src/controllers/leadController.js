const leadService = require('../services/leadService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const listLeads = asyncHandler(async (req, res) => {
  const { leads, pagination } = await leadService.listLeads(req.query, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: leads,
    meta: { pagination },
  });
});

const createLead = asyncHandler(async (req, res) => {
  const lead = await leadService.createLead(req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Lead created successfully',
    data: lead,
  });
});

const getLeadById = asyncHandler(async (req, res) => {
  const lead = await leadService.getLeadById(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    data: lead,
  });
});

const updateLead = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLead(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead updated successfully',
    data: lead,
  });
});

const updateLeadStatus = asyncHandler(async (req, res) => {
  const lead = await leadService.updateLeadStatus(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead status updated',
    data: lead,
  });
});

const assignLead = asyncHandler(async (req, res) => {
  const lead = await leadService.assignLead(req.params.id, req.body.assignedTo, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead assignment updated',
    data: lead,
  });
});

const addLeadNote = asyncHandler(async (req, res) => {
  const lead = await leadService.addLeadNote(req.params.id, req.body, req.user);
  return sendSuccess(res, {
    statusCode: 201,
    message: 'Note added to lead',
    data: lead,
  });
});

const archiveLead = asyncHandler(async (req, res) => {
  const result = await leadService.archiveLead(req.params.id, req.user);
  return sendSuccess(res, {
    statusCode: 200,
    message: 'Lead archived',
    data: result,
  });
});

module.exports = {
  listLeads,
  createLead,
  getLeadById,
  updateLead,
  updateLeadStatus,
  assignLead,
  addLeadNote,
  archiveLead,
};
