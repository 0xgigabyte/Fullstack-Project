import { Link } from 'react-router-dom';
import { Building2, Mail, Phone, User } from 'lucide-react';
import { formatDate } from '../../utils/formatters';
import { Button } from '../ui/Button';
import { Modal } from '../ui/Modal';

export function ContactDetailModal({ open, contact, onClose }) {
  if (!contact) return null;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={`${contact.firstName} ${contact.lastName}`}
      subtitle={contact.designation || 'Stakeholder Contact'}
      maxWidth="max-w-md"
    >
      <div className="space-y-4 text-sm">
        <div className="space-y-2.5 rounded-md border border-hairline bg-canvas p-4">
          <div className="flex items-center gap-2.5 text-stone-700">
            <Building2 className="h-4 w-4 text-stone-400" />
            {contact.companyId?._id ? (
              <Link
                to={`/companies/${contact.companyId._id}`}
                onClick={onClose}
                className="font-medium text-accent hover:underline"
              >
                {contact.companyId.name}
              </Link>
            ) : (
              <span>Unlinked Company</span>
            )}
          </div>
          <div className="flex items-center gap-2.5 text-stone-700">
            <Mail className="h-4 w-4 text-stone-400" />
            <span>{contact.email}</span>
          </div>
          <div className="flex items-center gap-2.5 text-stone-700">
            <Phone className="h-4 w-4 text-stone-400" />
            <span>{contact.phone || 'Not provided'}</span>
          </div>
          <div className="flex items-center gap-2.5 text-stone-700">
            <User className="h-4 w-4 text-stone-400" />
            <span>Added {formatDate(contact.createdAt)}</span>
          </div>
        </div>

        <div className="flex justify-end border-t border-hairline pt-3">
          <Button variant="secondary" onClick={onClose}>
            Close
          </Button>
        </div>
      </div>
    </Modal>
  );
}
