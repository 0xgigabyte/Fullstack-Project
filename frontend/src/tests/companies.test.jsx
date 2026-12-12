import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/authContextInstance';
import { ROLES } from '../constants/roles';
import { CompaniesPage } from '../pages/CompaniesPage';
import { CompanyDetailPage } from '../pages/CompanyDetailPage';
import * as companyService from '../services/companyService';
import * as activityService from '../services/activityService';
import * as userService from '../services/userService';

vi.mock('../services/companyService');
vi.mock('../services/activityService');
vi.mock('../services/userService');

const sampleCompanies = [
  {
    _id: '507f1f77bcf86cd799439051',
    name: 'Aura Jewels Pvt Ltd',
    website: 'https://aurajewels.example.com',
    industry: 'Jewellery Manufacturing',
    location: 'Mumbai, India',
    employeeCount: 240,
    annualRevenue: 4500000,
    companySize: 'Medium',
    status: 'Prospect',
    intentScore: 0,
    intentLevel: 'Low',
    assignedTo: { _id: 'rep1', name: 'Priya Nair', email: 'priya@example.com' },
    isArchived: false,
    createdAt: '2026-12-08T00:00:00.000Z',
  },
];

function renderCompanies(role = ROLES.ADMIN) {
  return render(
    <MemoryRouter initialEntries={['/companies']}>
      <AuthContext.Provider
        value={{
          user: { _id: 'u1', name: 'Test User', email: 'test@example.com', role },
          isAuthenticated: true,
          initializing: false,
        }}
      >
        <Routes>
          <Route path="/companies" element={<CompaniesPage />} />
          <Route path="/companies/:id" element={<CompanyDetailPage />} />
        </Routes>
      </AuthContext.Provider>
    </MemoryRouter>
  );
}

describe('Companies UI & Role Interactions', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    companyService.listCompanies.mockResolvedValue({
      companies: sampleCompanies,
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    userService.listUsers.mockResolvedValue({
      users: [{ _id: 'rep1', name: 'Priya Nair', email: 'priya@example.com' }],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
  });

  it('loads companies from backend API and allows Admin to create a new company', async () => {
    companyService.createCompany.mockResolvedValue({ ...sampleCompanies[0], _id: '507f1f77bcf86cd799439052', name: 'Kaveri Gold' });
    renderCompanies(ROLES.ADMIN);

    expect(await screen.findByText('Aura Jewels Pvt Ltd')).toBeInTheDocument();
    expect(screen.getByText('Jewellery Manufacturing')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add company/i }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText(/company name/i), { target: { value: 'Kaveri Gold' } });
    fireEvent.change(dialog.getByLabelText(/industry/i), { target: { value: 'Jewellery' } });
    fireEvent.change(dialog.getByLabelText(/location/i), { target: { value: 'Jaipur, India' } });
    fireEvent.click(dialog.getByRole('button', { name: /create company/i }));

    await waitFor(() => {
      expect(companyService.createCompany).toHaveBeenCalledWith(
        expect.objectContaining({
          name: 'Kaveri Gold',
          industry: 'Jewellery',
          location: 'Jaipur, India',
          companySize: 'Medium',
          status: 'Prospect',
        })
      );
    });
  });

  it('passes filter and sort selections to server-side listCompanies', async () => {
    renderCompanies(ROLES.ADMIN);
    await screen.findByText('Aura Jewels Pvt Ltd');

    fireEvent.change(screen.getByLabelText(/filter by status/i), { target: { value: 'Customer' } });
    fireEvent.change(screen.getByLabelText(/sort companies/i), { target: { value: 'annualRevenue:desc' } });

    await waitFor(() => {
      expect(companyService.listCompanies).toHaveBeenLastCalledWith(
        expect.objectContaining({
          status: 'Customer',
          sortBy: 'annualRevenue',
          sortOrder: 'desc',
        })
      );
    });
  });

  it('hides Add, Edit, Assign, and Archive controls for Sales Representative', async () => {
    renderCompanies(ROLES.SALES_REPRESENTATIVE);
    await screen.findByText('Aura Jewels Pvt Ltd');

    expect(screen.queryByRole('button', { name: /add company/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/edit aura jewels/i)).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/archive aura jewels/i)).not.toBeInTheDocument();
  });

  it('renders CompanyDetailPage with firmographics, real counts, and intent breakdown', async () => {
    companyService.getCompanyById.mockResolvedValue({
      company: sampleCompanies[0],
      summary: { contactsCount: 4, openLeadsCount: 2, activitiesCount: 1 },
    });
    activityService.getCompanyIntent.mockResolvedValue({
      companyId: '507f1f77bcf86cd799439051',
      intentScore: 20,
      intentLevel: 'Low',
      rawPoints: 20,
      breakdown: [{ eventType: 'Pricing Page Visit', eventCount: 1, reversalCount: 0, netPoints: 20 }],
    });
    activityService.listActivities.mockResolvedValue({
      activities: [
        {
          _id: 'a1',
          eventType: 'Pricing Page Visit',
          entryType: 'Event',
          visitedPage: '/pricing',
          sessionId: 'sess_1',
          pointsAwarded: 20,
          occurredAt: '2026-12-09T00:00:00.000Z',
        },
      ],
    });

    render(
      <MemoryRouter initialEntries={['/companies/507f1f77bcf86cd799439051']}>
        <AuthContext.Provider
          value={{
            user: { _id: 'u1', name: 'Admin User', email: 'admin@example.com', role: ROLES.ADMIN },
            isAuthenticated: true,
            initializing: false,
          }}
        >
          <Routes>
            <Route path="/companies/:id" element={<CompanyDetailPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'Aura Jewels Pvt Ltd' })).toBeInTheDocument();
    expect(screen.getByText('$4,500,000')).toBeInTheDocument();
    expect(screen.getByText('4')).toBeInTheDocument();
    expect(screen.getByText('2')).toBeInTheDocument();
    expect(await screen.findByText('Raw: 20 pts')).toBeInTheDocument();
    expect(screen.getAllByText('Pricing Page Visit').length).toBeGreaterThanOrEqual(1);
  });
});
