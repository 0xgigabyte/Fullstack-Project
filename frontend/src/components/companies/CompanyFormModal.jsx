import { useEffect, useState } from 'react';
import { COMPANY_SIZES, COMPANY_STATUSES } from '../../constants/company';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

const URL_REGEX = /^https?:\/\/[^\s/$.?#].[^\s]*$/i;

export function CompanyFormModal({
  open,
  onClose,
  onSubmit,
  initialCompany = null,
  salesReps = [],
  canAssignOnCreate = false,
}) {
  const isEditing = Boolean(initialCompany);

  const [form, setForm] = useState({
    name: '',
    website: '',
    industry: '',
    location: '',
    employeeCount: '',
    annualRevenue: '',
    companySize: 'Medium',
    status: 'Prospect',
    assignedTo: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setApiError(null);
    if (initialCompany) {
      setForm({
        name: initialCompany.name || '',
        website: initialCompany.website || '',
        industry: initialCompany.industry || '',
        location: initialCompany.location || '',
        employeeCount:
          initialCompany.employeeCount !== null && initialCompany.employeeCount !== undefined
            ? String(initialCompany.employeeCount)
            : '',
        annualRevenue:
          initialCompany.annualRevenue !== null && initialCompany.annualRevenue !== undefined
            ? String(initialCompany.annualRevenue)
            : '',
        companySize: initialCompany.companySize || 'Medium',
        status: initialCompany.status || 'Prospect',
        assignedTo: initialCompany.assignedTo?._id || initialCompany.assignedTo || '',
      });
    } else {
      setForm({
        name: '',
        website: '',
        industry: '',
        location: '',
        employeeCount: '',
        annualRevenue: '',
        companySize: 'Medium',
        status: 'Prospect',
        assignedTo: '',
      });
    }
  }, [open, initialCompany]);

  const validate = () => {
    const nextErrors = {};
    if (form.name.trim().length < 2) {
      nextErrors.name = 'Company name must be at least 2 characters.';
    }
    if (form.website.trim() && !URL_REGEX.test(form.website.trim())) {
      nextErrors.website = 'Website must start with http:// or https://.';
    }
    if (form.industry.trim().length < 2) {
      nextErrors.industry = 'Industry is required (at least 2 characters).';
    }
    if (form.location.trim().length < 2) {
      nextErrors.location = 'Location is required (at least 2 characters).';
    }
    if (form.employeeCount !== '') {
      const emp = Number(form.employeeCount);
      if (!Number.isInteger(emp) || emp < 1) {
        nextErrors.employeeCount = 'Employee count must be a whole number of at least 1.';
      }
    }
    if (form.annualRevenue !== '') {
      const rev = Number(form.annualRevenue);
      if (Number.isNaN(rev) || rev < 0) {
        nextErrors.annualRevenue = 'Annual revenue cannot be negative.';
      }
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
        website: form.website.trim() ? form.website.trim() : null,
        industry: form.industry.trim(),
        location: form.location.trim(),
        employeeCount: form.employeeCount === '' ? null : Number(form.employeeCount),
        annualRevenue: form.annualRevenue === '' ? null : Number(form.annualRevenue),
        companySize: form.companySize,
        status: form.status,
      };
      if (!isEditing && canAssignOnCreate) {
        payload.assignedTo = form.assignedTo || null;
      }
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setApiError(extractApiError(error, 'Unable to save company.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Company Account' : 'Add Company Account'}
      subtitle={
        isEditing
          ? 'Update firmographics and relationship status. Intent scores update automatically from backend activity tracking.'
          : 'Register a B2B prospect or customer account in MarketPulse.'
      }
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <Alert variant="error" message={apiError.message} details={apiError.details} />
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <Input
              label="Company Name"
              name="name"
              required
              value={form.name}
              onChange={(e) => setForm((prev) => ({ ...prev, name: e.target.value }))}
              placeholder="Aura Jewels Pvt Ltd"
              error={errors.name}
            />
          </div>

          <Input
            label="Industry"
            name="industry"
            required
            value={form.industry}
            onChange={(e) => setForm((prev) => ({ ...prev, industry: e.target.value }))}
            placeholder="Jewellery Manufacturing"
            error={errors.industry}
          />

          <Input
            label="Location"
            name="location"
            required
            value={form.location}
            onChange={(e) => setForm((prev) => ({ ...prev, location: e.target.value }))}
            placeholder="Mumbai, India"
            error={errors.location}
          />

          <div className="sm:col-span-2">
            <Input
              label="Website"
              name="website"
              type="url"
              value={form.website}
              onChange={(e) => setForm((prev) => ({ ...prev, website: e.target.value }))}
              placeholder="https://www.aurajewels.example.com"
              error={errors.website}
            />
          </div>

          <div className="space-y-1">
            <label htmlFor="company-size" className="block text-xs font-medium text-stone-700">
              Company Size<span className="ml-0.5 text-rose-700">*</span>
            </label>
            <select
              id="company-size"
              value={form.companySize}
              onChange={(e) => setForm((prev) => ({ ...prev, companySize: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              {COMPANY_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="company-status" className="block text-xs font-medium text-stone-700">
              Relationship Status<span className="ml-0.5 text-rose-700">*</span>
            </label>
            <select
              id="company-status"
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              {COMPANY_STATUSES.map((statusOption) => (
                <option key={statusOption} value={statusOption}>
                  {statusOption}
                </option>
              ))}
            </select>
          </div>

          <Input
            label="Employee Count"
            name="employeeCount"
            type="number"
            min="1"
            step="1"
            value={form.employeeCount}
            onChange={(e) => setForm((prev) => ({ ...prev, employeeCount: e.target.value }))}
            placeholder="250"
            error={errors.employeeCount}
          />

          <Input
            label="Annual Revenue (USD)"
            name="annualRevenue"
            type="number"
            min="0"
            step="1000"
            value={form.annualRevenue}
            onChange={(e) => setForm((prev) => ({ ...prev, annualRevenue: e.target.value }))}
            placeholder="4500000"
            error={errors.annualRevenue}
          />

          {!isEditing && canAssignOnCreate && (
            <div className="space-y-1 sm:col-span-2">
              <label htmlFor="company-owner" className="block text-xs font-medium text-stone-700">
                Assign Sales Representative
              </label>
              <select
                id="company-owner"
                value={form.assignedTo}
                onChange={(e) => setForm((prev) => ({ ...prev, assignedTo: e.target.value }))}
                className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              >
                <option value="">Unassigned</option>
                {salesReps.map((rep) => (
                  <option key={rep._id} value={rep._id}>
                    {rep.name} ({rep.email})
                  </option>
                ))}
              </select>
            </div>
          )}
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Company'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
