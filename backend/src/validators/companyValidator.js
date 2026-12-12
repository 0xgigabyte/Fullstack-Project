const Joi = require('joi');
const {
  COMPANY_SIZES,
  COMPANY_STATUSES,
  INTENT_LEVELS,
  COMPANY_SORT_FIELDS,
} = require('../constants/company');

const objectIdString = Joi.string().regex(/^[a-fA-F0-9]{24}$/).messages({
  'string.pattern.base': 'Must be a valid 24-character hex ObjectId',
});

const websiteField = Joi.string()
  .trim()
  .uri({ scheme: ['http', 'https'] })
  .allow('', null)
  .messages({
    'string.uri': 'Website must be a valid http or https URL',
  });

const listCompaniesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  industry: Joi.string().trim().max(100).allow(''),
  location: Joi.string().trim().max(120).allow(''),
  companySize: Joi.string().valid(...COMPANY_SIZES),
  status: Joi.string().valid(...COMPANY_STATUSES),
  intentLevel: Joi.string().valid(...INTENT_LEVELS),
  minEmployeeCount: Joi.number().integer().min(1),
  maxEmployeeCount: Joi.number().integer().min(1),
  assignedTo: objectIdString,
  includeArchived: Joi.boolean().default(false),
  sortBy: Joi.string()
    .valid(...COMPANY_SORT_FIELDS)
    .default('intentScore'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
}).unknown(false);

const companyDetailQuerySchema = Joi.object({
  includeArchived: Joi.boolean().default(false),
}).unknown(false);

const createCompanySchema = Joi.object({
  name: Joi.string().trim().min(2).max(150).required(),
  website: websiteField.default(null),
  industry: Joi.string().trim().min(2).max(100).required(),
  location: Joi.string().trim().min(2).max(120).required(),
  employeeCount: Joi.number().integer().min(1).allow(null).default(null),
  annualRevenue: Joi.number().min(0).allow(null).default(null),
  companySize: Joi.string().valid(...COMPANY_SIZES).required(),
  status: Joi.string().valid(...COMPANY_STATUSES).default('Prospect'),
  assignedTo: objectIdString.allow(null).default(null),
}).unknown(false);

const updateCompanySchema = Joi.object({
  name: Joi.string().trim().min(2).max(150),
  website: websiteField,
  industry: Joi.string().trim().min(2).max(100),
  location: Joi.string().trim().min(2).max(120),
  employeeCount: Joi.number().integer().min(1).allow(null),
  annualRevenue: Joi.number().min(0).allow(null),
  companySize: Joi.string().valid(...COMPANY_SIZES),
  status: Joi.string().valid(...COMPANY_STATUSES),
})
  .min(1)
  .unknown(false);

const assignCompanySchema = Joi.object({
  assignedTo: objectIdString.allow(null).required(),
}).unknown(false);

module.exports = {
  listCompaniesQuerySchema,
  companyDetailQuerySchema,
  createCompanySchema,
  updateCompanySchema,
  assignCompanySchema,
};
