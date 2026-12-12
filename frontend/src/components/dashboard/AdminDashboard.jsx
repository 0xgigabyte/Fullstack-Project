import { Link } from 'react-router-dom';
import { ArrowRight, ShieldCheck, Users } from 'lucide-react';
import { INTENT_LEVEL_STYLES } from '../../constants/company';
import { formatCurrency, formatDateTime, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';

export function AdminDashboard({ data }) {
  const { users = {}, overview = {}, highIntentCompanies = [], recentActivities = [], moduleAvailability = {} } =
    data || {};

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              System Control Center
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-stone-900">
              Organization Operations and Governance
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Live database telemetry across users, accounts, pipeline revenue, and tracked web
              engagement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/users"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-stone-800 hover:border-accent hover:text-accent"
            >
              <Users className="h-3.5 w-3.5" />
              Manage Users
            </Link>
            <Link
              to="/companies"
              className="inline-flex h-8 items-center gap-1.5 rounded-md border border-accent bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
            >
              View All Accounts
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-stone-500">Active / Total Users</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(users.activeUsers)} / {formatNumber(users.totalUsers)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {users.mustChangePasswordCount || 0} pending password rotation
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Accounts (High Intent)</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(overview.totalCompanies)}{' '}
              <span className="text-sm font-medium text-accent">
                ({formatNumber(overview.highIntentAccounts)} High)
              </span>
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(overview.totalContacts)} active contacts
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Open Revenue Pipeline</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatCurrency(overview.revenuePipeline)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(overview.openLeads)} open / {formatNumber(overview.totalLeads)} total leads
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Conversion and Events</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {overview.conversionRate ?? 0}%
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(overview.totalActivities)} recorded activity events
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <div>
                <h3 className="font-display text-sm font-semibold text-stone-900">
                  User Governance by Role
                </h3>
                <p className="text-xs text-stone-500">Active vs inactive accounts across RBAC roles</p>
              </div>
              <Link to="/users" className="text-xs font-medium text-accent hover:underline">
                Open User Directory
              </Link>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-2.5">Role</th>
                    <th className="px-4 py-2.5 text-right">Total</th>
                    <th className="px-4 py-2.5 text-right">Active</th>
                    <th className="px-4 py-2.5 text-right">Inactive</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {(users.roleDistribution || []).length === 0 ? (
                    <tr>
                      <td colSpan={4} className="px-4 py-6 text-center text-xs text-stone-500">
                        No users found.
                      </td>
                    </tr>
                  ) : (
                    users.roleDistribution.map((row) => (
                      <tr key={row.role}>
                        <td className="px-4 py-2.5 text-xs font-medium text-stone-900">{row.role}</td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-700">
                          {row.total}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums text-emerald-700">
                          {row.active}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-500">
                          {row.inactive}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Overall Lead Stage Breakdown
              </h3>
              <Link to="/leads" className="text-xs font-medium text-accent hover:underline">
                View Pipeline
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {(overview.leadsByStatus || []).length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">No leads recorded in database.</p>
              ) : (
                overview.leadsByStatus.map((stage) => (
                  <div key={stage.status} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <span className="font-medium text-stone-800">{stage.status}</span>
                    <div className="flex items-center gap-4 tabular-nums">
                      <span className="text-stone-500">{stage.count} leads</span>
                      <span className="font-medium text-stone-900">
                        {formatCurrency(stage.value)}
                      </span>
                    </div>
                  </div>
                ))
              )}
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                High-Intent Accounts (70+)
              </h3>
              <Link to="/companies" className="text-xs font-medium text-accent hover:underline">
                All Accounts
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {highIntentCompanies.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">
                  No accounts have reached High intent (70 to 100) yet.
                </p>
              ) : (
                highIntentCompanies.map((company) => (
                  <Link
                    key={company._id}
                    to={`/companies/${company._id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-canvas"
                  >
                    <div>
                      <p className="text-xs font-medium text-stone-900">{company.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {company.industry} | Owner: {company.assignedTo?.name || 'Unassigned'}
                      </p>
                    </div>
                    <div className="flex items-center gap-2">
                      <span className="font-display text-sm font-semibold tabular-nums text-stone-900">
                        {company.intentScore}
                      </span>
                      <Badge className={INTENT_LEVEL_STYLES[company.intentLevel]}>
                        {company.intentLevel}
                      </Badge>
                    </div>
                  </Link>
                ))
              )}
            </div>
          </section>

          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Recent Operational Activity
              </h3>
              <Link to="/activities" className="text-xs font-medium text-accent hover:underline">
                Full Ledger
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {recentActivities.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">No tracked activity events yet.</p>
              ) : (
                recentActivities.map((act) => (
                  <div key={act._id} className="flex items-center justify-between px-5 py-2.5 text-xs">
                    <div>
                      <p className="font-medium text-stone-900">{act.eventType}</p>
                      <p className="text-[11px] text-stone-500">
                        {act.companyId?.name || `Visitor ${act.visitorId || 'Unknown'}`} |{' '}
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

          <section className="rounded-md border border-hairline bg-canvas p-4 text-xs text-stone-600">
            <div className="flex items-center gap-2 font-medium text-stone-900">
              <ShieldCheck className="h-4 w-4 text-accent" />
              <span>Pending Platform Modules</span>
            </div>
            <ul className="mt-2 space-y-1.5">
              <li>
                Campaigns: {moduleAvailability.campaigns?.reason || 'Not yet implemented.'}
              </li>
              <li>
                Tasks and Alerts: {moduleAvailability.tasks?.reason || 'Not yet implemented.'}
              </li>
            </ul>
            <Link
              to="/profile"
              className="mt-3 inline-flex items-center gap-1 font-medium text-accent hover:underline"
            >
              Account Security Settings
              <ArrowRight className="h-3 w-3" />
            </Link>
          </section>
        </aside>
      </div>
    </div>
  );
}
