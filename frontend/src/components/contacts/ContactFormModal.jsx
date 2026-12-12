import { useEffect, useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function ContactFormModal({
  open,
  onClose,
  onSubmit,
  initialContact = null,
  companies = [],
  defaultCompanyId = '',
}) {
  const isEditing = Boolean(initialContact);

  const [form, setForm] = useState({
    companyId: '',
    firstName: '',
    lastName: '',
    email: '',
    phone: '',
    designation: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setApiError(null);
    if (initialContact) {
      setForm({
        companyId: initialContact.companyId?._id || initialContact.companyId || '',
        firstName: initialContact.firstName || '',
        lastName: initialContact.lastName || '',
        email: initialContact.email || '',
        phone: initialContact.phone || '',
        designation: initialContact.designation || '',
      });
    } else {
      setForm({
        companyId: defaultCompanyId || companies[0]?._id || '',
        firstName: '',
        lastName: '',
        email: '',
        phone: '',
        designation: '',
      });
    }
  }, [open, initialContact, companies, defaultCompanyId]);

  const validate = () => {
    const nextErrors = {};
    if (!isEditing && !form.companyId) {
      nextErrors.companyId = 'Select an associated company.';
    }
    if (!form.firstName.trim()) {
      nextErrors.firstName = 'First name is required.';
    }
    if (!form.lastName.trim()) {
      nextErrors.lastName = 'Last name is required.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(form.email.trim())) {
      nextErrors.email = 'Enter a valid email address.';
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
        firstName: form.firstName.trim(),
        lastName: form.lastName.trim(),
        email: form.email.trim().toLowerCase(),
        phone: form.phone.trim() ? form.phone.trim() : null,
        designation: form.designation.trim() ? form.designation.trim() : null,
      };
      if (!isEditing) {
        payload.companyId = form.companyId;
      }
      await onSubmit(payload);
      onClose();
    } catch (error) {
      setApiError(extractApiError(error, 'Unable to save contact.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Contact' : 'Add Contact'}
      subtitle={
        isEditing
          ? 'Update stakeholder contact information.'
          : 'Associate a business contact with a company account.'
      }
      maxWidth="max-w-lg"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <Alert variant="error" message={apiError.message} details={apiError.details} />
        )}

        {!isEditing && (
          <div className="space-y-1">
            <label htmlFor="contact-company" className="block text-xs font-medium text-stone-700">
              Company<span className="ml-0.5 text-rose-700">*</span>
            </label>
            <select
              id="contact-company"
              value={form.companyId}
              onChange={(e) => setForm((prev) => ({ ...prev, companyId: e.target.value }))}
              className={`block h-9 w-full rounded-md border bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 ${
                errors.companyId
                  ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-100'
                  : 'border-hairline focus:border-accent focus:ring-accent/15'
              }`}
            >
              <option value="">Select a company</option>
              {companies.map((company) => (
                <option key={company._id} value={company._id}>
                  {company.name}
                </option>
              ))}
            </select>
            {errors.companyId && <p className="text-xs text-rose-700">{errors.companyId}</p>}
          </div>
        )}

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="First Name"
            name="firstName"
            required
            value={form.firstName}
            onChange={(e) => setForm((prev) => ({ ...prev, firstName: e.target.value }))}
            placeholder="Asha"
            error={errors.firstName}
          />
          <Input
            label="Last Name"
            name="lastName"
            required
            value={form.lastName}
            onChange={(e) => setForm((prev) => ({ ...prev, lastName: e.target.value }))}
            placeholder="Mehta"
            error={errors.lastName}
          />
        </div>

        <Input
          label="Email"
          name="email"
          type="email"
          required
          value={form.email}
          onChange={(e) => setForm((prev) => ({ ...prev, email: e.target.value }))}
          placeholder="asha@aurajewels.com"
          error={errors.email}
        />

        <div className="grid gap-4 sm:grid-cols-2">
          <Input
            label="Designation"
            name="designation"
            value={form.designation}
            onChange={(e) => setForm((prev) => ({ ...prev, designation: e.target.value }))}
            placeholder="Chief Operating Officer"
          />
          <Input
            label="Phone"
            name="phone"
            value={form.phone}
            onChange={(e) => setForm((prev) => ({ ...prev, phone: e.target.value }))}
            placeholder="+91 98200 12345"
          />
        </div>

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Contact'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
