import { useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ArchiveContactModal({ open, contact, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!contact) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(contact._id);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to archive contact.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Archive Contact"
      subtitle="Contacts linked to active leads cannot be archived."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {error && <Alert variant="error" message={error.message} />}
        <p className="text-sm text-stone-700">
          Archive <span className="font-semibold text-stone-900">{contact.firstName} {contact.lastName}</span> ({contact.email})?
          They will be hidden from active contact directories.
        </p>
        <div className="flex items-center justify-end gap-2.5 border-t border-hairline pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleConfirm}>
            Archive Contact
          </Button>
        </div>
      </div>
    </Modal>
  );
}
