import { useEffect, useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function AssignCompanyModal({ open, company, salesReps = [], onClose, onConfirm }) {
  const [selectedRep, setSelectedRep] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || !company) return;
    setError(null);
    setSelectedRep(company.assignedTo?._id || company.assignedTo || '');
  }, [open, company]);

  if (!company) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(company._id, selectedRep || null);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to update company assignment.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign Account Owner"
      subtitle={`Set Sales Representative ownership for ${company.name}.`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="error" message={error.message} details={error.details} />}

        <div className="space-y-1">
          <label htmlFor="assign-rep-select" className="block text-xs font-medium text-stone-700">
            Sales Representative
          </label>
          <select
            id="assign-rep-select"
            value={selectedRep}
            onChange={(e) => setSelectedRep(e.target.value)}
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

        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button type="submit" loading={submitting}>
            Save Assignment
          </Button>
        </div>
      </form>
    </Modal>
  );
}
