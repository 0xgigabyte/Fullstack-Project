import { beforeEach, describe, expect, it, vi } from 'vitest';
import { fireEvent, render, screen } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/authContextInstance';
import { ROLES } from '../constants/roles';
import { CampaignsPage } from '../pages/CampaignsPage';
import * as campaigns from '../services/campaignService';

vi.mock('../services/campaignService');

const campaign = {
  _id: '507f1f77bcf86cd799439051', name: 'ERP Adoption Program', status: 'Draft',
  description: 'Reach software accounts', targetIndustry: 'Software',
  startDate: '2026-12-01T00:00:00.000Z', endDate: '2027-01-01T23:59:59.000Z',
};

describe('Campaign management', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    campaigns.listCampaigns.mockResolvedValue({ campaigns: [campaign], pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false } });
    campaigns.getCampaign.mockResolvedValue({ campaign, performance: { totalTargetedCompanies: 2, totalTargetedContacts: 3, enquiriesCount: 1, convertedLeadsCount: 0, conversionRate: 0 } });
    campaigns.listCampaignAccounts.mockResolvedValue({ accounts: [], pagination: { page: 1, limit: 10, total: 0, totalPages: 1 } });
  });

  it('loads campaigns and displays database-backed performance and audience state', async () => {
    render(
      <MemoryRouter initialEntries={['/campaigns']}>
        <AuthContext.Provider value={{ user: { _id: 'admin-1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}>
          <Routes><Route path="/campaigns" element={<CampaignsPage />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    fireEvent.click(await screen.findByRole('button', { name: /ERP Adoption Program/i }));
    expect(await screen.findByText('Targeted companies')).toBeInTheDocument();
    expect(screen.getByText('Associated contacts')).toBeInTheDocument();
    expect(screen.getByText('No target companies yet. Add accounts by criteria or select them manually.')).toBeInTheDocument();
    expect(campaigns.getCampaign).toHaveBeenCalledWith(campaign._id);
  });

  it('updates campaign fields without sending client-only form state to the API', async () => {
    campaigns.updateCampaign.mockResolvedValue({ ...campaign, name: 'Updated Adoption Program' });
    render(
      <MemoryRouter initialEntries={['/campaigns']}>
        <AuthContext.Provider value={{ user: { _id: 'admin-1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}>
          <Routes><Route path="/campaigns" element={<CampaignsPage />} /></Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );
    fireEvent.click(await screen.findByRole('button', { name: /ERP Adoption Program/i }));
    fireEvent.click(await screen.findByRole('button', { name: 'Edit' }));
    fireEvent.change(screen.getByLabelText('Campaign name'), { target: { value: 'Updated Adoption Program' } });
    fireEvent.click(screen.getByRole('button', { name: 'Save changes' }));
    await screen.findByText('Campaign changes saved.');
    expect(campaigns.updateCampaign).toHaveBeenCalledWith(campaign._id, expect.objectContaining({ name: 'Updated Adoption Program' }));
    expect(campaigns.updateCampaign.mock.calls[0][1]).not.toHaveProperty('autoPopulateTargets');
  });
});
