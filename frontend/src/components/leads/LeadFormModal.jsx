import { useEffect, useState } from 'react';
import { LEAD_SOURCES, LEAD_STATUSES } from '../../constants/lead';
import { listContacts } from '../../services/contactService';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Input } from '../ui/Input';
import { Modal } from '../ui/Modal';

export function LeadFormModal({
  open,
  onClose,
  onSubmit,
  initialLead = null,
  companies = [],
  salesReps = [],
  canAssign = false,
  defaultCompanyId = '',
}) {
  const isEditing = Boolean(initialLead);

  const [form, setForm] = useState({
    companyId: '',
    contactId: '',
    title: '',
    estimatedValue: '0',
    source: 'Manual',
    status: 'New',
    assignedTo: '',
    lostReason: '',
  });
  const [contacts, setContacts] = useState([]);
  const [loadingContacts, setLoadingContacts] = useState(false);
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  useEffect(() => {
    if (!open) return;
    setErrors({});
    setApiError(null);
    if (initialLead) {
      setForm({
        companyId: initialLead.companyId?._id || initialLead.companyId || '',
        contactId: initialLead.contactId?._id || initialLead.contactId || '',
        title: initialLead.title || '',
        estimatedValue: String(initialLead.estimatedValue ?? 0),
        source: initialLead.source || 'Manual',
        status: initialLead.status || 'New',
        assignedTo: initialLead.assignedTo?._id || initialLead.assignedTo || '',
        lostReason: initialLead.lostReason || '',
      });
    } else {
      setForm({
        companyId: defaultCompanyId || companies[0]?._id || '',
        contactId: '',
        title: '',
        estimatedValue: '0',
        source: 'Manual',
        status: 'New',
        assignedTo: '',
        lostReason: '',
      });
    }
  }, [open, initialLead, companies, defaultCompanyId]);

  useEffect(() => {
    if (!open || isEditing || !form.companyId) {
      setContacts([]);
      return;
    }
    let active = true;
    const fetchCompanyContacts = async () => {
      setLoadingContacts(true);
      try {
        const result = await listContacts({ companyId: form.companyId, limit: 100 });
        if (!active) return;
        setContacts(result.contacts);
        setForm((prev) => {
          const valid = result.contacts.some((c) => c._id === prev.contactId);
          return {
            ...prev,
            contactId: valid ? prev.contactId : result.contacts[0]?._id || '',
          };
        });
      } catch {
        if (active) setContacts([]);
      } finally {
        if (active) setLoadingContacts(false);
      }
    };
    fetchCompanyContacts();
    return () => {
      active = false;
    };
  }, [open, isEditing, form.companyId]);

  const validate = () => {
    const nextErrors = {};
    if (!isEditing && !form.companyId) {
      nextErrors.companyId = 'Select a company.';
    }
    if (!isEditing && !form.contactId) {
      nextErrors.contactId = 'Select a contact belonging to the company.';
    }
    const val = Number(form.estimatedValue);
    if (Number.isNaN(val) || val < 0) {
      nextErrors.estimatedValue = 'Estimated value cannot be negative.';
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
      if (isEditing) {
        await onSubmit({
          title: form.title.trim() || null,
          estimatedValue: Number(form.estimatedValue || 0),
          source: form.source,
          status: form.status,
          lostReason: form.status === 'Lost' ? form.lostReason.trim() || null : null,
        });
      } else {
        const payload = {
          companyId: form.companyId,
          contactId: form.contactId,
          title: form.title.trim() || null,
          estimatedValue: Number(form.estimatedValue || 0),
          source: form.source,
          status: form.status,
        };
        if (canAssign) {
          payload.assignedTo = form.assignedTo || null;
        }
        await onSubmit(payload);
      }
      onClose();
    } catch (error) {
      setApiError(extractApiError(error, 'Unable to save lead.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={isEditing ? 'Edit Sales Lead' : 'Create Sales Lead'}
      subtitle={
        isEditing
          ? 'Update opportunity details, value, and stage.'
          : 'Link a sales opportunity to an existing company and stakeholder contact.'
      }
      maxWidth="max-w-xl"
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <Alert variant="error" message={apiError.message} details={apiError.details} />
        )}

        {!isEditing && (
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="space-y-1">
              <label htmlFor="lead-company" className="block text-xs font-medium text-stone-700">
                Company<span className="ml-0.5 text-rose-700">*</span>
              </label>
              <select
                id="lead-company"
                value={form.companyId}
                onChange={(e) => setForm((prev) => ({ ...prev, companyId: e.target.value, contactId: '' }))}
                className={`block h-9 w-full rounded-md border bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 ${
                  errors.companyId
                    ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-100'
                    : 'border-hairline focus:border-accent focus:ring-accent/15'
                }`}
              >
                <option value="">Select company</option>
                {companies.map((c) => (
                  <option key={c._id} value={c._id}>
                    {c.name}
                  </option>
                ))}
              </select>
              {errors.companyId && <p className="text-xs text-rose-700">{errors.companyId}</p>}
            </div>

            <div className="space-y-1">
              <label htmlFor="lead-contact" className="block text-xs font-medium text-stone-700">
                Primary Contact<span className="ml-0.5 text-rose-700">*</span>
              </label>
              <select
                id="lead-contact"
                value={form.contactId}
                disabled={loadingContacts || !form.companyId}
                onChange={(e) => setForm((prev) => ({ ...prev, contactId: e.target.value }))}
                className={`block h-9 w-full rounded-md border bg-white px-3 text-sm text-stone-900 focus:outline-none focus:ring-2 disabled:bg-stone-100 ${
                  errors.contactId
                    ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-100'
                    : 'border-hairline focus:border-accent focus:ring-accent/15'
                }`}
              >
                <option value="">
                  {loadingContacts
                    ? 'Loading contacts...'
                    : contacts.length === 0
                      ? 'No contacts for company'
                      : 'Select contact'}
                </option>
                {contacts.map((contact) => (
                  <option key={contact._id} value={contact._id}>
                    {contact.firstName} {contact.lastName} ({contact.email})
                  </option>
                ))}
              </select>
              {errors.contactId && <p className="text-xs text-rose-700">{errors.contactId}</p>}
            </div>
          </div>
        )}

        <Input
          label="Opportunity Title"
          name="title"
          value={form.title}
          onChange={(e) => setForm((prev) => ({ ...prev, title: e.target.value }))}
          placeholder="ERP Suite Annual License"
        />

        <div className="grid gap-4 sm:grid-cols-3">
          <Input
            label="Estimated Value (USD)"
            name="estimatedValue"
            type="number"
            min="0"
            step="100"
            value={form.estimatedValue}
            onChange={(e) => setForm((prev) => ({ ...prev, estimatedValue: e.target.value }))}
            error={errors.estimatedValue}
          />

          <div className="space-y-1">
            <label htmlFor="lead-source" className="block text-xs font-medium text-stone-700">
              Source
            </label>
            <select
              id="lead-source"
              value={form.source}
              onChange={(e) => setForm((prev) => ({ ...prev, source: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              {LEAD_SOURCES.map((src) => (
                <option key={src} value={src}>
                  {src}
                </option>
              ))}
            </select>
          </div>

          <div className="space-y-1">
            <label htmlFor="lead-status" className="block text-xs font-medium text-stone-700">
              Stage
            </label>
            <select
              id="lead-status"
              value={form.status}
              onChange={(e) => setForm((prev) => ({ ...prev, status: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              {LEAD_STATUSES.map((st) => (
                <option key={st} value={st}>
                  {st}
                </option>
              ))}
            </select>
          </div>
        </div>

        {isEditing && form.status === 'Lost' && (
          <Input
            label="Lost Reason"
            name="lostReason"
            value={form.lostReason}
            onChange={(e) => setForm((prev) => ({ ...prev, lostReason: e.target.value }))}
            placeholder="Budget frozen until next fiscal year"
          />
        )}

        {!isEditing && canAssign && (
          <div className="space-y-1">
            <label htmlFor="lead-assignee" className="block text-xs font-medium text-stone-700">
              Assign Sales Representative
            </label>
            <select
              id="lead-assignee"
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

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            {isEditing ? 'Save Changes' : 'Create Lead'}
          </Button>
        </div>
      </form>
    </Modal>
  );
}
