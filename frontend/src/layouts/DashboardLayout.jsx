import { useState } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import {
  Activity,
  BriefcaseBusiness,
  Building2,
  ContactRound,
  Megaphone,
  LayoutDashboard,
  LogOut,
  Menu,
  Shield,
  UserCog,
  Users,
  X,
} from 'lucide-react';
import { ROLES, ROLE_BADGE_STYLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { getInitials } from '../utils/formatters';
import { Badge } from '../components/ui/Badge';

const getPageTitle = (pathname) => {
  if (pathname.startsWith('/companies/')) return 'Account Details';
  if (pathname.startsWith('/companies')) return 'Companies and Accounts';
  if (pathname.startsWith('/contacts')) return 'Contacts Directory';
  if (pathname.startsWith('/leads/')) return 'Lead Details';
  if (pathname.startsWith('/leads')) return 'Sales Pipeline and Leads';
  if (pathname.startsWith('/activities')) return 'Website Activity and Intent Ledger';
  if (pathname.startsWith('/campaigns')) return 'Campaign Management';
  if (pathname.startsWith('/users')) return 'User and Team Management';
  if (pathname.startsWith('/profile')) return 'Profile and Security';
  if (pathname.startsWith('/unauthorized')) return 'Access Restricted';
  return 'Workspace Overview';
};

export function DashboardLayout() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const [mobileOpen, setMobileOpen] = useState(false);

  const navItems = [
    {
      to: '/dashboard',
      label: 'Overview',
      icon: LayoutDashboard,
      visible: true,
    },
    {
      to: '/companies',
      label: 'Companies',
      icon: Building2,
      visible: true,
    },
    {
      to: '/contacts',
      label: 'Contacts',
      icon: ContactRound,
      visible: true,
    },
    {
      to: '/leads',
      label: 'Leads',
      icon: BriefcaseBusiness,
      visible: user?.role !== ROLES.MARKETING_MANAGER,
    },
    {
      to: '/activities',
      label: 'Activity Log',
      icon: Activity,
      visible: true,
    },
    {
      to: '/campaigns',
      label: 'Campaigns',
      icon: Megaphone,
      visible: user?.role === ROLES.ADMIN || user?.role === ROLES.MARKETING_MANAGER,
    },
    {
      to: '/users',
      label: user?.role === ROLES.SALES_MANAGER ? 'Team Roster' : 'User Management',
      icon: Users,
      visible: user?.role === ROLES.ADMIN || user?.role === ROLES.SALES_MANAGER,
    },
    {
      to: '/profile',
      label: 'Profile & Security',
      icon: UserCog,
      visible: true,
    },
  ].filter((item) => item.visible);

  const handleLogout = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  const SidebarContent = () => (
    <div className="flex h-full flex-col border-r border-stone-800 bg-stone-950 text-stone-300">
      <div className="flex h-14 items-center justify-between border-b border-stone-800 px-4">
        <div className="flex items-center gap-2.5">
          <div className="flex h-7 w-7 items-center justify-center rounded-md bg-accent font-display text-xs font-bold text-white">
            MP
          </div>
          <span className="font-display text-sm font-semibold tracking-tight text-white">
            MarketPulse
          </span>
        </div>
        <button
          type="button"
          onClick={() => setMobileOpen(false)}
          aria-label="Close navigation menu"
          className="rounded p-1 text-stone-400 hover:bg-stone-800 hover:text-white lg:hidden"
        >
          <X className="h-4 w-4" />
        </button>
      </div>

      <div className="px-3 py-5">
        <p className="px-2.5 text-[11px] font-semibold uppercase tracking-widest text-stone-500">
          Workspace
        </p>
        <nav className="mt-2.5 space-y-1" aria-label="Primary Navigation">
          {navItems.map((item) => {
            const Icon = item.icon;
            return (
              <NavLink
                key={item.to}
                to={item.to}
                onClick={() => setMobileOpen(false)}
                className={({ isActive }) =>
                  `flex items-center gap-2.5 rounded-md px-2.5 py-2 text-sm font-medium transition-colors duration-150 ${
                    isActive
                      ? 'bg-stone-800 text-white'
                      : 'text-stone-400 hover:bg-stone-900 hover:text-stone-100'
                  }`
                }
              >
                <Icon className="h-4 w-4 shrink-0" />
                <span>{item.label}</span>
              </NavLink>
            );
          })}
        </nav>
      </div>

      <div className="mt-auto border-t border-stone-800 p-3">
        <div className="flex items-center gap-2.5 rounded-md px-2 py-2">
          <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-full bg-stone-800 font-display text-xs font-semibold text-stone-200">
            {getInitials(user?.name)}
          </div>
          <div className="min-w-0 flex-1">
            <p className="truncate text-xs font-medium text-white">{user?.name}</p>
            <p className="truncate text-[11px] text-stone-400">{user?.role}</p>
          </div>
        </div>
        <button
          type="button"
          onClick={handleLogout}
          className="mt-1 flex w-full items-center gap-2 rounded-md px-2.5 py-2 text-xs font-medium text-stone-400 transition-colors hover:bg-stone-800 hover:text-white"
        >
          <LogOut className="h-3.5 w-3.5" />
          <span>Sign out</span>
        </button>
      </div>
    </div>
  );

  return (
    <div className="min-h-screen bg-canvas">
      <aside className="fixed inset-y-0 left-0 z-30 hidden w-60 lg:block">
        <SidebarContent />
      </aside>

      {mobileOpen && (
        <div
          className="fixed inset-0 z-40 flex lg:hidden"
          role="dialog"
          aria-modal="true"
          onClick={(event) => {
            if (event.target === event.currentTarget) setMobileOpen(false);
          }}
        >
          <div className="fixed inset-0 bg-stone-950/50" onClick={() => setMobileOpen(false)} />
          <div className="relative z-10 w-64 max-w-[80vw]">
            <SidebarContent />
          </div>
        </div>
      )}

      <div className="lg:pl-60">
        <header className="sticky top-0 z-20 flex h-14 items-center justify-between border-b border-hairline bg-white px-4 sm:px-6">
          <div className="flex items-center gap-3">
            <button
              type="button"
              onClick={() => setMobileOpen(true)}
              aria-label="Open navigation menu"
              className="rounded-md p-1.5 text-stone-600 hover:bg-stone-100 lg:hidden"
            >
              <Menu className="h-5 w-5" />
            </button>
            <h1 className="font-display text-sm font-semibold tracking-tight text-stone-900 sm:text-base">
              {getPageTitle(location.pathname)}
            </h1>
          </div>

          <div className="flex items-center gap-3">
            <Badge className={ROLE_BADGE_STYLES[user?.role] || undefined}>
              <Shield className="mr-1 h-3 w-3" />
              {user?.role}
            </Badge>
            <button
              type="button"
              onClick={handleLogout}
              className="hidden items-center gap-1.5 rounded-md border border-hairline bg-white px-2.5 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50 sm:inline-flex"
            >
              <LogOut className="h-3.5 w-3.5" />
              Sign out
            </button>
          </div>
        </header>

        <main className="mx-auto max-w-6xl px-4 py-6 sm:px-6">
          <Outlet />
        </main>
      </div>
    </div>
  );
}
