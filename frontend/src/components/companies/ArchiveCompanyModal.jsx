import { useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ArchiveCompanyModal({ open, company, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!company) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(company._id);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to archive company.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Archive Company Account"
      subtitle="Archived companies are hidden from default listings while preserving historical references."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {error && <Alert variant="error" message={error.message} />}
        <p className="text-sm text-stone-700">
          Archive <span className="font-semibold text-stone-900">{company.name}</span>? It will no
          longer appear in standard account searches or campaign targeting.
        </p>
        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleConfirm}>
            Archive Company
          </Button>
        </div>
      </div>
    </Modal>
  );
}
