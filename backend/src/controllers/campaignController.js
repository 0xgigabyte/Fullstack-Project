const campaignService = require('../services/campaignService');
const asyncHandler = require('../utils/asyncHandler');
const { sendSuccess } = require('../utils/apiResponse');

const list = asyncHandler(async (req, res) => {
  const result = await campaignService.listCampaigns(req.query, req.user);
  return sendSuccess(res, { data: result.campaigns, meta: { pagination: result.pagination } });
});
const create = asyncHandler(async (req, res) => {
  const result = await campaignService.createCampaign(req.body, req.user);
  return sendSuccess(res, { statusCode: 201, message: 'Campaign created', data: result });
});
const details = asyncHandler(async (req, res) => sendSuccess(res, { data: await campaignService.getCampaignDetails(req.params.id, req.user) }));
const update = asyncHandler(async (req, res) => sendSuccess(res, { message: 'Campaign updated', data: await campaignService.updateCampaign(req.params.id, req.body, req.user) }));
const status = asyncHandler(async (req, res) => sendSuccess(res, { message: 'Campaign status updated', data: await campaignService.setCampaignStatus(req.params.id, req.body.status, req.user) }));
const accounts = asyncHandler(async (req, res) => {
  const result = await campaignService.listAccounts(req.params.id, req.query, req.user);
  return sendSuccess(res, { data: result.accounts, meta: { pagination: result.pagination } });
});
const addAccounts = asyncHandler(async (req, res) => sendSuccess(res, { data: await campaignService.addAccounts(req.params.id, req.body, req.user) }));
const removeAccount = asyncHandler(async (req, res) => {
  await campaignService.removeAccount(req.params.id, req.params.companyId, req.user);
  return sendSuccess(res, { message: 'Company removed from campaign audience' });
});
const archive = asyncHandler(async (req, res) => sendSuccess(res, { message: 'Campaign archived', data: await campaignService.archiveCampaign(req.params.id, req.user) }));

module.exports = { list, create, details, update, status, accounts, addAccounts, removeAccount, archive };
