const Joi = require('joi');
const { ACTIVITY_EVENT_TYPES, ACTIVITY_ENTRY_TYPES } = require('../constants/activity');

const objectIdString = Joi.string().regex(/^[a-fA-F0-9]{24}$/).messages({
  'string.pattern.base': 'Must be a valid 24-character hex ObjectId',
});

const enquirySchema = Joi.object({
  firstName: Joi.string().trim().min(1).max(80).required(),
  lastName: Joi.string().trim().min(1).max(80).required(),
  email: Joi.string().trim().lowercase().email().required(),
  phone: Joi.string().trim().max(30).allow('', null),
  designation: Joi.string().trim().max(120).allow('', null),
  message: Joi.string().trim().max(1000).allow('', null),
}).unknown(false);

const ingestActivitySchema = Joi.object({
  eventId: Joi.string().trim().min(8).max(128).required(),
  companyId: objectIdString.allow(null).default(null),
  visitorId: Joi.string().trim().min(2).max(120).allow('', null).default(null),
  eventType: Joi.string().valid(...ACTIVITY_EVENT_TYPES).required(),
  visitedPage: Joi.string().trim().min(1).max(300).required(),
  sessionId: Joi.string().trim().min(2).max(120).required(),
  occurredAt: Joi.date().iso().default(() => new Date()),
  metadata: Joi.object({
    brochureName: Joi.string().trim().max(150),
    referrer: Joi.string().trim().max(300).allow('', null),
    enquiry: enquirySchema,
    previousSessionsDetected: Joi.boolean(),
  })
    .unknown(true)
    .default({}),
})
  .custom((value, helpers) => {
    if (!value.companyId && !value.visitorId) {
      return helpers.message('Either companyId or visitorId must be provided');
    }
    return value;
  })
  .unknown(false);

const listActivitiesQuerySchema = Joi.object({
  page: Joi.number().integer().min(1).default(1),
  limit: Joi.number().integer().min(1).max(100).default(20),
  companyId: objectIdString,
  visitorId: Joi.string().trim().max(120),
  eventType: Joi.string().valid(...ACTIVITY_EVENT_TYPES),
  entryType: Joi.string().valid(...ACTIVITY_ENTRY_TYPES),
  from: Joi.date().iso(),
  to: Joi.date().iso(),
}).unknown(false);

const associateVisitorSchema = Joi.object({
  visitorId: Joi.string().trim().min(2).max(120).required(),
  companyId: objectIdString.required(),
}).unknown(false);

const reverseActivitySchema = Joi.object({
  reason: Joi.string().trim().min(3).max(300).required(),
}).unknown(false);

module.exports = {
  ingestActivitySchema,
  listActivitiesQuerySchema,
  associateVisitorSchema,
  reverseActivitySchema,
};
