const Joi = require('joi');

const objectIdString = Joi.string().regex(/^[a-fA-F0-9]{24}$/).messages({
  'string.pattern.base': 'Must be a valid 24-character hex ObjectId',
});

const listContactsQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  companyId: objectIdString,
  sortBy: Joi.string().valid('createdAt', 'firstName', 'lastName').default('createdAt'),
  sortOrder: Joi.string().valid('asc', 'desc').default('desc'),
}).unknown(false);

const createContactSchema = Joi.object({
  companyId: objectIdString.required(),
  firstName: Joi.string().trim().min(1).max(80).required(),
  lastName: Joi.string().trim().min(1).max(80).required(),
  email: Joi.string().trim().lowercase().email().required(),
  phone: Joi.string().trim().max(30).allow('', null).default(null),
  designation: Joi.string().trim().max(120).allow('', null).default(null),
}).unknown(false);

const updateContactSchema = Joi.object({
  firstName: Joi.string().trim().min(1).max(80),
  lastName: Joi.string().trim().min(1).max(80),
  email: Joi.string().trim().lowercase().email(),
  phone: Joi.string().trim().max(30).allow('', null),
  designation: Joi.string().trim().max(120).allow('', null),
})
  .min(1)
  .unknown(false);

module.exports = {
  listContactsQuerySchema,
  createContactSchema,
  updateContactSchema,
};
