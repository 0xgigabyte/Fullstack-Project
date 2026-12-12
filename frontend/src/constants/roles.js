export const ROLES = Object.freeze({
  ADMIN: 'Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_REPRESENTATIVE: 'Sales Representative',
  MARKETING_MANAGER: 'Marketing Manager',
});

export const ROLE_OPTIONS = [
  ROLES.ADMIN,
  ROLES.SALES_MANAGER,
  ROLES.SALES_REPRESENTATIVE,
  ROLES.MARKETING_MANAGER,
];

export const ROLE_BADGE_STYLES = {
  [ROLES.ADMIN]: 'bg-stone-900 text-stone-50 border-stone-900',
  [ROLES.SALES_MANAGER]: 'bg-amber-50 text-amber-900 border-amber-200',
  [ROLES.SALES_REPRESENTATIVE]: 'bg-accent-soft text-accent border-accent-border',
  [ROLES.MARKETING_MANAGER]: 'bg-stone-100 text-stone-800 border-stone-300',
};

export const ROLE_SUMMARIES = {
  [ROLES.ADMIN]: {
    headline: 'Platform Administration',
    description:
      'Manage user accounts, role assignments, Sales Manager hierarchies, and organization-wide company accounts.',
  },
  [ROLES.SALES_MANAGER]: {
    headline: 'Sales Leadership Workspace',
    description:
      'Oversee Sales Representative rosters, review company accounts, and assign account ownership across your team.',
  },
  [ROLES.SALES_REPRESENTATIVE]: {
    headline: 'Sales Execution Workspace',
    description:
      'Review assigned company accounts, inspect firmographic details, and manage account security.',
  },
  [ROLES.MARKETING_MANAGER]: {
    headline: 'Marketing Accounts Workspace',
    description:
      'Review targetable company accounts, segment by industry and firmographics, and prepare demand workflows.',
  },
};
