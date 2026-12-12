import { Link } from 'react-router-dom';
import { Users } from 'lucide-react';
import { INTENT_LEVEL_STYLES } from '../../constants/company';
import { formatCurrency, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';

export function SalesManagerDashboard({ data }) {
  const {
    teamSummary = {},
    repPerformance = [],
    highIntentCompanies = [],
    moduleAvailability = {},
  } = data || {};

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              Sales Management Desk
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-stone-900">
              Team Pipeline, Coverage, and Workload
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Monitor managed Sales Representatives, unassigned accounts, and team conversion rate.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/users"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-stone-800 hover:border-accent hover:text-accent"
            >
              <Users className="h-3.5 w-3.5" />
              Team Roster ({teamSummary.teamRepsCount || 0})
            </Link>
            <Link
              to="/leads"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
            >
              Manage Team Leads
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-stone-500">Team Pipeline Value</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatCurrency(teamSummary.revenuePipeline)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(teamSummary.openLeads)} open leads
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Team Conversion Rate</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {teamSummary.conversionRate ?? 0}%
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(teamSummary.convertedLeads)} converted of{' '}
              {formatNumber(teamSummary.totalLeads)}
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Team-Owned Companies</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(teamSummary.teamCompaniesCount)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(teamSummary.unassignedCompaniesCount)} unassigned accounts
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Unassigned Lead Queue</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(teamSummary.unassignedLeadsCount)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">Ready for rep assignment</p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <section className="rounded-md border border-hairline bg-white lg:col-span-7">
          <div className="border-b border-hairline px-5 py-3.5">
            <h3 className="font-display text-sm font-semibold text-stone-900">
              Sales Representative Workload and Conversion
            </h3>
            <p className="text-xs text-stone-500">
              Assigned accounts, active pipeline value, and closed conversions per rep
            </p>
          </div>
          <div className="overflow-x-auto">
            <table className="min-w-full divide-y divide-hairline text-left text-sm">
              <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                <tr>
                  <th className="px-4 py-2.5">Representative</th>
                  <th className="px-4 py-2.5 text-right">Accounts</th>
                  <th className="px-4 py-2.5 text-right">Open Leads</th>
                  <th className="px-4 py-2.5 text-right">Converted</th>
                  <th className="px-4 py-2.5 text-right">Pipeline</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-hairline">
                {repPerformance.length === 0 ? (
                  <tr>
                    <td colSpan={5} className="px-4 py-8 text-center text-xs text-stone-500">
                      No Sales Representatives are currently assigned to your team.
                    </td>
                  </tr>
                ) : (
                  repPerformance.map((rep) => (
                    <tr key={rep.userId}>
                      <td className="px-4 py-2.5">
                        <p className="text-xs font-medium text-stone-900">{rep.name}</p>
                        <p className="text-[11px] text-stone-500">{rep.email}</p>
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-700">
                        {rep.assignedCompanies}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-700">
                        {rep.openLeads}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs tabular-nums text-emerald-700">
                        {rep.convertedLeads}
                      </td>
                      <td className="px-4 py-2.5 text-right text-xs font-medium tabular-nums text-stone-900">
                        {formatCurrency(rep.pipelineValue)}
                      </td>
                    </tr>
                  ))
                )}
              </tbody>
            </table>
          </div>
        </section>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                High-Intent Team Accounts
              </h3>
              <Link to="/companies" className="text-xs font-medium text-accent hover:underline">
                Assign Accounts
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {highIntentCompanies.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">
                  No team or unassigned accounts have reached High intent (70+) yet.
                </p>
              ) : (
                highIntentCompanies.map((c) => (
                  <Link
                    key={c._id}
                    to={`/companies/${c._id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-canvas"
                  >
                    <div>
                      <p className="text-xs font-medium text-stone-900">{c.name}</p>
                      <p className="text-[11px] text-stone-500">
                        Owner: {c.assignedTo?.name || 'Unassigned'}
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
            <div className="border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Team Lead Stages
              </h3>
            </div>
            <div className="divide-y divide-hairline">
              {(teamSummary.leadsByStatus || []).length === 0 ? (
                <p className="px-5 py-5 text-xs text-stone-500">No team leads yet.</p>
              ) : (
                teamSummary.leadsByStatus.map((row) => (
                  <div key={row.status} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <span className="font-medium text-stone-800">{row.status}</span>
                    <span className="tabular-nums text-stone-600">
                      {row.count} ({formatCurrency(row.value)})
                    </span>
                  </div>
                ))
              )}
            </div>
          </section>

          <div className="rounded-md border border-hairline bg-canvas p-4 text-xs text-stone-600">
            <p className="font-medium text-stone-900">Follow-up Tasks Status</p>
            <p className="mt-1">
              {moduleAvailability.tasks?.reason || 'Tasks module pending.'}
            </p>
          </div>
        </aside>
      </div>
    </div>
  );
}
