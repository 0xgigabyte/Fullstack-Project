const LEAD_STATUSES = Object.freeze([
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
]);

const LEAD_SOURCES = Object.freeze([
  'Manual',
  'Website Enquiry',
  'Campaign',
  'Referral',
]);

const LEAD_SORT_FIELDS = Object.freeze([
  'createdAt',
  'estimatedValue',
  'updatedAt',
]);

module.exports = {
  LEAD_STATUSES,
  LEAD_SOURCES,
  LEAD_SORT_FIELDS,
};
