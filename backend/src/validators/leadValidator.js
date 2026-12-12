const Joi = require('joi');
const { LEAD_STATUSES, LEAD_SOURCES, LEAD_SORT_FIELDS } = require('../constants/lead');

const objectIdString = Joi.string().regex(/^[a-fA-F0-9]{24}$/).messages({
  'string.pattern.base': 'Must be a valid 24-character hex ObjectId',
});

const listLeadsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  status: Joi.string().valid(...LEAD_STATUSES),
  companyId: objectIdString,
  contactId: objectIdString,
  assignedTo: objectIdString,
  campaignId: objectIdString,
  source: Joi.string().valid(...LEAD_SOURCES),
  sortBy: Joi.string()
    .valid(...LEAD_SORT_FIELDS)
    .default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
}).unknown(false);

const createLeadSchema = Joi.object({
  companyId: objectIdString.required(),
  contactId: objectIdString.required(),
  assignedTo: objectIdString.allow(null).default(null),
  title: Joi.string().trim().max(150).allow('', null).default(null),
  status: Joi.string().valid(...LEAD_STATUSES).default('New'),
  estimatedValue: Joi.number().min(0).default(0),
  source: Joi.string().valid(...LEAD_SOURCES).default('Manual'),
  campaignId: objectIdString.allow(null).default(null),
}).unknown(false);

const updateLeadSchema = Joi.object({
  title: Joi.string().trim().max(150).allow('', null),
  estimatedValue: Joi.number().min(0),
  source: Joi.string().valid(...LEAD_SOURCES),
  campaignId: objectIdString.allow(null),
  lostReason: Joi.string().trim().max(300).allow('', null),
  status: Joi.string().valid(...LEAD_STATUSES),
})
  .min(1)
  .unknown(false);

const updateLeadStatusSchema = Joi.object({
  status: Joi.string().valid(...LEAD_STATUSES).required(),
  lostReason: Joi.string().trim().max(300).allow('', null),
}).unknown(false);

const assignLeadSchema = Joi.object({
  assignedTo: objectIdString.allow(null).required(),
}).unknown(false);

const addLeadNoteSchema = Joi.object({
  body: Joi.string().trim().min(1).max(1000).required(),
}).unknown(false);

module.exports = {
  listLeadsQuerySchema,
  createLeadSchema,
  updateLeadSchema,
  updateLeadStatusSchema,
  assignLeadSchema,
  addLeadNoteSchema,
};
