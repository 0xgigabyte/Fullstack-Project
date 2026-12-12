import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  Building2,
  ExternalLink,
  Pencil,
  Plus,
  RotateCcw,
  Search,
  UserPlus,
} from 'lucide-react';
import {
  COMPANY_SIZES,
  COMPANY_SORT_OPTIONS,
  COMPANY_STATUSES,
  COMPANY_STATUS_STYLES,
  INTENT_LEVELS,
  INTENT_LEVEL_STYLES,
} from '../constants/company';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { useDebounce } from '../hooks/useDebounce';
import {
  archiveCompany,
  assignCompany,
  createCompany,
  listCompanies,
  updateCompany,
} from '../services/companyService';
import { listUsers } from '../services/userService';
import { extractApiError } from '../utils/errorUtils';
import { formatCurrency, formatNumber } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Pagination } from '../components/ui/Pagination';
import { Spinner } from '../components/ui/Spinner';
import { ArchiveCompanyModal } from '../components/companies/ArchiveCompanyModal';
import { AssignCompanyModal } from '../components/companies/AssignCompanyModal';
import { CompanyFormModal } from '../components/companies/CompanyFormModal';

export function CompaniesPage() {
  const { user } = useAuth();
  const isAdmin = user?.role === ROLES.ADMIN;
  const isSalesManager = user?.role === ROLES.SALES_MANAGER;
  const isMarketing = user?.role === ROLES.MARKETING_MANAGER;
  const isSalesRep = user?.role === ROLES.SALES_REPRESENTATIVE;

  const canCreate = isAdmin || isSalesManager || isMarketing;
  const canEdit = isAdmin || isSalesManager;
  const canAssign = isAdmin || isSalesManager;
  const canArchive = isAdmin;

  const [companies, setCompanies] = useState([]);
  const [salesReps, setSalesReps] = useState([]);
  const [pagination, setPagination] = useState({ page: 1, limit: 10, total: 0, totalPages: 1 });

  const [searchInput, setSearchInput] = useState('');
  const debouncedSearch = useDebounce(searchInput, 300);
  const [industryInput, setIndustryInput] = useState('');
  const debouncedIndustry = useDebounce(industryInput, 300);
  const [locationInput, setLocationInput] = useState('');
  const debouncedLocation = useDebounce(locationInput, 300);

  const [companySize, setCompanySize] = useState('');
  const [status, setStatus] = useState('');
  const [intentLevel, setIntentLevel] = useState('');
  const [sortOption, setSortOption] = useState('intentScore:desc');
  const [includeArchived, setIncludeArchived] = useState(false);
  const [page, setPage] = useState(1);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [feedback, setFeedback] = useState(null);

  const [formOpen, setFormOpen] = useState(false);
  const [editingCompany, setEditingCompany] = useState(null);
  const [assigningCompany, setAssigningCompany] = useState(null);
  const [archivingCompany, setArchivingCompany] = useState(null);

  const hasActiveFilters = Boolean(
    searchInput ||
      industryInput ||
      locationInput ||
      companySize ||
      status ||
      intentLevel ||
      includeArchived
  );

  const loadCompanies = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const selectedSort =
        COMPANY_SORT_OPTIONS.find((item) => item.value === sortOption) || COMPANY_SORT_OPTIONS[0];

      const params = {
        page,
        limit: 10,
        search: debouncedSearch,
        industry: debouncedIndustry,
        location: debouncedLocation,
        companySize,
        status,
        intentLevel,
        sortBy: selectedSort.sortBy,
        sortOrder: selectedSort.sortOrder,
      };
      if (isAdmin && includeArchived) {
        params.includeArchived = true;
      }

      const result = await listCompanies(params);
      setCompanies(result.companies);
      setPagination(result.pagination);
    } catch (err) {
      setError(extractApiError(err, 'Failed to load company accounts.'));
    } finally {
      setLoading(false);
    }
  }, [
    page,
    debouncedSearch,
    debouncedIndustry,
    debouncedLocation,
    companySize,
    status,
    intentLevel,
    sortOption,
    isAdmin,
    includeArchived,
  ]);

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
    loadCompanies();
  }, [loadCompanies]);

  useEffect(() => {
    loadSalesReps();
  }, [loadSalesReps]);

  const handleResetFilters = () => {
    setSearchInput('');
    setIndustryInput('');
    setLocationInput('');
    setCompanySize('');
    setStatus('');
    setIntentLevel('');
    setIncludeArchived(false);
    setSortOption('intentScore:desc');
    setPage(1);
  };

  const handleSaveCompany = async (payload) => {
    if (editingCompany) {
      await updateCompany(editingCompany._id, payload);
      setFeedback(`Updated company account for ${payload.name}.`);
    } else {
      await createCompany(payload);
      setFeedback(`Added company account for ${payload.name}.`);
    }
    await loadCompanies();
  };

  const handleAssignCompany = async (companyId, assignedTo) => {
    await assignCompany(companyId, assignedTo);
    setFeedback('Company assignment updated.');
    await loadCompanies();
  };

  const handleArchiveCompany = async (companyId) => {
    await archiveCompany(companyId);
    setFeedback('Company account archived.');
    await loadCompanies();
  };

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
            {isSalesRep ? 'Assigned Company Accounts' : 'Company Accounts Directory'}
          </h2>
          <p className="text-xs text-stone-500">
            {isSalesRep
              ? 'View prospect and customer accounts assigned to you.'
              : 'Manage target B2B accounts, firmographics, account status, and Sales Rep ownership.'}
          </p>
        </div>

        {canCreate && (
          <Button
            onClick={() => {
              setEditingCompany(null);
              setFormOpen(true);
            }}
          >
            <Plus className="h-4 w-4" />
            Add Company
          </Button>
        )}
      </div>

      {feedback && (
        <Alert variant="success" message={feedback} onDismiss={() => setFeedback(null)} />
      )}
      {error && <Alert variant="error" message={error.message} details={error.details} />}

      <div className="rounded-md border border-hairline bg-white">
        <div className="space-y-3 border-b border-hairline p-4">
          <div className="flex flex-wrap items-center gap-3">
            <div className="relative min-w-[230px] flex-1">
              <Search className="pointer-events-none absolute left-3 top-1/2 h-4 w-4 -translate-y-1/2 text-stone-400" />
              <input
                type="search"
                value={searchInput}
                onChange={(e) => {
                  setSearchInput(e.target.value);
                  setPage(1);
                }}
                placeholder="Search by company name..."
                aria-label="Search companies"
                className="block h-9 w-full rounded-md border border-hairline bg-white pl-9 pr-3 text-sm text-stone-900 placeholder:text-stone-400 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
              />
            </div>

            <select
              value={sortOption}
              onChange={(e) => {
                setSortOption(e.target.value);
                setPage(1);
              }}
              aria-label="Sort companies"
              className="h-9 rounded-md border border-hairline bg-white px-3 text-sm text-stone-700 focus:border-accent focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              {COMPANY_SORT_OPTIONS.map((opt) => (
                <option key={opt.value} value={opt.value}>
                  Sort: {opt.label}
                </option>
              ))}
            </select>

            {hasActiveFilters && (
              <Button variant="ghost" size="sm" onClick={handleResetFilters}>
                <RotateCcw className="h-3.5 w-3.5" />
                Reset
              </Button>
            )}
          </div>

          <div className="grid gap-2.5 sm:grid-cols-2 lg:grid-cols-5">
            <input
              type="text"
              value={industryInput}
              onChange={(e) => {
                setIndustryInput(e.target.value);
                setPage(1);
              }}
              placeholder="Filter industry..."
              aria-label="Filter by industry"
              className="h-8 rounded-md border border-hairline bg-canvas px-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/15"
            />

            <input
              type="text"
              value={locationInput}
              onChange={(e) => {
                setLocationInput(e.target.value);
                setPage(1);
              }}
              placeholder="Filter location..."
              aria-label="Filter by location"
              className="h-8 rounded-md border border-hairline bg-canvas px-2.5 text-xs text-stone-900 placeholder:text-stone-400 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/15"
            />

            <select
              value={companySize}
              onChange={(e) => {
                setCompanySize(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by company size"
              className="h-8 rounded-md border border-hairline bg-canvas px-2.5 text-xs text-stone-700 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              <option value="">All Sizes</option>
              {COMPANY_SIZES.map((size) => (
                <option key={size} value={size}>
                  {size}
                </option>
              ))}
            </select>

            <select
              value={status}
              onChange={(e) => {
                setStatus(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by status"
              className="h-8 rounded-md border border-hairline bg-canvas px-2.5 text-xs text-stone-700 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              <option value="">All Statuses</option>
              {COMPANY_STATUSES.map((s) => (
                <option key={s} value={s}>
                  {s}
                </option>
              ))}
            </select>

            <select
              value={intentLevel}
              onChange={(e) => {
                setIntentLevel(e.target.value);
                setPage(1);
              }}
              aria-label="Filter by intent level"
              className="h-8 rounded-md border border-hairline bg-canvas px-2.5 text-xs text-stone-700 focus:border-accent focus:bg-white focus:outline-none focus:ring-2 focus:ring-accent/15"
            >
              <option value="">All Intent Levels</option>
              {INTENT_LEVELS.map((lvl) => (
                <option key={lvl} value={lvl}>
                  {lvl} Intent
                </option>
              ))}
            </select>
          </div>

          {isAdmin && (
            <label className="inline-flex items-center gap-2 text-xs text-stone-600">
              <input
                type="checkbox"
                checked={includeArchived}
                onChange={(e) => {
                  setIncludeArchived(e.target.checked);
                  setPage(1);
                }}
                className="h-3.5 w-3.5 rounded border-hairline text-accent focus:ring-accent"
              />
              <span>Include archived accounts</span>
            </label>
          )}
        </div>

        {loading ? (
          <Spinner label="Loading company accounts..." />
        ) : companies.length === 0 ? (
          <div className="px-6 py-12 text-center">
            <div className="mx-auto flex h-10 w-10 items-center justify-center rounded-full bg-stone-100 text-stone-500">
              <Building2 className="h-5 w-5" />
            </div>
            <p className="mt-3 text-sm font-medium text-stone-900">
              {hasActiveFilters ? 'No companies match the active filters' : 'No company accounts yet'}
            </p>
            <p className="mt-1 text-xs text-stone-500">
              {hasActiveFilters
                ? 'Clear or adjust your search and filter criteria.'
                : canCreate
                  ? 'Add your first B2B prospect or customer company to get started.'
                  : 'Companies assigned to your account will appear here.'}
            </p>
            {canCreate && !hasActiveFilters && (
              <div className="mt-4">
                <Button
                  size="sm"
                  onClick={() => {
                    setEditingCompany(null);
                    setFormOpen(true);
                  }}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Add Company
                </Button>
              </div>
            )}
          </div>
        ) : (
          <>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-3">Company</th>
                    <th className="px-4 py-3">Industry &amp; Location</th>
                    <th className="px-4 py-3">Size &amp; Revenue</th>
                    <th className="px-4 py-3">Status</th>
                    <th className="px-4 py-3">Buying Intent</th>
                    <th className="px-4 py-3">Owner</th>
                    <th className="px-4 py-3 text-right">Actions</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline bg-white">
                  {companies.map((company) => (
                    <tr key={company._id} className="transition-colors hover:bg-canvas/70">
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <Link
                            to={`/companies/${company._id}${company.isArchived ? '?includeArchived=true' : ''}`}
                            className="font-medium text-stone-900 hover:text-accent hover:underline"
                          >
                            {company.name}
                          </Link>
                          {company.isArchived && (
                            <Badge className="border-rose-200 bg-rose-50 text-rose-700">
                              Archived
                            </Badge>
                          )}
                        </div>
                        {company.website ? (
                          <a
                            href={company.website}
                            target="_blank"
                            rel="noreferrer"
                            className="mt-0.5 inline-flex items-center gap-1 text-xs text-stone-500 hover:text-accent"
                          >
                            <span className="max-w-[200px] truncate">{company.website}</span>
                            <ExternalLink className="h-3 w-3 shrink-0" />
                          </a>
                        ) : (
                          <p className="mt-0.5 text-xs text-stone-400">No website</p>
                        )}
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-stone-800">{company.industry}</p>
                        <p className="text-xs text-stone-500">{company.location}</p>
                      </td>
                      <td className="px-4 py-3">
                        <p className="text-xs font-medium text-stone-800">
                          {company.companySize}
                          {company.employeeCount !== null && company.employeeCount !== undefined
                            ? ` (${formatNumber(company.employeeCount)} emp)`
                            : ''}
                        </p>
                        <p className="text-xs tabular-nums text-stone-500">
                          {formatCurrency(company.annualRevenue)}
                        </p>
                      </td>
                      <td className="px-4 py-3">
                        <Badge className={COMPANY_STATUS_STYLES[company.status] || undefined}>
                          {company.status}
                        </Badge>
                      </td>
                      <td className="px-4 py-3">
                        <div className="flex items-center gap-2">
                          <span className="font-display text-sm font-semibold tabular-nums text-stone-900">
                            {company.intentScore ?? 0}
                          </span>
                          <Badge className={INTENT_LEVEL_STYLES[company.intentLevel] || undefined}>
                            {company.intentLevel || 'Low'}
                          </Badge>
                        </div>
                      </td>
                      <td className="px-4 py-3 text-xs text-stone-600">
                        {company.assignedTo?.name || 'Unassigned'}
                      </td>
                      <td className="px-4 py-3 text-right">
                        <div className="inline-flex items-center gap-1">
                          <Link
                            to={`/companies/${company._id}${company.isArchived ? '?includeArchived=true' : ''}`}
                            className="inline-flex h-8 items-center rounded-md px-2 text-xs font-medium text-stone-700 hover:bg-stone-100 hover:text-stone-900"
                          >
                            View
                          </Link>
                          {canEdit && !company.isArchived && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => {
                                setEditingCompany(company);
                                setFormOpen(true);
                              }}
                              aria-label={`Edit ${company.name}`}
                            >
                              <Pencil className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canAssign && !company.isArchived && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setAssigningCompany(company)}
                              aria-label={`Assign ${company.name}`}
                            >
                              <UserPlus className="h-3.5 w-3.5" />
                            </Button>
                          )}
                          {canArchive && !company.isArchived && (
                            <Button
                              variant="ghost"
                              size="sm"
                              onClick={() => setArchivingCompany(company)}
                              aria-label={`Archive ${company.name}`}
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

      {canCreate && (
        <CompanyFormModal
          open={formOpen}
          onClose={() => setFormOpen(false)}
          onSubmit={handleSaveCompany}
          initialCompany={editingCompany}
          salesReps={salesReps}
          canAssignOnCreate={canAssign}
        />
      )}

      {canAssign && (
        <AssignCompanyModal
          open={Boolean(assigningCompany)}
          company={assigningCompany}
          salesReps={salesReps}
          onClose={() => setAssigningCompany(null)}
          onConfirm={handleAssignCompany}
        />
      )}

      {canArchive && (
        <ArchiveCompanyModal
          open={Boolean(archivingCompany)}
          company={archivingCompany}
          onClose={() => setArchivingCompany(null)}
          onConfirm={handleArchiveCompany}
        />
      )}
    </div>
  );
}
