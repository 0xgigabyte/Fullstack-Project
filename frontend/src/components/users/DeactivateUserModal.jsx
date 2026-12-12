import { useState } from 'react';
import { extractApiError } from '../../utils/errorUtils';
import { Alert } from '../ui/Alert';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function DeactivateUserModal({ open, user, onClose, onConfirm }) {
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState(null);

  if (!user) return null;

  const handleConfirm = async () => {
    setSubmitting(true);
    setError(null);
    try {
      await onConfirm(user._id);
      onClose();
    } catch (err) {
      setError(extractApiError(err, 'Unable to deactivate user.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Deactivate User Account"
      subtitle="Historical records owned by this user remain intact."
      maxWidth="max-w-md"
    >
      <div className="space-y-4">
        {error && <Alert variant="error" message={error.message} />}
        <p className="text-sm text-slate-700">
          Deactivate <span className="font-semibold text-slate-900">{user.name}</span> ({user.email})?
          They will no longer be able to sign in or access protected MarketPulse APIs.
        </p>
        <div className="flex items-center justify-end gap-2.5 border-t border-slate-200 pt-4">
          <Button variant="secondary" onClick={onClose} disabled={submitting}>
            Cancel
          </Button>
          <Button variant="danger" loading={submitting} onClick={handleConfirm}>
            Deactivate User
          </Button>
        </div>
      </div>
    </Modal>
  );
}
