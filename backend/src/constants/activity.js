const ACTIVITY_EVENT_TYPES = Object.freeze([
  'Homepage Visit',
  'Product Page Visit',
  'Pricing Page Visit',
  'Brochure Download',
  'Contact Form Submission',
  'Repeated Website Visits',
]);

const ACTIVITY_ENTRY_TYPES = Object.freeze(['Event', 'Reversal']);

const ACTIVITY_POINTS = Object.freeze({
  'Homepage Visit': 5,
  'Product Page Visit': 10,
  'Pricing Page Visit': 20,
  'Brochure Download': 15,
  'Contact Form Submission': 30,
  'Repeated Website Visits': 10,
});

const MAX_INTENT_SCORE = 100;

const normalizeIntentScore = (rawPoints) => {
  const numeric = Number(rawPoints) || 0;
  return Math.min(Math.max(Math.round(numeric), 0), MAX_INTENT_SCORE);
};

const getIntentLevel = (score) => {
  if (score >= 70) return 'High';
  if (score >= 40) return 'Medium';
  return 'Low';
};

module.exports = {
  ACTIVITY_EVENT_TYPES,
  ACTIVITY_ENTRY_TYPES,
  ACTIVITY_POINTS,
  MAX_INTENT_SCORE,
  normalizeIntentScore,
  getIntentLevel,
};
