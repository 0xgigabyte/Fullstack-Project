import { useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ArchiveLeadModal({ open, lead, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!lead) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(lead._id);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to archive lead.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Archive Sales Lead"
      subtitle="Archived leads are removed from active pipeline listings."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {error && <Alert variant="error" message={error.message} />}
        <p className="text-sm text-stone-700">
          Archive <span className="font-semibold text-stone-900">{lead.title || 'this lead'}</span>?
        </p>
        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleConfirm}>
            Archive Lead
          </Button>
        </div>
      </div>
    </Modal>
  );
}
