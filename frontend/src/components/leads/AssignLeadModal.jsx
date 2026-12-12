import { useEffect, useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function AssignLeadModal({ open, lead, salesReps = [], onClose, onConfirm }) {
  const [selectedRep, setSelectedRep] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  useEffect(() => {
    if (!open || !lead) return;
    setError(null);
    setSelectedRep(lead.assignedTo?._id || lead.assignedTo || '');
  }, [open, lead]);

  if (!lead) return null;

  const handleSubmit = async (event) => {
    event.preventDefault();
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(lead._id, selectedRep || null);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to assign lead.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Assign Sales Lead"
      subtitle={`Set Sales Representative ownership for ${lead.title || 'this opportunity'}.`}
      maxWidth="max-w-md"
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {error && <Alert variant="error" message={error.message} details={error.details} />}

        <div className="space-y-1">
          <label htmlFor="assign-lead-rep" className="block text-xs font-medium text-stone-700">
            Sales Representative
          </label>
          <select
            id="assign-lead-rep"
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
