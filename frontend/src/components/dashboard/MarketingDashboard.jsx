import { Link } from 'react-router-dom';
import { INTENT_LEVEL_STYLES } from '../../constants/company';
import { formatDateTime, formatNumber } from '../../utils/formatters';
import { Badge } from '../ui/Badge';

export function MarketingDashboard({ data }) {
  const {
    intelligence = {},
    companiesByIndustry = [],
    topEngagedCompanies = [],
    recentActivities = [],
    moduleAvailability = {},
  } = data || {};

  return (
    <div className="space-y-6">
      <section className="rounded-md border border-hairline bg-white p-6">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-[11px] font-semibold uppercase tracking-widest text-accent">
              Account Intelligence and Demand
            </p>
            <h2 className="mt-1 font-display text-xl font-semibold tracking-tight text-stone-900">
              Target Audience Readiness and Website Intent
            </h2>
            <p className="mt-1 text-xs text-stone-500">
              Segment accounts by industry and buying intent tier while monitoring inbound engagement.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <Link
              to="/companies"
              className="inline-flex h-8 items-center rounded-md border border-hairline bg-canvas px-3 text-xs font-medium text-stone-800 hover:border-accent hover:text-accent"
            >
              Browse Accounts
            </Link>
            <Link
              to="/activities"
              className="inline-flex h-8 items-center rounded-md border border-accent bg-accent px-3 text-xs font-medium text-white hover:bg-accent-hover"
            >
              Activity Stream
            </Link>
          </div>
        </div>

        <div className="mt-6 grid gap-4 border-t border-hairline pt-5 sm:grid-cols-2 lg:grid-cols-4">
          <div>
            <p className="text-xs text-stone-500">Targetable Accounts</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(intelligence.totalCompanies)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">
              {formatNumber(intelligence.totalContacts)} contacts available
            </p>
          </div>
          <div>
            <p className="text-xs text-stone-500">High Intent (70 to 100)</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-emerald-700">
              {formatNumber(intelligence.highIntentAccounts)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">Sales-ready accounts</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Medium / Low Intent</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(intelligence.mediumIntentAccounts)} /{' '}
              {formatNumber(intelligence.lowIntentAccounts)}
            </p>
            <p className="mt-0.5 text-[11px] text-stone-500">Nurture audience</p>
          </div>
          <div>
            <p className="text-xs text-stone-500">Tracked Web Events</p>
            <p className="mt-1 font-display text-2xl font-semibold tabular-nums text-stone-900">
              {formatNumber(intelligence.totalActivities)}
            </p>
          </div>
        </div>
      </section>

      <div className="grid gap-6 lg:grid-cols-12">
        <div className="space-y-6 lg:col-span-7">
          <section className="rounded-md border border-hairline bg-white">
            <div className="border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Top Engaged Accounts
              </h3>
              <p className="text-xs text-stone-500">Ranked by backend buying intent score</p>
            </div>
            <div className="divide-y divide-hairline">
              {topEngagedCompanies.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">No company accounts yet.</p>
              ) : (
                topEngagedCompanies.map((c) => (
                  <Link
                    key={c._id}
                    to={`/companies/${c._id}`}
                    className="flex items-center justify-between px-5 py-3 hover:bg-canvas"
                  >
                    <div>
                      <p className="text-xs font-medium text-stone-900">{c.name}</p>
                      <p className="text-[11px] text-stone-500">
                        {c.industry} | {c.location} | {c.companySize}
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
                Accounts by Industry and Average Intent
              </h3>
            </div>
            <div className="overflow-x-auto">
              <table className="min-w-full divide-y divide-hairline text-left text-sm">
                <thead className="bg-canvas text-[11px] font-semibold uppercase tracking-wider text-stone-500">
                  <tr>
                    <th className="px-4 py-2.5">Industry</th>
                    <th className="px-4 py-2.5 text-right">Accounts</th>
                    <th className="px-4 py-2.5 text-right">Avg Intent</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-hairline">
                  {companiesByIndustry.length === 0 ? (
                    <tr>
                      <td colSpan={3} className="px-4 py-6 text-center text-xs text-stone-500">
                        No industry data available.
                      </td>
                    </tr>
                  ) : (
                    companiesByIndustry.map((row) => (
                      <tr key={row.industry}>
                        <td className="px-4 py-2.5 text-xs font-medium text-stone-900">
                          {row.industry}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs tabular-nums text-stone-700">
                          {row.count}
                        </td>
                        <td className="px-4 py-2.5 text-right text-xs font-medium tabular-nums text-accent">
                          {row.avgIntentScore}
                        </td>
                      </tr>
                    ))
                  )}
                </tbody>
              </table>
            </div>
          </section>
        </div>

        <aside className="space-y-6 lg:col-span-5">
          <section className="rounded-md border border-hairline bg-white">
            <div className="flex items-center justify-between border-b border-hairline px-5 py-3.5">
              <h3 className="font-display text-sm font-semibold text-stone-900">
                Recent Visitor Signals
              </h3>
              <Link to="/activities" className="text-xs font-medium text-accent hover:underline">
                View All
              </Link>
            </div>
            <div className="divide-y divide-hairline">
              {recentActivities.length === 0 ? (
                <p className="px-5 py-6 text-xs text-stone-500">No tracked web events yet.</p>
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
            <p className="font-medium text-stone-900">Campaign Management Status</p>
            <p className="mt-1">
              {moduleAvailability.campaigns?.reason || 'Campaigns module is not yet implemented.'}
            </p>
          </section>
        </aside>
      </div>
    </div>
  );
}
