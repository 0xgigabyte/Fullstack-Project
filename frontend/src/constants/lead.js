export const LEAD_STATUSES = [
  'New',
  'Contacted',
  'Qualified',
  'Proposal',
  'Negotiation',
  'Converted',
  'Lost',
];

export const LEAD_SOURCES = [
  'Manual',
  'Website Enquiry',
  'Campaign',
  'Referral',
];

export const LEAD_SORT_OPTIONS = [
  { value: 'createdAt:desc', label: 'Newest Created', sortBy: 'createdAt', sortOrder: 'desc' },
  { value: 'updatedAt:desc', label: 'Recently Updated', sortBy: 'updatedAt', sortOrder: 'desc' },
  { value: 'estimatedValue:desc', label: 'Value (High to Low)', sortBy: 'estimatedValue', sortOrder: 'desc' },
  { value: 'estimatedValue:asc', label: 'Value (Low to High)', sortBy: 'estimatedValue', sortOrder: 'asc' },
];

export const LEAD_STATUS_STYLES = {
  New: 'bg-stone-100 text-stone-800 border-stone-300',
  Contacted: 'bg-sky-50 text-sky-800 border-sky-200',
  Qualified: 'bg-teal-50 text-teal-800 border-teal-200',
  Proposal: 'bg-amber-50 text-amber-800 border-amber-200',
  Negotiation: 'bg-orange-50 text-orange-800 border-orange-200',
  Converted: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Lost: 'bg-rose-50 text-rose-800 border-rose-200',
};
