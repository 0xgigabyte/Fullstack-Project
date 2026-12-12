const Joi = require('joi');
const STRONG_PASSWORD = /^(?=.*[a-z])(?=.*[A-Z])(?=.*\d)(?=.*[^A-Za-z0-9\s]).{8,128}$/;
const password = () => Joi.string().pattern(STRONG_PASSWORD).messages({
  'string.pattern.base': 'Password must be 8–128 characters and include uppercase, lowercase, number, and symbol characters',
});

const registerSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100).required(),
  email: Joi.string().trim().lowercase().email().required(),
  password: password().required(),
}).unknown(false);

const loginSchema = Joi.object({
  email: Joi.string().trim().lowercase().email().required(),
  password: Joi.string().required(),
}).unknown(false);

const updateProfileSchema = Joi.object({
  name: Joi.string().trim().min(2).max(100),
  email: Joi.string().trim().lowercase().email(),
})
  .min(1)
  .unknown(false);

const changePasswordSchema = Joi.object({
  currentPassword: Joi.string().required(),
  newPassword: password().required(),
}).unknown(false);

module.exports = {
  registerSchema,
  loginSchema,
  updateProfileSchema,
  changePasswordSchema,
};
