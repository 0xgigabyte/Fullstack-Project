import { useCallback, useEffect, useState } from 'react';
import { Link, useSearchParams } from 'react-router-dom';
import { Archive, BriefcaseBusiness, Pencil, Plus, RotateCcw, Search, UserPlus } from 'lucide-react';
import {
  LEAD_SORT_OPTIONS,
  LEAD_SOURCES,
  LEAD_STATUSES,
  LEAD_STATUS_STYLES,
} from '../constants/lead';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import { listCompanies } from '../services/companyService';
import {
  archiveLead,
  assignLead,
  createLead,
  listLeads,
  updateLead,
} from '../services/leadService';
import { listUsers } from '../services/userService';
import { extractApiError } from '../utils/errorUtils';
import { formatCurrency, formatDate } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { ArchiveLeadModal } from '../components/leads/ArchiveLeadModal';
import { AssignLeadModal } from '../components/leads/AssignLeadModal';
import { LeadFormModal } from '../components/leads/LeadFormModal';

export function LeadsPage() {
  const { user } = useAuth();
  const [searchParams] = useSearchParams();
  const initialCompanyId = searchParams.get('companyId') || '';

  const isAdmin = user?.role === ROLES.ADMIN;
  const isSalesManager = user?.role === ROLES.SALES_MANAGER;
  const isSalesRep = user?.role === ROLES.SALES_REPRESENTATIVE;
  const canAssign = isAdmin || isSalesManager;
  const canArchive = isAdmin || isSalesManager;

  const [leads, setLeads] = useState([]);
  const [companies, setCompanies] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [statusFilter, setStatusFilter] = useState('');
  const [sourceFilter, setSourceFilter] = useState('');
  const [companyFilter, setCompanyFilter] = useState(initialCompanyId);
  const [sortOption, setSortOption] = useState('createdAt:desc');
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingLead, setEditingLead] = useState(null);
  const [assigningLead, setAssigningLead] = useState(null);
  const [archivingLead, setArchivingLead] = useState(null);

  const hasFilters = Boolean(searchInput || statusFilter || sourceFilter || companyFilter);

  const loadLeads = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const selectedSort =
        LEAD_SORT_OPTIONS.find((item) => item.value === sortOption) || LEAD_SORT_OPTIONS[0];
      const result = await listLeads({
        page,
        limit: 10,
        search: debouncedSearch,
        status: statusFilter,
        source: sourceFilter,
        companyId: companyFilter,
        sortBy: selectedSort.sortBy,
        sortOrder: selectedSort.sortOrder,
      });
      setLeads(result.leads);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load leads.'));
    } finally {
      setLoading(false);
    }
  }, [page, debouncedSearch, statusFilter, sourceFilter, companyFilter, sortOption]);

  const loadOptions = useCallback(async () => {
    try {
      const compRes = await listCompanies({ limit: 100, sortBy: 'name', sortOrder: 'asc' });
      setCompanies(compRes.companies);
    } catch {
      setCompanies([]);
    }
    if (canAssign) {
      try {
        const repRes = await listUsers({
          role: ROLES.SALES_REPRESENTATIVE,
          isActive: true,
          limit: 100,
        });
        setSalesReps(repRes.users);
      } catch {
        setSalesReps([]);
      }
    }
  }, [canAssign]);

  useEffect(() => {
    loadLeads();
  }, [loadLeads]);

  useEffect(() => {
    loadOptions();
  }, [loadOptions]);

  const handleSaveLead = async (payload) => {
    if (editingLead) {
      await updateLead(editingLead._id, payload);
      setFeedback('Lead updated.');
    } else {
      await createLead(payload);
      setFeedback('Lead created.');
    }
    await loadLeads();
  };

  const handleAssignLead = async (leadId, assignedTo) => {
    await assignLead(leadId, assignedTo);
    setFeedback('Lead assignment updated.');
    await loadLeads();
  };

  const handleArchiveLead = async (leadId) => {
    await archiveLead(leadId);
    setFeedback('Lead archived.');
    await loadLeads();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
            {isSalesRep ? 'My Assigned Leads' : 'Sales Pipeline and Leads'}
          </h2>
          <p className="text-xs text-stone-500">
            {isSalesRep
              ? 'Progress assigned leads across pipeline stages and record sales notes.'
              : 'Track sales opportunities across stages, assign representatives, and monitor conversions.'}
          </p>
        </div>

        <Button
          onClick={() => {
            setEditingLead(null);
            setFormOpen(true);
          }}
        >
          <Plus className="h-4 w-4" />
          New Lead
        </Button>
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <div className="flex flex-wrap items-center gap-1.5">
        <button
          type="button"
          onClick={() => {
            setStatusFilter('');
            setPage(1);
          }}
          className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
            statusFilter === ''
              ? 'border-stone-900 bg-stone-900 text-white'
              : 'border-hairline bg-white text-stone-700 hover:bg-stone-50'
          }`}
        >
          All Stages
        </button>
        {LEAD_STATUSES.map((stage) => (
          <button
            key={stage}
            type="button"
            onClick={() => {
              setStatusFilter(stage);
              setPage(1);
            }}
            className={`rounded-md border px-2.5 py-1 text-xs font-medium transition-colors ${
              statusFilter === stage
                ? 'border-accent bg-accent text-white'
                : 'border-hairline bg-white text-stone-700 hover:bg-stone-50'
            }`}
          >
            {stage}
          </button>
        ))}
      </div>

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
              placeholder="Search lead title..."
              aria-label="Search leads"
              className="block h-9 w-full rounded-md border border-hairline bg-white pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            />
          </div>

          <select
            value={companyFilter}
            onChange={(e) => {
              setCompanyFilter(e.target.value);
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
            value={sourceFilter}
            onChange={(e) => {
              setSourceFilter(e.target.value);
              setPage(1);
            }}
            aria-label="Filter by source"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            <option value="">All Sources</option>
            {LEAD_SOURCES.map((src) => (
              <option key={src} value={src}>
                {src}
              </option>
            ))}
          </select>

          <select
            value={sortOption}
            onChange={(e) => {
              setSortOption(e.target.value);
              setPage(1);
            }}
            aria-label="Sort leads"
            className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
          >
            {LEAD_SORT_OPTIONS.map((opt) => (
              <option key={opt.value} value={opt.value}>
                Sort: {opt.label}
              </option>
            ))}
          </select>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              onClick={() => {
                setSearchInput('');
                setStatusFilter('');
                setSourceFilter('');
                setCompanyFilter('');
                setPage(1);
              }}
            >
              <RotateCcw className="h-3.5 w-3.5" />
              Reset
            </Button>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading sales leads..." />
        ) : leads.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-500">
              <BriefcaseBusiness className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-900">
              {hasFilters ? 'No leads match the active filters' : 'No sales leads yet'}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {hasFilters
                ? 'Clear stage or company filters to view other opportunities.'
                : 'Create a lead linked to an account and contact to track your pipeline.'}
            </p>
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Opportunity</th>
                    <th className="px-4 py-3">Company and Contact</th>
                    <th className="px-4 py-3">Stage</th>
                    <th className="px-4 py-3">Est. Value</th>
                    <th className="px-4 py-3">Assigned To</th>
                    <th className="px-4 py-3">Created</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-white">
                  {leads.map((lead) => (
                    <tr key={lead._id} className="hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <Link
                          to={`/leads/${lead._id}`}
                          className="font-medium text-stone-900 hover:text-accent hover:underline"
                        >
                          {lead.title || 'Untitled Opportunity'}
                        </Link>
                        <p className="mt-0.5 text-xs text-stone-500">{lead.source}</p>
                      </td>
                      <td className="px-4 py-3">
                        {lead.companyId?._id ? (
                          <Link
                            to={`/companies/${lead.companyId._id}`}
                            className="text-xs font-medium text-accent hover:underline"
                          >
                            {lead.companyId.name}
                          </Link>
                        ) : (
                          <span className="text-xs text-stone-500">Unknown Company</span>
                        )}
                        <p className="text-xs text-stone-600">
                          {lead.contactId
                            ? `${lead.contactId.firstName} ${lead.contactId.lastName}`
                            : 'No contact'}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={LEAD_STATUS_STYLES[lead.status] || undefined}>
                          {lead.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3 text-xs font-medium tabular-nums text-stone-900">
                        {formatCurrency(lead.estimatedValue)}
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        {lead.assignedTo?.name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-xs tabular-nums text-stone-500">
                        {formatDate(lead.createdAt)}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/leads/${lead._id}`}
                            className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-900"
                          >
                            View
                          </Link>
                          <Button
                            variant="ghost"
                            size="sm"
                            onClick={() => {
                              setEditingLead(lead);
                              setFormOpen(true);
                            }}
                            aria-label={`Edit ${lead.title || 'lead'}`}
                          >
                            <Pencil className="h-3.5 w-3.5" />
                          </Button>
                          {canAssign && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setAssigningLead(lead)}
                              aria-label={`Assign ${lead.title || 'lead'}`}
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canArchive && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setArchivingLead(lead)}
                              aria-label={`Archive ${lead.title || 'lead'}`}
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

      <LeadFormModal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        onSubmit={handleSaveLead}
        initialLead={editingLead}
        companies={companies}
        salesReps={salesReps}
        canAssign={canAssign}
        defaultCompanyId={companyFilter}
      />

      {canAssign && (
        <AssignLeadModal
          open={Boolean(assigningLead)}
          lead={assigningLead}
          salesReps={salesReps}
          onClose={() => setAssigningLead(null)}
          onConfirm={handleAssignLead}
        />
      )}

      {canArchive && (
        <ArchiveLeadModal
          open={Boolean(archivingLead)}
          lead={archivingLead}
          onClose={() => setArchivingLead(null)}
          onConfirm={handleArchiveLead}
        />
      )}
    </div>
  );
}
