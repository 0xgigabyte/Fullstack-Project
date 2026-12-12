import { describe, expect, it, vi, beforeEach } from 'vitest';
import { fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import { AuthContext } from '../context/authContextInstance';
import { ROLES } from '../constants/roles';
import { ContactsPage } from '../pages/ContactsPage';
import { LeadsPage } from '../pages/LeadsPage';
import { LeadDetailPage } from '../pages/LeadDetailPage';
import * as companyService from '../services/companyService';
import * as contactService from '../services/contactService';
import * as leadService from '../services/leadService';
import * as userService from '../services/userService';

vi.mock('../services/companyService');
vi.mock('../services/contactService');
vi.mock('../services/leadService');
vi.mock('../services/userService');

const sampleCompany = {
  _id: 'comp1',
  name: 'Aura Jewels',
  industry: 'Jewellery',
  status: 'Prospect',
};

const sampleContact = {
  _id: 'cont1',
  companyId: sampleCompany,
  firstName: 'Asha',
  lastName: 'Mehta',
  email: 'asha@aurajewels.com',
  designation: 'COO',
  phone: '+91 98200 12345',
  createdAt: '2026-12-08T00:00:00.000Z',
};

const sampleLead = {
  _id: 'lead1',
  companyId: sampleCompany,
  contactId: sampleContact,
  assignedTo: { _id: 'rep1', name: 'Priya Nair', email: 'priya@example.com' },
  title: 'ERP Annual Suite',
  status: 'Qualified',
  estimatedValue: 45000,
  source: 'Manual',
  notes: [],
  createdAt: '2026-12-08T00:00:00.000Z',
};

describe('Contacts & Leads UI', () => {
  beforeEach(() => {
    vi.clearAllMocks();
    companyService.listCompanies.mockResolvedValue({
      companies: [sampleCompany],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    userService.listUsers.mockResolvedValue({
      users: [{ _id: 'rep1', name: 'Priya Nair', email: 'priya@example.com' }],
      pagination: { page: 1, limit: 100, total: 1, totalPages: 1 },
    });
    contactService.listContacts.mockResolvedValue({
      contacts: [sampleContact],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
    leadService.listLeads.mockResolvedValue({
      leads: [sampleLead],
      pagination: { page: 1, limit: 10, total: 1, totalPages: 1, hasNextPage: false, hasPrevPage: false },
    });
  });

  it('lists contacts and submits new contact linked to a company', async () => {
    contactService.createContact.mockResolvedValue(sampleContact);
    render(
      <MemoryRouter initialEntries={['/contacts']}>
        <AuthContext.Provider
          value={{ user: { _id: 'u1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}
        >
          <ContactsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Asha Mehta')).toBeInTheDocument();

    fireEvent.click(screen.getByRole('button', { name: /add contact/i }));
    const dialog = within(screen.getByRole('dialog'));
    fireEvent.change(dialog.getByLabelText(/first name/i), { target: { value: 'Kiran' } });
    fireEvent.change(dialog.getByLabelText(/last name/i), { target: { value: 'Shah' } });
    fireEvent.change(dialog.getByLabelText(/email/i), { target: { value: 'kiran@aurajewels.com' } });
    fireEvent.click(dialog.getByRole('button', { name: /create contact/i }));

    await waitFor(() => {
      expect(contactService.createContact).toHaveBeenCalledWith(
        expect.objectContaining({
          companyId: 'comp1',
          firstName: 'Kiran',
          lastName: 'Shah',
          email: 'kiran@aurajewels.com',
        })
      );
    });
  });

  it('hides Add Contact and Archive controls for Marketing Manager', async () => {
    render(
      <MemoryRouter initialEntries={['/contacts']}>
        <AuthContext.Provider
          value={{ user: { _id: 'm1', role: ROLES.MARKETING_MANAGER }, isAuthenticated: true, initializing: false }}
        >
          <ContactsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('Asha Mehta')).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /add contact/i })).not.toBeInTheDocument();
    expect(screen.queryByLabelText(/archive asha mehta/i)).not.toBeInTheDocument();
  });

  it('filters LeadsPage by stage and updates stage + adds note on LeadDetailPage', async () => {
    leadService.getLeadById.mockResolvedValue(sampleLead);
    leadService.updateLeadStatus.mockResolvedValue({ ...sampleLead, status: 'Converted' });
    leadService.addLeadNote.mockResolvedValue({
      ...sampleLead,
      notes: [{ _id: 'n1', body: 'Signed PO', authorId: { name: 'Admin' }, createdAt: '2026-12-09T00:00:00.000Z' }],
    });

    const { unmount } = render(
      <MemoryRouter initialEntries={['/leads']}>
        <AuthContext.Provider
          value={{ user: { _id: 'u1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}
        >
          <LeadsPage />
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByText('ERP Annual Suite')).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Qualified' }));
    await waitFor(() => {
      expect(leadService.listLeads).toHaveBeenLastCalledWith(
        expect.objectContaining({ status: 'Qualified' })
      );
    });
    unmount();

    render(
      <MemoryRouter initialEntries={['/leads/lead1']}>
        <AuthContext.Provider
          value={{ user: { _id: 'u1', role: ROLES.ADMIN }, isAuthenticated: true, initializing: false }}
        >
          <Routes>
            <Route path="/leads/:id" element={<LeadDetailPage />} />
          </Routes>
        </AuthContext.Provider>
      </MemoryRouter>
    );

    expect(await screen.findByRole('heading', { name: 'ERP Annual Suite' })).toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Converted' }));
    fireEvent.click(screen.getByRole('button', { name: /update stage/i }));
    await waitFor(() => {
      expect(leadService.updateLeadStatus).toHaveBeenCalledWith('lead1', {
        status: 'Converted',
        lostReason: null,
      });
    });

    fireEvent.change(screen.getByLabelText(/add sales note/i), { target: { value: 'Signed PO' } });
    fireEvent.click(screen.getByRole('button', { name: /add note/i }));
    await waitFor(() => {
      expect(leadService.addLeadNote).toHaveBeenCalledWith('lead1', 'Signed PO');
    });
  });
});
