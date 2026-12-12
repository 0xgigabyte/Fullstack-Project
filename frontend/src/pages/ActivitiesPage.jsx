import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Activity, Link2, RotateCcw, Undo2 } from 'lucide-react';
import { ACTIVITY_ENTRY_TYPES, ACTIVITY_EVENT_TYPES } from '../constants/activity';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import {
  associateVisitor,
  listActivities,
  reverseActivity,
} from '../services/activityService';
import { listCompanies } from '../services/companyService';
import { extractApiError } from '../utils/errorUtils';
import { formatDateTime } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { Modal } from '../components/ui/Modal';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';

export function ActivitiesPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCompanyId = searchParams.get('companyId') || '';

  const canAssociate =
    user?.role === ROLES.ADMIN ||
    user?.role === ROLES.SALES_MANAGER ||
    user?.role === ROLES.SALES_REPRESENTATIVE;
  const canReverse = user?.role === ROLES.ADMIN || user?.role === ROLES.SALES_MANAGER;

  const [activities, setActivities] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 15, total: 0, totalPages: 1 });

  const [companyId, setCompanyId] = useState(initialCompanyId);
  const [eventType, setEventType] = useState('');
  const [entryType, setEntryType] = useState('');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [associateModalOpen, setAssociateModalOpen] = useState(false);
  const [assocForm, setAssocForm] = useState({ visitorId: '', companyId: '' });
  const [assocSubmitting, setAssocSubmitting] = useState(false);
  const [assocError, setAssocError] = useState(null);

  const [reversingTarget, setReversingTarget] = useState(null);
  const [reverseReason, setReverseReason] = useState('');
  const [reverseSubmitting, setReverseSubmitting] = useState(false);
  const [reverseError, setReverseError] = useState(null);

  const hasFilters = Boolean(companyId || eventType || entryType);

  const loadActivities = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await listActivities({
        page,
        limit: 15,
        companyId,
        eventType,
        entryType,
      });
      setActivities(result.activities);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load activity stream.'));
    } finally {
      setLoading(false);
    }
  }, [page, companyId, eventType, entryType]);

  const loadCompanyOptions = useCallback(async () => {
    try {
      const res = await listCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' });
      setCompanies(res.companies);
    } catch {
      setCompanies([]);
    }
  }, []);

  useEffect(() => {
    loadActivities();
  }, [loadActivities]);

  useEffect(() => {
    loadCompanyOptions();
  }, [loadCompanyOptions]);

  const handleAssociateSubmit = async (event) => {
    event.preventDefault();
    if (!assocForm.visitorId.trim() || !assocForm.companyId) {
      setAssocError('Both visitor ID and target company are required.');
      return;
    }
    setAssocSubmitting(true);
    setAssocError(null);
    try {
      const res = await associateVisitor({
        visitorId: assocForm.visitorId.trim(),
        companyId: assocForm.companyId,
      });
      setAssociateModalOpen(false);
      setAssocForm({ visitorId: '', companyId: '' });
      setFeedback(
        `Linked ${res.associatedCount} visitor event(s). Updated intent score: ${res.companyIntent.intentScore} (${res.companyIntent.intentLevel}).`
      );
      await loadActivities();
    } catch (err) {
      setAssocError(extractApiError(err, 'Unable to associate visitor events.').message);
    } finally {
      setAssocSubmitting(false);
    }
  };

  const handleReverseSubmit = async (event) => {
    event.preventDefault();
    if (reverseReason.trim().length < 3) {
      setReverseError('Provide a brief reason (at least 3 characters).');
      return;
    }
    setReverseSubmitting(true);
    setReverseError(null);
    try {
      const res = await reverseActivity(reversingTarget._id, reverseReason.trim());
      setReversingTarget(null);
      setReverseReason('');
      setFeedback(
        `Reversed event points. Updated company intent score: ${res.companyIntent.intentScore} (${res.companyIntent.intentLevel}).`
      );
      await loadActivities();
    } catch (err) {
      setReverseError(extractApiError(err, 'Unable to reverse activity.').message);
    } finally {
      setReverseSubmitting(false);
    }
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
            Website Activity and Intent Ledger
          </h2>
          <p className="text-xs text-stone-500">
            Auditable append-only engagement events ingested from tracked web sessions and backend
            scoring calculations.
          </p>
        </div>

        {canAssociate && (
          <Button
            variant="secondary"
            size="sm"
            onClick={() => {
              setAssocError(null);
              setAssocForm({ visitorId: '', companyId: companies[0]?._id || '' });
              setAssociateModalOpen(true);
            }}
          >
            <Link2 className="h-3.5 w-3.5" />
            Associate Anonymous Visitor
          </Button>
        )}
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <div className="rounded-md border border-hairline bg-white">
        <div className="flex flex-wrap items-center gap-3 border-b border-hairline p-4">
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
            value={eventType}
            onChange={(e) => {
              setEventType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by event type"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            <option value="">All Event Types</option>
            {ACTIVITY_EVENT_TYPES.map((ev) => (
              <option key={ev} value={ev}>
                {ev}
              </option>
            ))}
          </select>

          <select
            value={entryType}
            onChange={(e) => {
              setEntryType(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by ledger entry"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            <option value="">All Ledger Entries</option>
            {ACTIVITY_ENTRY_TYPES.map((et) => (
              <option key={et} value={et}>
                {et}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setCompanyId('');
                setEventType('');
                setEntryType('');
                setPage(1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading activity ledger..." />
        ) : activities.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-500">
              <Activity className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-900">
              {hasFilters ? 'No activities match the selected filters' : 'No tracked activities yet'}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              Events sent to POST /api/activities will appear here with backend-computed intent
              points.
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Event</th>
                    <th className="px-4 py-3">Account / Visitor</th>
                    <th className="px-4 py-3">Page</th>
                    <th className="px-4 py-3">Points</th>
                    <th className="px-4 py-3">Occurred At</th>
                    {canReverse && <th className="px-4 py-3 text-right">Ledger</th>}
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-white">
                  {activities.map((item) => (
                    <tr key={item._id} className="hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-medium text-stone-900">{item.eventType}</span>
                          {item.entryType === 'Reversal' && (
                            <Badge className="border-rose-200 bg-rose-50 text-rose-700">
                              Reversal
                            </Badge>
                          )}
                        </div>
                        <p className="mt-0.5 text-[11px] text-stone-500">
                          Session: {item.sessionId}
                        </p>
                      </td>
                      <td className="px-4 py-3 text-xs">
                        {item.companyId?._id ? (
                          <Link
                            to={`/companies/${item.companyId._id}`}
                            className="font-medium text-accent hover:underline"
                          >
                            {item.companyId.name}
                          </Link>
                        ) : (
                          <span className="font-medium text-stone-600">
                            Anonymous ({item.visitorId || 'Unknown'})
                          </span>
                        )}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-700">{item.visitedPage}</td>
                      <td className="px-4 py-3">
                        <Badge
                          className={
                            item.pointsAwarded > 0
                              ? 'border-emerald-200 bg-emerald-50 text-emerald-800'
                              : item.pointsAwarded < 0
                                ? 'border-rose-200 bg-rose-50 text-rose-700'
                                : 'border-hairline bg-stone-100 text-stone-600'
                          }
                        >
                          {item.pointsAwarded > 0 ? `+${item.pointsAwarded}` : item.pointsAwarded}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-stone-500">
                        {formatDateTime(item.occurredAt)}
                      </td>
                      {canReverse && (
                        <td className="px-4 py-3 text-right">
                          {item.entryType === 'Event' &&
                            item.companyId &&
                            item.pointsAwarded > 0 && (
                              <Button
                                variant="ghost"
                                size="sm"
                                onClick={() => {
                                  setReverseError(null);
                                  setReverseReason('');
                                  setReversingTarget(item);
                                }}
                                aria-label={`Reverse ${item.eventType}`}
                              >
                                <Undo2 className="h-3.5 w-3.5" />
                                Reverse
                              </Button>
                            )}
                        </td>
                      )}
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
            <Pagination pagination={pagination} onPageChange={setPage} />
          </>
        )}
      </div>

      <Modal
        open={associateModalOpen}
        onClose={() => setAssociateModalOpen(false)}
        title="Associate Anonymous Visitor"
        subtitle="Link unattributed visitorId events to a verified company and recalculate intent."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleAssociateSubmit} className="space-y-4">
          {assocError && <Alert variant="error" message={assocError} />}
          <Input
            label="Visitor ID"
            name="visitorId"
            required
            value={assocForm.visitorId}
            onChange={(e) => setAssocForm((prev) => ({ ...prev, visitorId: e.target.value }))}
            placeholder="vis_abc123"
          />
          <div className="space-y-1">
            <label htmlFor="assoc-company" className="block text-xs font-medium text-stone-700">
              Target Company<span className="ml-0.5 text-rose-700">*</span>
            </label>
            <select
              id="assoc-company"
              value={assocForm.companyId}
              onChange={(e) => setAssocForm((prev) => ({ ...prev, companyId: e.target.value }))}
              className="block h-9 w-full rounded-md border border-hairline bg-white px-3 text-sm text-stone-900 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              <option value="">Select company</option>
              {companies.map((c) => (
                <option key={c._id} value={c._id}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <Button variant="secondary" onClick={() => setAssociateModalOpen(false)}>
              Cancel
            </Button>
            <Button type="submit" loading={assocSubmitting}>
              Associate Events
            </Button>
          </div>
        </form>
      </Modal>

      <Modal
        open={Boolean(reversingTarget)}
        onClose={() => setReversingTarget(null)}
        title="Reverse Activity Points"
        subtitle="Creates an append-only Reversal entry without deleting historical audit records."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleReverseSubmit} className="space-y-4">
          {reverseError && <Alert variant="error" message={reverseError} />}
          <p className="text-xs text-stone-600">
            Reversing <span className="font-semibold text-stone-900">{reversingTarget?.eventType}</span>{' '}
            ({reversingTarget?.pointsAwarded} pts) will recalculate the company intent score.
          </p>
          <Input
            label="Reason for Reversal"
            name="reason"
            required
            value={reverseReason}
            onChange={(e) => setReverseReason(e.target.value)}
            placeholder="Internal QA test visit"
          />
          <div className="flex justify-end gap-2 border-t border-hairline pt-4">
            <Button variant="secondary" onClick={() => setReversingTarget(null)}>
              Cancel
            </Button>
            <Button type="submit" variant="danger" loading={reverseSubmitting}>
              Confirm Reversal
            </Button>
          </div>
        </form>
      </Modal>
    </div>
  );
}
