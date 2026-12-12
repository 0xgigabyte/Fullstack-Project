const ROLES = Object.freeze({
  ADMIN: 'Admin',
  SALES_MANAGER: 'Sales Manager',
  SALES_REPRESENTATIVE: 'Sales Representative',
  MARKETING_MANAGER: 'Marketing Manager',
});

const ROLE_VALUES = Object.freeze(Object.values(ROLES));

module.exports = {
  ROLES,
  ROLE_VALUES,
};
