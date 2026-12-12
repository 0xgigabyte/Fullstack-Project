const COMPANY_SIZES = Object.freeze(['Small', 'Medium', 'Large']);

const COMPANY_STATUSES = Object.freeze(['Prospect', 'Customer', 'Inactive']);

const INTENT_LEVELS = Object.freeze(['Low', 'Medium', 'High']);

const COMPANY_SORT_FIELDS = Object.freeze([
  'intentScore',
  'annualRevenue',
  'createdAt',
  'lastActivityAt',
  'name',
]);

module.exports = {
  COMPANY_SIZES,
  COMPANY_STATUSES,
  INTENT_LEVELS,
  COMPANY_SORT_FIELDS,
};
