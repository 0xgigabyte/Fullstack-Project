const Joi = require('joi');
const { CAMPAIGN_STATUSES, COMPANY_SIZES } = require('../constants/campaign');
const objectId = Joi.string().pattern(/^[a-fA-F0-9]{24}$/);
const listCampaignsQuery = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  status: Joi.string().valid(...CAMPAIGN_STATUSES),
  targetIndustry: Joi.string().trim().max(100),
  targetLocation: Joi.string().trim().max(120),
  sortBy: Joi.string().valid('createdAt', 'startDate', 'name').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
  includeArchived: Joi.boolean().default(false),
}).unknown(false);
const campaignFields = {
  name: Joi.string().trim().min(2).max(150),
  description: Joi.string().trim().max(1000).allow('', null),
  targetIndustry: Joi.string().trim().max(100).allow('', null),
  targetLocation: Joi.string().trim().max(120).allow('', null),
  targetCompanySizes: Joi.array().items(Joi.string().valid(...COMPANY_SIZES)).unique().max(3),
  minimumIntentScore: Joi.number().min(0).max(100),
  startDate: Joi.date().iso(),
  endDate: Joi.date().iso(),
  targetLeadGoal: Joi.number().integer().min(1).allow(null),
};
const createCampaign = Joi.object({
  ...campaignFields,
  name: campaignFields.name.required(),
  startDate: campaignFields.startDate.required(),
  endDate: campaignFields.endDate.required(),
  autoPopulateTargets: Joi.boolean().default(true),
}).unknown(false).custom((value, helpers) => value.endDate < value.startDate ? helpers.error('date.order') : value)
  .messages({ 'date.order': 'endDate must be on or after startDate' });
const updateCampaign = Joi.object(campaignFields).min(1).unknown(false)
  .custom((value, helpers) => value.startDate && value.endDate && value.endDate < value.startDate ? helpers.error('date.order') : value)
  .messages({ 'date.order': 'endDate must be on or after startDate' });
const status = Joi.object({ status: Joi.string().valid(...CAMPAIGN_STATUSES).required() }).unknown(false);
const accountsQuery = Joi.object({ page: Joi.number().integer().min(1).default(1), limit: Joi.number().integer().min(1).max(100).default(20), search: Joi.string().trim().max(100).allow('').default('') }).unknown(false);
const addAccounts = Joi.object({ mode: Joi.string().valid('criteria', 'manual').required(), companyIds: Joi.when('mode', { is: 'manual', then: Joi.array().items(objectId.required()).min(1).unique().required(), otherwise: Joi.array().items(objectId).default([]) }) }).unknown(false);
module.exports = { listCampaignsQuery, createCampaign, updateCampaign, status, accountsQuery, addAccounts };
