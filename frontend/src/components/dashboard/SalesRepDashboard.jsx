import { Link } from 'react-router-dom';
import { INTENT_LEVEL_STYLES } from '../../constants/company';
import { formatCurrency, formatDateTime, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';

export function SalesRepDashboard({ data }) {
  const {
    personalSummary = {},
    assignedCompanies = [],
    recentActivities = [],
    moduleAvailability = {},
  } = data || {};

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              Sales Execution Desk
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-stone-900">
              My Assigned Accounts and Opportunities
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Prioritize high-intent accounts assigned to you and progress open deals.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/companies"
              className="inline-flex h-8 items-center rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-stone-800 hover:border-accent hover:text-accent"
            >
              My Companies
            </Link>
            <Link
              to="/leads"
              className="inline-flex h-8 items-center rounded-md border border-accent bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
            >
              My Leads
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-stone-500">Assigned Companies</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(personalSummary.assignedCompaniesCount)}
            </p>
            <p className="mt-0.5 text-[11px] text-accent">
              {formatNumber(personalSummary.highIntentAssignedCount)} high intent (70+)
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Personal Pipeline</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatCurrency(personalSummary.revenuePipeline)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(personalSummary.openLeads)} open opportunities
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Converted Deals</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(personalSummary.convertedLeads)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              of {formatNumber(personalSummary.totalLeads)} total leads
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Personal Conversion Rate</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {personalSummary.conversionRate ?? 0}%
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-8">
          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Assigned Accounts by Buying Intent
              </h3>
              <Link to="/companies" className="text-xs font-medium text-accent hover:underline">
                View All Assigned
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {assignedCompanies.length === 0 ? (
                <p className="px-5 py-8 text-xs text-stone-500">
                  No companies are currently assigned to you.
                </p>
              ) : (
                assignedCompanies.map((c) => (
                  <Link
                    key={c._id}
                    to={`/companies/${c._id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-canvas"
                  >
                    <div>
                      <p className="text-sm font-medium text-stone-900">{c.name}</p>
                      <p className="text-xs text-stone-500">
                        {c.industry} | {c.location} | {c.status}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold tabular-nums text-stone-900">
                        {c.intentScore}
                      </span>
                      <Badge className={INTENT_LEVEL_STYLES[c.intentLevel]}>{c.intentLevel}</Badge>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Recent Website Activity on Assigned Accounts
              </h3>
              <Link to="/activities" className="text-xs font-medium text-accent hover:underline">
                Activity Log
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {recentActivities.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">
                  No tracked website activities on your assigned accounts yet.
                </p>
              ) : (
                recentActivities.map((act) => (
                  <div key={act._id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-stone-900">{act.eventType}</p>
                      <p className="text-[11px] text-stone-500">
                        {act.companyId?.name || 'Account'} ({act.visitedPage}) |{' '}
                        {formatDateTime(act.occurredAt)}
                      </p>
                    </div>
                    <span className="font-medium tabular-nums text-accent">
                      +{act.pointsAwarded}
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-4">
          <section className="rounded-md border border-hairline bg-white">
            <div className="border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                My Pipeline Stages
              </h3>
            </div>
            <div className="divide-y divide-hairline">
              {(personalSummary.leadsByStatus || []).length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">No leads assigned yet.</p>
              ) : (
                personalSummary.leadsByStatus.map((row) => (
                  <div key={row.status} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <span className="font-medium text-stone-800">{row.status}</span>
                    <span className="tabular-nums text-stone-700">
                      {row.count} ({formatCurrency(row.value)})
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-canvas p-4 text-xs text-stone-600">
            <p className="font-medium text-stone-900">Upcoming Follow-up Tasks</p>
            <p className="mt-1">
              {moduleAvailability.tasks?.reason || 'Tasks module is not yet implemented.'}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
