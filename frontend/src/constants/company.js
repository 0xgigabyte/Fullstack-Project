export const COMPANY_SIZES = ['Small', 'Medium', 'Large'];

export const COMPANY_STATUSES = ['Prospect', 'Customer', 'Inactive'];

export const INTENT_LEVELS = ['Low', 'Medium', 'High'];

export const COMPANY_SORT_OPTIONS = [
  { value: 'intentScore:desc', label: 'Intent Score (High to Low)', sortBy: 'intentScore', sortOrder: 'desc' },
  { value: 'intentScore:asc', label: 'Intent Score (Low to High)', sortBy: 'intentScore', sortOrder: 'asc' },
  { value: 'annualRevenue:desc', label: 'Annual Revenue (High to Low)', sortBy: 'annualRevenue', sortOrder: 'desc' },
  { value: 'annualRevenue:asc', label: 'Annual Revenue (Low to High)', sortBy: 'annualRevenue', sortOrder: 'asc' },
  { value: 'createdAt:desc', label: 'Newest Added', sortBy: 'createdAt', sortOrder: 'desc' },
  { value: 'name:asc', label: 'Company Name (A to Z)', sortBy: 'name', sortOrder: 'asc' },
];

export const COMPANY_STATUS_STYLES = {
  Prospect: 'bg-stone-100 text-stone-800 border-stone-300',
  Customer: 'bg-accent-soft text-accent border-accent-border',
  Inactive: 'bg-stone-50 text-stone-500 border-hairline',
};

export const INTENT_LEVEL_STYLES = {
  High: 'bg-emerald-50 text-emerald-800 border-emerald-200',
  Medium: 'bg-amber-50 text-amber-800 border-amber-200',
  Low: 'bg-stone-100 text-stone-600 border-stone-200',
};
