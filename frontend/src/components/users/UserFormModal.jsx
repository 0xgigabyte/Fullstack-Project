import { useEffect, useState } from 'react';
import { ROLES, ROLE_OPTIONS } from '../../constants/roles';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';
import { isStrongPassword, STRONG_PASSWORD_HINT } from '../../utils/passwordValidation';

export function UserFormModal({
  open,
  onClose,
  onSubmit,
  initialUser = null,
  salesManagers = [],
  currentUserId,
}) {
  const isEditing = Boolean(initialUser);
  const isSelf = isEditing && initialUser?._id === currentUserId;

  const [form, setForm] = useState({
    name: '',
    email: '',
    password: '',
    role: ROLES.SALES_REPRESENTATIVE,
    managerId: '',
    isActive: true,
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setApiError(null);
    if (initialUser) {
      setForm({
        name: initialUser.name || '',
        email: initialUser.email || '',
        password: '',
        role: initialUser.role || ROLES.SALES_REPRESENTATIVE,
        managerId: initialUser.managerId?._id || initialUser.managerId || '',
        isActive: initialUser.isActive !== undefined ? initialUser.isActive : true,
      });
    } else {
      setForm({
        name: '',
        email: '',
        password: '',
        role: ROLES.SALES_REPRESENTATIVE,
        managerId: '',
        isActive: true,
      });
    }
  }, [open, initialUser]);

  const validate = () => {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = 'Name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
    }
    if (!isEditing && !isStrongPassword(form.password)) {
      nextErrors.password = STRONG_PASSWORD_HINT;
    }
    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setApiError(null);
    try {
      const payload = {
        name: form.name.trim(),
        email: form.email.trim().toLowerCase(),
        role: form.role,
        managerId: form.role === ROLES.SALES_REPRESENTATIVE && form.managerId ? form.managerId : null,
        isActive: form.isActive,
      };
      if (!isEditing) {
        payload.password = form.password;
      }
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setApiError(extractApiError(error, 'Failed to save user.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit User Account' : 'Create User Account'}
      subtitle={
        isEditing
          ? 'Update account details, role permissions, or team hierarchy.'
          : 'Provision a new MarketPulse account with backend-enforced role access.'
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <Alert variant="error" message={apiError.message} details={apiError.details} />
        )}

        <Input
          label="Full Name"
          name="name"
          required
          value={form.name}
          onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
          placeholder="Priya Nair"
          error={errors.name}
        />

        <Input
          label="Work Email"
          name="email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          placeholder="priya.nair@company.com"
          error={errors.email}
        />

        {!isEditing && (
          <Input
            label="Temporary Password"
            name="password"
            type="password"
            required
            value={form.password}
            onChange={(e) => setForm((prev) => ({ ...prev, password: e.target.value }))}
            placeholder="Enter a strong password"
            hint={STRONG_PASSWORD_HINT}
            error={errors.password}
          />
        )}

        <div className="space-y-1">
          <label htmlFor="user-role" className="block text-xs font-medium text-slate-700">
            Role<span className="ml-0.5 text-rose-600">*</span>
          </label>
          <select
            id="user-role"
            value={form.role}
            disabled={isSelf}
            onChange={(e) =>
              setForm((prev) => ({
                ...prev,
                role: e.target.value,
                managerId: e.target.value === ROLES.SALES_REPRESENTATIVE ? prev.managerId : '',
              }))
            }
            className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15 disabled:bg-stone-100 disabled:text-stone-500"
          >
            {ROLE_OPTIONS.map((roleOption) => (
              <option key={roleOption} value={roleOption}>
                {roleOption}
              </option>
            ))}
          </select>
          {isSelf && (
            <p className="text-xs text-slate-500">
              You cannot remove your own Admin role while signed in.
            </p>
          )}
        </div>

        {form.role === ROLES.SALES_REPRESENTATIVE && (
          <div className="space-y-1">
            <label htmlFor="user-manager" className="block text-xs font-medium text-slate-700">
              Assigned Sales Manager
            </label>
            <select
              id="user-manager"
              value={form.managerId}
              onChange={(e) => setForm((prev) => ({ ...prev, managerId: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              <option value="">Unassigned</option>
              {salesManagers.map((manager) => (
                <option key={manager._id} value={manager._id}>
                  {manager.name} ({manager.email})
                </option>
              ))}
            </select>
          </div>
        )}

        {isEditing && (
          <label className="flex items-center gap-2.5 rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
            <input
              type="checkbox"
              checked={form.isActive}
              disabled={isSelf}
              onChange={(e) => setForm((prev) => ({ ...prev, isActive: e.target.checked }))}
              className="h-4 w-4 rounded border-slate-300 text-indigo-600 focus:ring-indigo-500"
            />
            <span>Account Active</span>
            {isSelf && <span className="text-xs text-slate-500">(Self-deactivation disabled)</span>}
          </label>
        )}

        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create User'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
