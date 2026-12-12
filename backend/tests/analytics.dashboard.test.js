const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_marketpulse_12345';

jest.mock('../src/models/User');
jest.mock('../src/models/Company');
jest.mock('../src/models/Contact');
jest.mock('../src/models/Lead');
jest.mock('../src/models/Activity');

const User = require('../src/models/User');
const Company = require('../src/models/Company');
const Contact = require('../src/models/Contact');
const Lead = require('../src/models/Lead');
const Activity = require('../src/models/Activity');
const app = require('../src/app');

const IDS = {
  ADMIN: '507f1f77bcf86cd799439001',
  MANAGER: '507f1f77bcf86cd799439002',
  REP: '507f1f77bcf86cd799439003',
  MARKETING: '507f1f77bcf86cd799439005',
};

const signFor = (id, role) =>
  jwt.sign({ sub: id, role }, process.env.JWT_SECRET);

const mockAuthUser = (id, role) => {
  User.findById.mockReturnValueOnce({
    select: jest.fn().mockResolvedValue({ _id: id, role, isActive: true }),
  });
};

const emptyFindChain = (val = []) => ({
  select: jest.fn().mockReturnThis(),
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  limit: jest.fn().mockResolvedValue(val),
});

describe('Role-Specific Analytics Dashboard API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/analytics/dashboard returns Admin control-center payload with user governance', async () => {
    mockAuthUser(IDS.ADMIN, 'Admin');
    User.aggregate.mockResolvedValueOnce([
      { _id: 'Admin', total: 1, active: 1, inactive: 0 },
      { _id: 'Sales Representative', total: 3, active: 3, inactive: 0 },
    ]);
    User.countDocuments.mockResolvedValueOnce(0);
    Company.countDocuments.mockResolvedValueOnce(12).mockResolvedValueOnce(4);
    Contact.countDocuments.mockResolvedValueOnce(28);
    Activity.countDocuments.mockResolvedValueOnce(45);
    Lead.aggregate.mockResolvedValueOnce([
      { _id: 'Proposal', count: 2, value: 80000 },
      { _id: 'Converted', count: 1, value: 40000 },
    ]);
    Company.find.mockReturnValueOnce(emptyFindChain([]));
    Activity.find.mockReturnValueOnce(emptyFindChain([]));

    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${signFor(IDS.ADMIN, 'Admin')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('Admin');
    expect(res.body.data.users.totalUsers).toBe(4);
    expect(res.body.data.overview.revenuePipeline).toBe(80000);
    expect(res.body.data.moduleAvailability.campaigns.available).toBe(false);
  });

  test('GET /api/analytics/dashboard returns Sales Manager team payload and repPerformance', async () => {
    mockAuthUser(IDS.MANAGER, 'Sales Manager');
    User.find.mockReturnValueOnce({
      select: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([{ _id: IDS.REP, name: 'Rep One', email: 'r@ex.com' }]),
      }),
    });
    Lead.aggregate
      .mockResolvedValueOnce([{ _id: 'Qualified', count: 2, value: 50000 }])
      .mockResolvedValueOnce([
        { _id: IDS.REP, totalLeads: 2, openLeads: 2, convertedLeads: 0, pipelineValue: 50000 },
      ]);
    Company.aggregate.mockResolvedValueOnce([{ _id: IDS.REP, assignedCompanies: 3 }]);
    Company.countDocuments.mockResolvedValueOnce(3).mockResolvedValueOnce(1);
    Company.find.mockReturnValueOnce(emptyFindChain([]));
    Lead.countDocuments.mockResolvedValueOnce(1);

    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${signFor(IDS.MANAGER, 'Sales Manager')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('Sales Manager');
    expect(res.body.data.repPerformance[0].assignedCompanies).toBe(3);
    expect(res.body.data.repPerformance[0].pipelineValue).toBe(50000);
  });

  test('GET /api/analytics/dashboard returns Sales Representative personal scope', async () => {
    mockAuthUser(IDS.REP, 'Sales Representative');
    Company.find.mockReturnValueOnce({
      select: jest.fn().mockReturnValue({
        sort: jest.fn().mockResolvedValue([
          { _id: 'c1', name: 'Aura Jewels', intentScore: 80, intentLevel: 'High' },
        ]),
      }),
    });
    Lead.aggregate.mockResolvedValueOnce([{ _id: 'Negotiation', count: 1, value: 30000 }]);
    Activity.find.mockReturnValueOnce(emptyFindChain([]));

    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${signFor(IDS.REP, 'Sales Representative')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('Sales Representative');
    expect(res.body.data.personalSummary.assignedCompaniesCount).toBe(1);
    expect(res.body.data.personalSummary.highIntentAssignedCount).toBe(1);
  });

  test('GET /api/analytics/dashboard returns Marketing Manager intelligence and honest campaigns notice', async () => {
    mockAuthUser(IDS.MARKETING, 'Marketing Manager');
    Company.countDocuments.mockResolvedValueOnce(10);
    Contact.countDocuments.mockResolvedValueOnce(24);
    Activity.countDocuments.mockResolvedValueOnce(18);
    Company.aggregate
      .mockResolvedValueOnce([
        { _id: 'High', count: 2 },
        { _id: 'Medium', count: 3 },
        { _id: 'Low', count: 5 },
      ])
      .mockResolvedValueOnce([{ _id: 'Jewellery', count: 6, avgIntentScore: 52 }]);
    Company.find.mockReturnValueOnce(emptyFindChain([]));
    Activity.find.mockReturnValueOnce(emptyFindChain([]));

    const res = await request(app)
      .get('/api/analytics/dashboard')
      .set('Authorization', `Bearer ${signFor(IDS.MARKETING, 'Marketing Manager')}`);

    expect(res.status).toBe(200);
    expect(res.body.data.role).toBe('Marketing Manager');
    expect(res.body.data.intelligence.highIntentAccounts).toBe(2);
    expect(res.body.data.moduleAvailability.campaigns.available).toBe(false);
  });
});
