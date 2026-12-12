import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import {
  Archive,
  ArrowLeft,
  ExternalLink,
  Globe,
  MapPin,
  Pencil,
  UserCheck,
} from 'lucide-react';
import {
  COMPANY_STATUS_STYLES,
  INTENT_LEVEL_STYLES,
} from '../constants/company';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import {
  archiveCompany,
  assignCompany,
  getCompanyById,
  updateCompany,
} from '../services/companyService';
import { getCompanyIntent, listActivities } from '../services/activityService';
import { listUsers } from '../services/userService';
import { extractApiError } from '../utils/errorUtils';
import { formatCurrency, formatDate, formatDateTime, formatNumber } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Spinner } from '../components/ui/Spinner';
import { ArchiveCompanyModal } from '../components/companies/ArchiveCompanyModal';
import { AssignCompanyModal } from '../components/companies/AssignCompanyModal';
import { CompanyFormModal } from '../components/companies/CompanyFormModal';

export function CompanyDetailPage() {
  const { id } = useParams();
  const [searchParams] = useSearchParams();
  const navigate = useNavigate();
  const { user } = useAuth();

  const isAdmin = user?.role === ROLES.ADMIN;
  const isSalesManager = user?.role === ROLES.SALES_MANAGER;
  const canEdit = isAdmin || isSalesManager;
  const canAssign = isAdmin || isSalesManager;
  const canArchive = isAdmin;

  const includeArchived = isAdmin && searchParams.get('includeArchived') === 'true';

  const [company, setCompany] = useState(null);
  const [summary, setSummary] = useState({ contactsCount: 0, openLeadsCount: 0, activitiesCount: 0 });
  const [intentData, setIntentData] = useState(null);
  const [activities, setActivities] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [editOpen, setEditOpen] = useState(false);
  const [assignOpen, setAssignOpen] = useState(false);
  const [archiveOpen, setArchiveOpen] = useState(false);

  const loadCompany = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const data = await getCompanyById(id, includeArchived ? { includeArchived: true } : {});
      setCompany(data.company);
      setSummary(data.summary || { contactsCount: 0, openLeadsCount: 0, activitiesCount: 0 });

      if (!data.company?.isArchived) {
        const [intentRes, actRes] = await Promise.all([
          getCompanyIntent(id).catch(() => null),
          listActivities({ companyId: id, limit: 6 }).catch(() => ({ activities: [] })),
        ]);
        setIntentData(intentRes);
        setActivities(actRes.activities || []);
      } else {
        setIntentData(null);
        setActivities([]);
      }
    } catch (err) {
      setError(extractApiError(err, 'Unable to load company details.'));
    } finally {
      setLoading(false);
    }
  }, [id, includeArchived]);

  const loadSalesReps = useCallback(async () => {
    if (!canAssign) return;
    try {
      const result = await listUsers({
        role: ROLES.SALES_REPRESENTATIVE,
        isActive: true,
        limit: 100,
      });
      setSalesReps(result.users);
    } catch {
      setSalesReps([]);
    }
  }, [canAssign]);

  useEffect(() => {
    loadCompany();
  }, [loadCompany]);

  useEffect(() => {
    loadSalesReps();
  }, [loadSalesReps]);

  const handleUpdate = async (payload) => {
    await updateCompany(id, payload);
    setFeedback('Company details updated.');
    await loadCompany();
  };

  const handleAssign = async (companyId, assignedTo) => {
    await assignCompany(companyId, assignedTo);
    setFeedback('Account owner updated.');
    await loadCompany();
  };

  const handleArchive = async (companyId) => {
    await archiveCompany(companyId);
    navigate('/companies', { replace: true });
  };

  if (loading) {
    return <Spinner label="Loading company profile..." />;
  }

  if (error) {
    return (
      <div className="space-y-4">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Companies
        </Link>
        <Alert variant="error" message={error.message} details={error.details} />
      </div>
    );
  }

  if (!company) return null;

  return (
    <div className="space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <Link
          to="/companies"
          className="inline-flex items-center gap-1.5 text-xs font-medium text-stone-600 hover:text-stone-900"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          Back to Companies
        </Link>

        {!company.isArchived && (
          <div className="flex flex-wrap items-center gap-2">
            {canAssign && (
              <Button variant="secondary" size="sm" onClick={() => setAssignOpen(true)}>
                <UserCheck className="h-3.5 w-3.5" />
                Assign Owner
              </Button>
            )}
            {canEdit && (
              <Button variant="secondary" size="sm" onClick={() => setEditOpen(true)}>
                <Pencil className="h-3.5 w-3.5" />
                Edit Company
              </Button>
            )}
            {canArchive && (
              <Button variant="danger" size="sm" onClick={() => setArchiveOpen(true)}>
                <Archive className="h-3.5 w-3.5" />
                Archive
              </Button>
            )}
          </div>
        )}
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}

      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="space-y-2">
            <div className="flex flex-wrap items-center gap-2.5">
              <h2 className="font-display text-2xl font-semibold tracking-tight text-stone-900">
                {company.name}
              </h2>
              <Badge className={COMPANY_STATUS_STYLES[company.status] || undefined}>
                {company.status}
              </Badge>
              {company.isArchived && (
                <Badge className="border-rose-200 bg-rose-50 text-rose-700">Archived</Badge>
              )}
            </div>
            <div className="flex flex-wrap items-center gap-4 text-xs text-stone-600">
              <span>{company.industry}</span>
              <span className="inline-flex items-center gap-1">
                <MapPin className="h-3.5 w-3.5 text-stone-400" />
                {company.location}
              </span>
              {company.website && (
                <a
                  href={company.website}
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex items-center gap-1 text-accent hover:underline"
                >
                  <Globe className="h-3.5 w-3.5" />
                  <span>{company.website}</span>
                  <ExternalLink className="h-3 w-3" />
                </a>
              )}
            </div>
          </div>

          <div className="rounded-md border border-hairline bg-canvas px-4 py-3 text-right">
            <p className="text-[11px] font-semibold uppercase tracking-wider text-stone-500">
              Buying Intent Score
            </p>
            <div className="mt-1 flex items-center justify-end gap-2">
              <span className="font-display text-2xl font-bold tabular-nums text-stone-900">
                {company.intentScore ?? 0}
              </span>
              <span className="text-xs text-stone-500">/ 100</span>
              <Badge className={INTENT_LEVEL_STYLES[company.intentLevel] || undefined}>
                {company.intentLevel || 'Low'}
              </Badge>
            </div>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-md border border-hairline bg-white">
            <div className="border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Firmographic Profile
              </h3>
            </div>
            <dl className="grid gap-4 p-5 text-sm sm:grid-cols-2">
              <div>
                <dt className="text-xs text-stone-500">Company Size</dt>
                <dd className="mt-0.5 font-medium text-stone-900">{company.companySize}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Employee Count</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-stone-900">
                  {formatNumber(company.employeeCount)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Estimated Annual Revenue</dt>
                <dd className="mt-0.5 font-medium tabular-nums text-stone-900">
                  {formatCurrency(company.annualRevenue)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Relationship Status</dt>
                <dd className="mt-0.5 font-medium text-stone-900">{company.status}</dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Added On</dt>
                <dd className="mt-0.5 font-medium text-stone-900">
                  {formatDate(company.createdAt)}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-stone-500">Created By</dt>
                <dd className="mt-0.5 font-medium text-stone-900">
                  {company.createdBy?.name || 'System'}
                </dd>
              </div>
            </dl>
          </section>

          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Account Contacts and Pipeline Summary
            </h3>
            <div className="mt-4 grid gap-4 sm:grid-cols-2">
              <Link
                to={`/contacts?companyId=${company._id}`}
                className="rounded-md border border-hairline bg-canvas p-4 transition-colors hover:border-accent"
              >
                <p className="text-xs text-stone-500">Active Contacts</p>
                <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
                  {summary.contactsCount}
                </p>
                <p className="mt-1 text-xs font-medium text-accent">View account contacts</p>
              </Link>

              {user?.role !== ROLES.MARKETING_MANAGER ? (
                <Link
                  to={`/leads?companyId=${company._id}`}
                  className="rounded-md border border-hairline bg-canvas p-4 transition-colors hover:border-accent"
                >
                  <p className="text-xs text-stone-500">Open Sales Leads</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
                    {summary.openLeadsCount}
                  </p>
                  <p className="mt-1 text-xs font-medium text-accent">View account leads</p>
                </Link>
              ) : (
                <div className="rounded-md border border-hairline bg-canvas p-4">
                  <p className="text-xs text-stone-500">Open Sales Leads</p>
                  <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
                    {summary.openLeadsCount}
                  </p>
                  <p className="mt-1 text-xs text-stone-500">Managed by sales roles</p>
                </div>
              )}
            </div>
            <p className="mt-3 text-xs text-stone-500">
              Recorded website activity events: <span className="font-medium text-stone-800">{summary.activitiesCount}</span>
            </p>
          </section>

          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-stone-900">
                  Buying Intent Score Breakdown
                </h3>
                <p className="text-xs text-stone-500">
                  Backend-calculated points per activity type (normalized max 100)
                </p>
              </div>
              {intentData && (
                <span className="text-xs font-medium tabular-nums text-stone-600">
                  Raw: {intentData.rawPoints} pts
                </span>
              )}
            </div>
            {!intentData || (intentData.breakdown || []).length === 0 ? (
              <p className="px-5 py-6 text-xs text-stone-500">
                No intent-scoring activities recorded for this company yet.
              </p>
            ) : (
              <div className="overflow-x-auto">
                <table className="min-w-full divide-y divide-hairline text-left text-xs">
                  <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                    <tr>
                      <th className="px-5 py-2.5">Activity Type</th>
                      <th className="px-5 py-2.5 text-right">Events</th>
                      <th className="px-5 py-2.5 text-right">Reversals</th>
                      <th className="px-5 py-2.5 text-right">Net Points</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-hairline">
                    {intentData.breakdown.map((row) => (
                      <tr key={row.eventType}>
                        <td className="px-5 py-2.5 font-medium text-stone-900">{row.eventType}</td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-stone-700">
                          {row.eventCount}
                        </td>
                        <td className="px-5 py-2.5 text-right tabular-nums text-stone-500">
                          {row.reversalCount}
                        </td>
                        <td className="px-5 py-2.5 text-right font-semibold tabular-nums text-accent">
                          +{row.netPoints}
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </section>

          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Website Activity Timeline
              </h3>
              <Link
                to={`/activities?companyId=${company._id}`}
                className="text-xs font-medium text-accent hover:underline"
              >
                View Full Activity Log
              </Link>
            </div>
            {activities.length === 0 ? (
              <p className="px-5 py-6 text-xs text-stone-500">
                No website engagement events recorded for this account yet.
              </p>
            ) : (
              <div className="divide-y divide-hairline">
                {activities.map((act) => (
                  <div key={act._id} className="flex items-center justify-between px-5 py-3 text-xs">
                    <div>
                      <p className="font-medium text-stone-900">
                        {act.eventType}
                        {act.entryType === 'Reversal' ? ' (Reversal)' : ''}
                      </p>
                      <p className="text-[11px] text-stone-500">
                        {act.visitedPage} | Session {act.sessionId} | {formatDateTime(act.occurredAt)}
                      </p>
                    </div>
                    <span
                      className={`font-semibold tabular-nums ${
                        act.pointsAwarded > 0
                          ? 'text-accent'
                          : act.pointsAwarded < 0
                            ? 'text-rose-700'
                            : 'text-stone-500'
                      }`}
                    >
                      {act.pointsAwarded > 0 ? `+${act.pointsAwarded}` : act.pointsAwarded}
                    </span>
                  </div>
                ))}
              </div>
            )}
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">Account Ownership</h3>
            <div className="mt-3 space-y-2 text-xs">
              <div>
                <p className="text-stone-500">Assigned Sales Representative</p>
                <p className="mt-0.5 text-sm font-medium text-stone-900">
                  {company.assignedTo?.name || 'Unassigned'}
                </p>
                {company.assignedTo?.email && (
                  <p className="text-stone-500">{company.assignedTo.email}</p>
                )}
              </div>
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white p-5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Intent and Record Lifecycle
            </h3>
            <dl className="mt-3 space-y-2.5 text-xs">
              <div className="flex items-center justify-between">
                <dt className="text-stone-500">Last Tracked Activity</dt>
                <dd className="font-medium text-stone-800">
                  {formatDateTime(company.lastActivityAt)}
                </dd>
              </div>
              <div className="flex items-center justify-between">
                <dt className="text-stone-500">Archival State</dt>
                <dd className="font-medium text-stone-800">
                  {company.isArchived ? 'Archived' : 'Active'}
                </dd>
              </div>
              {company.isArchived && (
                <>
                  <div className="flex items-center justify-between">
                    <dt className="text-stone-500">Archived On</dt>
                    <dd className="font-medium text-stone-800">
                      {formatDateTime(company.archivedAt)}
                    </dd>
                  </div>
                  <div className="flex items-center justify-between">
                    <dt className="text-stone-500">Archived By</dt>
                    <dd className="font-medium text-stone-800">
                      {company.archivedBy?.name || 'Admin'}
                    </dd>
                  </div>
                </>
              )}
            </dl>
          </section>
        </aside>
      </div>

      {canEdit && (
        <CompanyFormModal
          open={editOpen}
          onClose={() => setEditOpen(false)}
          onSubmit={handleUpdate}
          initialCompany={company}
        />
      )}

      {canAssign && (
        <AssignCompanyModal
          open={assignOpen}
          company={company}
          salesReps={salesReps}
          onClose={() => setAssignOpen(false)}
          onConfirm={handleAssign}
        />
      )}

      {canArchive && (
        <ArchiveCompanyModal
          open={archiveOpen}
          company={company}
          onClose={() => setArchiveOpen(false)}
          onConfirm={handleArchive}
        />
      )}
    </div>
  );
}
