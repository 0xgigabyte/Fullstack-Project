import { Activity, ShieldCheck, Target } from 'lucide-react';

export function AuthLayout({ title, subtitle, children }) {
  return (
    <div className="min-h-screen bg-canvas lg:grid lg:grid-cols-12">
      <aside className="hidden border-r border-stone-800 bg-stone-950 px-10 py-12 text-stone-100 lg:col-span-5 lg:flex lg:flex-col lg:justify-between">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent font-display text-sm font-bold text-white">
              MP
            </div>
            <span className="font-display text-base font-semibold tracking-tight text-white">
              MarketPulse
            </span>
          </div>

          <div className="mt-14 max-w-md space-y-4">
            <p className="text-xs font-semibold uppercase tracking-widest text-teal-400">
              B2B Revenue Intelligence
            </p>
            <h1 className="font-display text-2xl font-semibold leading-snug tracking-tight text-white">
              Turn account signals into prioritized revenue pipeline.
            </h1>
            <p className="text-sm leading-relaxed text-stone-400">
              Centralize prospect accounts, score website engagement, and align sales and
              marketing teams around verified buying intent.
            </p>
          </div>

          <div className="mt-12 space-y-5 border-t border-stone-800 pt-8">
            <div className="flex items-start gap-3">
              <Activity className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <div>
                <p className="text-sm font-medium text-stone-100">Backend Buying Intent Engine</p>
                <p className="text-xs text-stone-400">
                  Deterministic scoring across website visits, downloads, and enquiries.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <Target className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <div>
                <p className="text-sm font-medium text-stone-100">Account-Based Targeting</p>
                <p className="text-xs text-stone-400">
                  Segment prospects by firmographics, location, and intent classification.
                </p>
              </div>
            </div>
            <div className="flex items-start gap-3">
              <ShieldCheck className="mt-0.5 h-4 w-4 shrink-0 text-teal-400" />
              <div>
                <p className="text-sm font-medium text-stone-100">Role-Enforced Governance</p>
                <p className="text-xs text-stone-400">
                  Backend RBAC across Admin, Sales Manager, Sales Rep, and Marketing roles.
                </p>
              </div>
            </div>
          </div>
        </div>

        <p className="text-xs text-stone-500">
          MarketPulse Platform | JWT Authentication and Backend RBAC
        </p>
      </aside>

      <main className="flex min-h-screen items-center justify-center px-4 py-10 sm:px-6 lg:col-span-7 lg:px-12">
        <div className="w-full max-w-md">
          <div className="mb-6 flex items-center gap-2 lg:hidden">
            <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-display text-xs font-bold text-white">
              MP
            </div>
            <span className="font-display text-sm font-semibold text-stone-900">MarketPulse</span>
          </div>

          <div className="rounded-md border border-hairline bg-white p-6 sm:p-8">
            <div className="mb-6">
              <h2 className="font-display text-lg font-semibold tracking-tight text-stone-900">
                {title}
              </h2>
              {subtitle && <p className="mt-1 text-sm text-stone-500">{subtitle}</p>}
            </div>
            {children}
          </div>
        </div>
      </main>
    </div>
  );
}
