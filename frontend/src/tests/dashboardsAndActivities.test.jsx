import { describe, expect, it, vi, beforeEach } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MemoryRouter } from 'react-router-dom';
import { AuthContext } from '../context/authContextInstance';
import { ROLES } from '../constants/roles';
import { DashboardPage } from '../pages/DashboardPage';
import { ActivitiesPage } from '../pages/ActivitiesPage';
import * as analyticsService from '../services/analyticsService';
import * as activityService from '../services/activityService';
import * as companyService from '../services/companyService';

vi.mock('../services/analyticsService');
vi.mock('../services/activityService');
vi.mock('../services/companyService');

describe('Role-Specific Dashboards & Activities UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
  });

  it('renders distinct Sales Manager team workload dashboard', async () => {
    analyticsService.fetchDashboardAnalytics.mockResolvedValue({
      role: ROLES.SALES_MANAGER,
      teamSummary: {
        teamRepsCount: 2,
        teamCompaniesCount: 5,
        unassignedCompaniesCount: 1,
        unassignedLeadsCount: 2,
        revenuePipeline: 120000,
        conversionRate: 25,
        convertedLeads: 1,
        totalLeads: 4,
        openLeads: 3,
        leadsByStatus: [],
      },
      repPerformance: [
        { userId: 'r1', name: 'Priya Nair', email: 'priya@ex.com', assignedCompanies: 3, openLeads: 2, convertedLeads: 1, pipelineValue: 90000 },
      ],
      highIntentCompanies: [],
      moduleAvailability: { tasks: { available: false, reason: 'Tasks pending.' } },
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { _id: 'm1', role: ROLES.SALES_MANAGER }, isAuthenticated: true, initializing: false }}>
          <DashboardPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /team pipeline, coverage, and workload/i })).toBeInTheDocument();
    expect(screen.getByText('Priya Nair')).toBeInTheDocument();
    expect(screen.getByText('$120,000')).toBeInTheDocument();
  });

  it('renders distinct Sales Representative personal desk dashboard', async () => {
    analyticsService.fetchDashboardAnalytics.mockResolvedValue({
      role: ROLES.SALES_REPRESENTATIVE,
      personalSummary: {
        assignedCompaniesCount: 2,
        highIntentAssignedCount: 1,
        revenuePipeline: 45000,
        openLeads: 1,
        convertedLeads: 0,
        totalLeads: 1,
        conversionRate: 0,
        leadsByStatus: [{ status: 'Qualified', count: 1, value: 45000 }],
      },
      assignedCompanies: [{ _id: 'c1', name: 'Aura Jewels', industry: 'Jewellery', location: 'Mumbai', status: 'Prospect', intentScore: 80, intentLevel: 'High' }],
      recentActivities: [],
      moduleAvailability: { tasks: { available: false, reason: 'Tasks pending.' } },
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { _id: 'r1', role: ROLES.SALES_REPRESENTATIVE }, isAuthenticated: true, initializing: false }}>
          <DashboardPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /my assigned accounts and opportunities/i })).toBeInTheDocument();
    expect(screen.getByText('Aura Jewels')).toBeInTheDocument();
  });

  it('renders distinct Marketing Manager intelligence dashboard with honest pending campaigns notice', async () => {
    analyticsService.fetchDashboardAnalytics.mockResolvedValue({
      role: ROLES.MARKETING_MANAGER,
      intelligence: { totalCompanies: 8, totalContacts: 20, totalActivities: 14, highIntentAccounts: 2, mediumIntentAccounts: 3, lowIntentAccounts: 3 },
      companiesByIndustry: [{ industry: 'Jewellery', count: 5, avgIntentScore: 61 }],
      topEngagedCompanies: [],
      recentActivities: [],
      moduleAvailability: { campaigns: { available: false, reason: 'Campaigns module pending.' } },
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { _id: 'mk1', role: ROLES.MARKETING_MANAGER }, isAuthenticated: true, initializing: false }}>
          <DashboardPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: /target audience readiness and website intent/i })).toBeInTheDocument();
    expect(screen.getByText('Campaigns module pending.')).toBeInTheDocument();
  });

  it('renders ActivitiesPage ledger with events and reversal option for Admin', async () => {
    companyService.listCompanies.mockResolvedValue({ companies: [{ _id: 'c1', name: 'Aura Jewels' }] });
    activityService.listActivities.mockResolvedValue({
      activities: [
        {
          _id: 'a1',
          eventType: 'Pricing Page Visit',
          entryType: 'Event',
          companyId: { _id: 'c1', name: 'Aura Jewels' },
          visitedPage: '/pricing',
          sessionId: 'sess_1',
          pointsAwarded: 20,
          occurredAt: '2026-12-09T00:00:00.000Z',
        },
      ],
      pagination: { page: 1, limit: 15, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });

    render(
      <MemoryRouter>
        <AuthContext.Provider value={{ user: { _id: 'u1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}>
          <ActivitiesPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Pricing Page Visit')).toBeInTheDocument();
    expect(screen.getByText('+20')).toBeInTheDocument();
    expect(screen.getByRole('button', { name: /reverse pricing page visit/i })).toBeInTheDocument();
  });
});
