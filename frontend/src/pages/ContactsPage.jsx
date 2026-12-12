import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Archive, ContactRound, Pencil, Plus, RotateCcw, Search } from 'lucide-react';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { listCompanies } from '../services/companyService';
import {
  archiveContact,
  createContact,
  listContacts,
  updateContact,
} from '../services/contactService';
import { extractApiError } from '../utils/errorUtils';
import { formatDate } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { ArchiveContactModal } from '../components/contacts/ArchiveContactModal';
import { ContactDetailModal } from '../components/contacts/ContactDetailModal';
import { ContactFormModal } from '../components/contacts/ContactFormModal';

export function ContactsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCompanyId = searchParams.get('companyId') || '';

  const isAdmin = user?.role === ROLES.ADMIN;
  const isSalesManager = user?.role === ROLES.SALES_MANAGER;
  const isSalesRep = user?.role === ROLES.SALES_REPRESENTATIVE;

  const canWrite = isAdmin || isSalesManager || isSalesRep;
  const canArchive = isAdmin || isSalesManager;

  const [contacts, setContacts] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingContact, setEditingContact] = useState(null);
  const [viewingContact, setViewingContact] = useState(null);
  const [archivingContact, setArchivingContact] = useState(null);

  const hasFilters = Boolean(searchInput || companyId);

  const loadContacts = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [sortBy, sortOrder] = sortOption.split(':');
      const result = await listContacts({
        page,
        limit: 10,
        search: debouncedSearch,
        companyId,
        sortBy,
        sortOrder,
      });
      setContacts(result.contacts);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load contacts.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, companyId, sortOption]);

  const loadCompanyOptions = useCallback(async () => {
    try {
      const result = await listCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' });
      setCompanies(result.companies);
    } catch {
      setCompanies([]);
    }
  }, []);

  useEffect(() => {
    loadContacts();
  }, [loadContacts]);

  useEffect(() => {
    loadCompanyOptions();
  }, [loadCompanyOptions]);

  const handleSave = async (payload) => {
    if (editingContact) {
      await updateContact(editingContact._id, payload);
      setFeedback(`Updated contact ${payload.firstName} ${payload.lastName}.`);
    } else {
      await createContact(payload);
      setFeedback(`Added contact ${payload.firstName} ${payload.lastName}.`);
    }
    await loadContacts();
  };

  const handleArchive = async (contactId) => {
    await archiveContact(contactId);
    setFeedback('Contact archived.');
    await loadContacts();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
            Contacts Directory
          </h2>
          <p className="text-xs text-stone-500">
            {isSalesRep
              ? 'Manage stakeholder contacts belonging to your assigned companies.'
              : 'Manage business stakeholders across prospect and customer accounts.'}
          </p>
        </div>

        {canWrite && (
          <Button
            onClick={() => {
              setEditingContact(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Contact
          </Button>
        )}
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <div className="rounded-md border border-hairline bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline p-4">
          <div className="relative min-w-[220px] flex-1">
            <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <input
              type="search"
              value={searchInput}
              onChange={(e) => {
                setSearchInput(e.target.value);
                setPage(1);
              }}
              placeholder="Search name, email, or designation..."
              aria-label="Search contacts"
              className="block h-9 w-full rounded-md border border-hairline bg-white pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>

          <select
            value={companyId}
            onChange={(e) => {
              setCompanyId(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by company"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            <option value="">All Companies</option>
            {companies.map((c) => (
              <option key={c._id} value={c._id}>
                {c.name}
              </option>
            ))}
          </select>

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort contacts"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            <option value="createdAt:desc">Sort: Newest Added</option>
            <option value="firstName:asc">Sort: First Name (A to Z)</option>
            <option value="lastName:asc">Sort: Last Name (A to Z)</option>
          </select>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput('');
                setCompanyId('');
                setPage(1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading contacts..." />
        ) : contacts.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-500">
              <ContactRound className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-900">
              {hasFilters ? 'No contacts match the active filters' : 'No contacts recorded yet'}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {hasFilters
                ? 'Try clearing your search or selecting another company.'
                : 'Add a stakeholder contact linked to an existing company account.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Contact</th>
                    <th className="px-4 py-3">Designation</th>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Phone</th>
                    <th className="px-4 py-3">Added</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-white">
                  {contacts.map((contact) => (
                    <tr key={contact._id} className="hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <button
                          type="button"
                          onClick={() => setViewingContact(contact)}
                          className="font-medium text-stone-900 hover:text-accent hover:underline"
                        >
                          {contact.firstName} {contact.lastName}
                        </button>
                        <div className="text-xs text-stone-500">{contact.email}</div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">
                        {contact.designation || 'Not specified'}
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {contact.companyId?._id ? (
                          <Link
                            to={`/companies/${contact.companyId._id}`}
                            className="font-medium text-accent hover:underline"
                          >
                            {contact.companyId.name}
                          </Link>
                        ) : (
                          <span className="text-stone-500">Unknown</span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-stone-600">
                        {contact.phone || 'Not provided'}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-stone-500">
                        {formatDate(contact.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => setViewingContact(contact)}
                          >
                            View
                          </Button>
                          {canWrite && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingContact(contact);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${contact.firstName} ${contact.lastName}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canArchive && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setArchivingContact(contact)}
                              aria-label={`Archive ${contact.firstName} ${contact.lastName}`}
                              className="text-rose-700 hover:bg-rose-50 hover:text-rose-800"
                            >
                              <Archive className="h-3.5 w-3.5" />
                            </Button>
                          )}
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      {canWrite && (
        <ContactFormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSave}
          initialContact={editingContact}
          companies={companies}
          defaultCompanyId={companyId}
        />
      )}

      <ContactDetailModal
        open={Boolean(viewingContact)}
        contact={viewingContact}
        onClose={() => setViewingContact(null)}
      />

      {canArchive && (
        <ArchiveContactModal
          open={Boolean(archivingContact)}
          contact={archivingContact}
          onClose={() => setArchivingContact(null)}
          onConfirm={handleArchive}
        />
      )}
    </div>
  );
}
