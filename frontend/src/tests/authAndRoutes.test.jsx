import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/authContextInstance';
import { AppRoutes } from '../routes/AppRoutes';
import { ROLES } from '../constants/roles';
import * as analyticsService from '../services/analyticsService';

vi.mock('../services/analyticsService');

function renderWithAuth(authValue, initialEntry = '/dashboard') {
  return render(
    <MemoryRouter initialEntries={[initialEntry]}>
      <AuthContext.Provider value={authValue}>
        <AppRoutes />
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Auth UI, Protected Routes, and Role Navigation', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    analyticsService.fetchDashboardAnalytics.mockResolvedValue({
      role: ROLES.ADMIN,
      users: { totalUsers: 2, activeUsers: 2, inactiveUsers: 0, roleDistribution: [] },
      overview: { totalCompanies: 1, highIntentAccounts: 0, totalContacts: 0, totalActivities: 0, totalLeads: 0, openLeads: 0, convertedLeads: 0, conversionRate: 0, revenuePipeline: 0, leadsByStatus: [] },
      highIntentCompanies: [],
      recentActivities: [],
      moduleAvailability: { campaigns: { available: false, reason: 'Pending' }, tasks: { available: false, reason: 'Pending' } },
    });
  });

  it('redirects unauthenticated users from /dashboard to /login', () => {
    renderWithAuth(
      {
        user: null,
        isAuthenticated: false,
        initializing: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/dashboard'
    );

    expect(screen.getByRole('heading', { name: /sign in to marketpulse/i })).toBeInTheDocument();
  });

  it('validates login form and submits normalized email', async () => {
    const loginMock = vi.fn().mockResolvedValue({
      _id: '1',
      name: 'Admin User',
      email: 'admin@marketpulse.local',
      role: ROLES.ADMIN,
    });

    renderWithAuth(
      {
        user: null,
        isAuthenticated: false,
        initializing: false,
        login: loginMock,
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/login'
    );

    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));
    expect(screen.getByText(/enter a valid email address/i)).toBeInTheDocument();

    fireEvent.change(screen.getByLabelText(/work email/i), {
      target: { value: 'Admin@MarketPulse.local' },
    });
    fireEvent.change(screen.getByLabelText(/^password/i), {
      target: { value: 'Secret123!' },
    });
    fireEvent.click(screen.getByRole('button', { name: /sign in/i }));

    await waitFor(() => {
      expect(loginMock).toHaveBeenCalledWith({
        email: 'admin@marketpulse.local',
        password: 'Secret123!',
      });
    });
  });

  it('shows the actual password strength rules before submitting registration', () => {
    const registerMock = vi.fn();
    renderWithAuth(
      { user: null, isAuthenticated: false, initializing: false, login: vi.fn(), register: registerMock, logout: vi.fn() },
      '/register'
    );
    fireEvent.change(screen.getByLabelText(/full name/i), { target: { value: 'Poojan Person' } });
    fireEvent.change(screen.getByLabelText(/work email/i), { target: { value: 'poojan@example.com' } });
    fireEvent.change(screen.getByLabelText(/^password/i), { target: { value: 'password123' } });
    fireEvent.change(screen.getByLabelText(/confirm password/i), { target: { value: 'password123' } });
    fireEvent.click(screen.getByRole('button', { name: /create account/i }));
    expect(screen.getByText(/uppercase and lowercase letters, a number, and a symbol/i)).toBeInTheDocument();
    expect(registerMock).not.toHaveBeenCalled();
  });

  it('blocks Sales Representative from /users via RoleRoute and hides User Management nav', () => {
    renderWithAuth(
      {
        user: {
          _id: '2',
          name: 'Rep User',
          email: 'rep@marketpulse.local',
          role: ROLES.SALES_REPRESENTATIVE,
        },
        isAuthenticated: true,
        initializing: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/users'
    );

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /user management/i })).not.toBeInTheDocument();
  });

  it('shows User Management navigation for Admin on /dashboard', async () => {
    renderWithAuth(
      {
        user: {
          _id: '1',
          name: 'Admin User',
          email: 'admin@marketpulse.local',
          role: ROLES.ADMIN,
        },
        isAuthenticated: true,
        initializing: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/dashboard'
    );

    expect(
      await screen.findByRole('heading', { name: /organization operations and governance/i })
    ).toBeInTheDocument();
    expect(screen.getByRole('link', { name: /user management/i })).toBeInTheDocument();
  });

  it('redirects initial Admin with mustChangePassword=true to /change-password', () => {
    renderWithAuth(
      {
        user: {
          _id: '1',
          name: 'admin',
          email: 'admin@admin.com',
          role: ROLES.ADMIN,
          mustChangePassword: true,
        },
        isAuthenticated: true,
        initializing: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/dashboard'
    );

    expect(screen.getByRole('heading', { name: /set a new password/i })).toBeInTheDocument();
  });

  it('blocks Marketing Manager from /leads and hides Leads navigation', () => {
    renderWithAuth(
      {
        user: {
          _id: '3',
          name: 'Marketing User',
          email: 'mkt@marketpulse.local',
          role: ROLES.MARKETING_MANAGER,
          mustChangePassword: false,
        },
        isAuthenticated: true,
        initializing: false,
        login: vi.fn(),
        register: vi.fn(),
        logout: vi.fn(),
      },
      '/leads'
    );

    expect(screen.getByRole('heading', { name: /access denied/i })).toBeInTheDocument();
    expect(screen.queryByRole('link', { name: /^leads$/i })).not.toBeInTheDocument();
  });
});
