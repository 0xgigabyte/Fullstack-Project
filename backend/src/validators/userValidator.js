const Joi = require('joi');
const { ROLE_VALUES } = require('../constants/roles');
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;

const objectIdString = Joi.string().regex(/^[a-fA-F0-9]{24}$/).messages({
  'string.pattern.base': 'Must be a valid 24-character hex ObjectId',
});

const listUsersQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  search: Joi.string().trim().max(100).allow('').default(''),
  role: Joi.string().valid(...ROLE_VALUES),
  isActive: Joi.boolean(),
  managerId: objectIdString,
  scope: Joi.string().valid('team', 'reps'),
}).unknown(false);

const createUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().pattern(STRONG_PASSWORD).required().messages({
    'string.pattern.base': 'Password must be 8–128 characters and include uppercase, lowercase, number, and symbol characters',
  }),
  role: Joi.string().valid(...ROLE_VALUES).required(),
  managerId: objectIdString.allow(null).default(null),
  isActive: Joi.boolean().default(true),
}).unknown(false);

const updateUserSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string().trim().lowercase().email(),
  role: Joi.string().valid(...ROLE_VALUES),
  managerId: objectIdString.allow(null),
  isActive: Joi.boolean(),
})
  .min(1)
  .unknown(false);

module.exports = {
  listUsersQuerySchema,
  createUserSchema,
  updateUserSchema,
};
