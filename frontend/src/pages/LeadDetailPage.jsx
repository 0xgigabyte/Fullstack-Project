import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Archive, ArrowLeft, Building2, Mail, Pencil, Send, UserCheck } from 'lucide-react';
import { LEAD_STATUSES, LEAD_STATUS_STYLES } from '../constants/lead';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import {
  addLeadNote,
  archiveLead,
  assignLead,
  getLeadById,
  updateLead,
  updateLeadStatus,
} from '../services/leadService';
import { listUsers } from '../services/userService';
import { extractApiError } from '../utils/errorUtils';
import { formatCurrency, formatDate, formatDateTime } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { ArchiveLeadModal } from '../components/leads/ArchiveLeadModal';
import { AssignLeadModal } from '../components/leads/AssignLeadModal';
import { LeadFormModal } from '../components/leads/LeadFormModal';

export function LeadDetailPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const canAssign = user?.role === ROLES.ADMIN || user?.role === ROLES.SALES_MANAGER;
  const canArchive = user?.role === ROLES.ADMIN || user?.role === ROLES.SALES_MANAGER;

  const [lead, setLead] = useState(null);
  const [salesReps, setSalesReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [selectedStage, setSelectedStage] = useState('New');
  const [lostReason, setLostReason] = useState('');
  const [updatingStage, setUpdatingStage] = useState(false);

  const [noteBody, setNoteBody] = useState('');
  const [addingNote, setAddingNote] = useState(false);

  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const loadLead = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getLeadById(id);
      setLead(data);
      setSelectedStage(data.status);
      setLostReason(data.lostReason || '');
    } catch (err) {
      setError(extractApiError(err, 'Unable to load lead details.'));
    } finally {
      setLoading(false);
    }
  }, [id]);

  const loadReps = useCallback(async () => {
    if (!canAssign) return;
    try {
      const res = await listUsers({
        role: ROLES.SALES_REPRESENTATIVE,
        isActive: true,
        limit: 100,
      });
      setSalesReps(res.users);
    } catch {
      setSalesReps([]);
    }
  }, [canAssign]);

  useEffect(() => {
    loadLead();
  }, [loadLead]);

  useEffect(() => {
    loadReps();
  }, [loadReps]);

  const handleStageUpdate = async () => {
    setUpdatingStage(true);
    setError(null);
    try {
      const updated = await updateLeadStatus(id, {
        status: selectedStage,
        lostReason: selectedStage === 'Lost' ? lostReason.trim() || null : null,
      });
      setLead(updated);
      setFeedback(`Lead moved to stage ${updated.status}.`);
    } catch (err) {
      setError(extractApiError(err, 'Failed to update lead stage.'));
    } finally {
      setUpdatingStage(false);
    }
  };

  const handleAddNote = async (event) => {
    event.preventDefault();
    if (!noteBody.trim()) return;
    setAddingNote(true);
    setError(null);
    try {
      const updated = await addLeadNote(id, noteBody.trim());
      setLead(updated);
      setNoteBody('');
      setFeedback('Sales note added.');
    } catch (err) {
      setError(extractApiError(err, 'Failed to add note.'));
    } finally {
      setAddingNote(false);
    }
  };

  const handleEdit = async (payload) => {
    const updated = await updateLead(id, payload);
    setLead(updated);
    setSelectedStage(updated.status);
    setFeedback('Lead details updated.');
  };

  const handleAssign = async (leadId, assignedTo) => {
    const updated = await assignLead(leadId, assignedTo);
    setLead(updated);
    setFeedback('Lead assignment updated.');
  };

  const handleArchive = async (leadId) => {
    await archiveLead(leadId);
    navigate('/leads', { replace: true });
  };

  if (loading) return <Spinner label="Loading lead details..." />;

  if (error && !lead) {
    return (
      <div className="space-y-4">
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </Link>
        <Alert variant="error" message={error.message} details={error.details} />
      </div>
    );
  }

  if (!lead) return null;

  const sortedNotes = [...(lead.notes || [])].sort(
    (a, b) => new Date(b.createdAt) - new Date(a.createdAt)
  );

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/leads"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Leads
        </Link>

        <div className="flex flex-wrap items-center gap-2">
          {canAssign && (
            <Button variant="secondary" size="sm" onClick={() => setAssignOpen(true)}>
              <UserCheck className="h-3.5 w-3.5" />
              Assign Rep
            </Button>
          )}
          <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
            <Pencil className="h-3.5 w-3.5" />
            Edit Lead
          </Button>
          {canArchive && (
            <Button variant="danger" size="sm" onClick={() => setArchiveOpen(true)}>
              <Archive className="h-3.5 w-3.5" />
              Archive
            </Button>
          )}
        </div>
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-1.5">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-stone-900">
                {lead.title || 'Untitled Opportunity'}
              </h2>
              <Badge className={LEAD_STATUS_STYLES[lead.status] || undefined}>{lead.status}</Badge>
            </div>
            <p className="text-xs text-stone-500">
              Source: <span className="font-medium text-stone-700">{lead.source}</span> | Created{' '}
              {formatDate(lead.createdAt)}
            </p>
          </div>

          <div className="rounded-md border border-hairline bg-canvas px-4 py-3 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Estimated Value
            </p>
            <p className="mt-0.5 font-display text-2xl font-bold tabular-nums text-stone-900">
              {formatCurrency(lead.estimatedValue)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Pipeline Stage Progression
            </h3>
            <p className="mt-0.5 text-xs text-stone-500">
              Move this opportunity across the seven sales stages. Converting a lead marks the
              company account as Customer if currently Prospect.
            </p>

            <div className="mt-4 flex flex-wrap gap-1.5">
              {LEAD_STATUSES.map((stage) => (
                <button
                  key={stage}
                  type="button"
                  onClick={() => setSelectedStage(stage)}
                  className={`rounded-md border px-3 py-1.5 text-xs font-medium transition-colors ${
                    selectedStage === stage
                      ? 'border-accent bg-accent text-white'
                      : 'border-hairline bg-canvas text-stone-700 hover:bg-stone-100'
                  }`}
                >
                  {stage}
                </button>
              ))}
            </div>

            {selectedStage === 'Lost' && (
              <div className="mt-3">
                <label htmlFor="lost-reason" className="block text-xs font-medium text-stone-700">
                  Lost Reason (Optional)
                </label>
                <input
                  id="lost-reason"
                  type="text"
                  value={lostReason}
                  onChange={(e) => setLostReason(e.target.value)}
                  placeholder="Competitor selected or budget deferred"
                  className="mt-1 block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
                />
              </div>
            )}

            <div className="mt-4 flex justify-end">
              <Button
                size="sm"
                loading={updatingStage}
                disabled={selectedStage === lead.status && (selectedStage !== 'Lost' || lostReason === (lead.lostReason || ''))}
                onClick={handleStageUpdate}
              >
                Update Stage
              </Button>
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Sales Notes ({sortedNotes.length})
            </h3>
            <form onSubmit={handleAddNote} className="mt-3 space-y-2.5">
              <textarea
                rows={3}
                value={noteBody}
                onChange={(e) => setNoteBody(e.target.value)}
                placeholder="Record a call summary, discovery takeaway, or next step..."
                aria-label="Add sales note"
                className="block w-full rounded-md border border-hairline bg-white p-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
              <div className="flex justify-end">
                <Button type="submit" size="sm" loading={addingNote} disabled={!noteBody.trim()}>
                  <Send className="h-3.5 w-3.5" />
                  Add Note
                </Button>
              </div>
            </form>

            <div className="mt-5 divide-y divide-hairline border-t border-hairline">
              {sortedNotes.length === 0 ? (
                <p className="py-5 text-xs text-stone-500">No notes recorded for this lead yet.</p>
              ) : (
                sortedNotes.map((note, idx) => (
                  <div key={note._id || idx} className="py-3.5">
                    <div className="flex items-center justify-between text-xs text-stone-500">
                      <span className="font-medium text-stone-800">
                        {note.authorId?.name || 'Team Member'}
                      </span>
                      <span className="tabular-nums">{formatDateTime(note.createdAt)}</span>
                    </div>
                    <p className="mt-1 whitespace-pre-line text-sm text-stone-700">{note.body}</p>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Company and Primary Contact
            </h3>
            <div className="mt-3 space-y-3 text-xs">
              <div className="rounded-md border border-hairline bg-canvas p-3">
                <div className="flex items-center gap-2 text-stone-500">
                  <Building2 className="h-3.5 w-3.5" />
                  <span>Account</span>
                </div>
                {lead.companyId?._id ? (
                  <Link
                    to={`/companies/${lead.companyId._id}`}
                    className="mt-1 block text-sm font-medium text-accent hover:underline"
                  >
                    {lead.companyId.name}
                  </Link>
                ) : (
                  <p className="mt-1 text-sm font-medium text-stone-900">Unknown Company</p>
                )}
                {lead.companyId?.industry && (
                  <p className="mt-0.5 text-stone-500">
                    {lead.companyId.industry} ({lead.companyId.status})
                  </p>
                )}
              </div>

              <div className="rounded-md border border-hairline bg-canvas p-3">
                <div className="flex items-center gap-2 text-stone-500">
                  <Mail className="h-3.5 w-3.5" />
                  <span>Primary Contact</span>
                </div>
                <p className="mt-1 text-sm font-medium text-stone-900">
                  {lead.contactId
                    ? `${lead.contactId.firstName} ${lead.contactId.lastName}`
                    : 'Not linked'}
                </p>
                {lead.contactId?.designation && (
                  <p className="text-stone-600">{lead.contactId.designation}</p>
                )}
                {lead.contactId?.email && <p className="text-stone-500">{lead.contactId.email}</p>}
              </div>
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Ownership and Lifecycle
            </h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-stone-500">Assigned Rep</dt>
                <dd className="font-medium text-stone-900">
                  {lead.assignedTo?.name || 'Unassigned'}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-stone-500">Created By</dt>
                <dd className="font-medium text-stone-800">{lead.createdBy?.name || 'System'}</dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-stone-500">Converted On</dt>
                <dd className="font-medium text-stone-800">
                  {lead.convertedAt ? formatDateTime(lead.convertedAt) : 'Not converted'}
                </dd>
              </div>
              {lead.status === 'Lost' && lead.lostReason && (
                <div className="border-t border-hairline pt-2">
                  <dt className="text-stone-500">Lost Reason</dt>
                  <dd className="mt-0.5 text-stone-800">{lead.lostReason}</dd>
                </div>
              )}
            </dl>
          </section>
        </aside>
      </div>

      <LeadFormModal
        open={editOpen}
        onClose={() => setEditOpen(false)}
        onSubmit={handleEdit}
        initialLead={lead}
      />

      {canAssign && (
        <AssignLeadModal
          open={assignOpen}
          lead={lead}
          salesReps={salesReps}
          onClose={() => setAssignOpen(false)}
          onConfirm={handleAssign}
        />
      )}

      {canArchive && (
        <ArchiveLeadModal
          open={archiveOpen}
          lead={lead}
          onClose={() => setArchiveOpen(false)}
          onConfirm={handleArchive}
        />
      )}
    </div>
  );
}
