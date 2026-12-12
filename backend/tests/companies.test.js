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
  OTHER_MANAGER: '507f1f77bcf86cd799439099',
  REP: '507f1f77bcf86cd799439003',
  OTHER_REP: '507f1f77bcf86cd799439004',
  MARKETING: '507f1f77bcf86cd799439005',
  COMPANY: '507f1f77bcf86cd799439051',
};

const makeUser = (id, role, extra = {}) => ({
  _id: id,
  name: `${role} User`,
  email: `${role.toLowerCase().replace(/\s+/g, '')}@example.com`,
  role,
  managerId: null,
  isActive: true,
  ...extra,
});

const makeCompanyDoc = (overrides = {}) => ({
  _id: IDS.COMPANY,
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
  lastActivityAt: null,
  assignedTo: { _id: IDS.REP, name: 'Sales Representative User', email: 'rep@example.com', role: 'Sales Representative' },
  createdBy: { _id: IDS.ADMIN, name: 'Admin User', email: 'admin@example.com' },
  isArchived: false,
  archivedAt: null,
  archivedBy: null,
  save: jest.fn().mockResolvedValue(true),
  ...overrides,
});

const signFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

const mockAuthUser = (user) => {
  User.findById.mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });
};

const mockCompanyPopulateChain = (resolvedDoc) => ({
  populate: jest.fn().mockReturnValue({
    populate: jest.fn().mockReturnValue({
      populate: jest.fn().mockResolvedValue(resolvedDoc),
    }),
  }),
});

const mockCompanyTwoPopulateChain = (resolvedDoc) => ({
  populate: jest.fn().mockReturnValue({
    populate: jest.fn().mockResolvedValue(resolvedDoc),
  }),
});

describe('Companies API & RBAC', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/companies applies filters, sort, pagination, and excludes archived by default', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    const company = makeCompanyDoc();
    mockAuthUser(admin);

    const listChain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([company]),
    };
    Company.find.mockReturnValue(listChain);
    Company.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/companies?page=2&limit=5&search=Aura&companySize=Medium&status=Prospect&sortBy=annualRevenue&sortOrder=asc')
      .set('Authorization', `Bearer ${signFor(admin)}`);

    expect(res.status).toBe(200);
    expect(Company.find).toHaveBeenCalledWith(
      expect.objectContaining({
        isArchived: false,
        companySize: 'Medium',
        status: 'Prospect',
        $or: expect.any(Array),
      })
    );
    expect(listChain.sort).toHaveBeenCalledWith({ annualRevenue: 1, _id: -1 });
    expect(listChain.skip).toHaveBeenCalledWith(5);
    expect(listChain.limit).toHaveBeenCalledWith(5);
    expect(res.body.data).toHaveLength(1);
  });

  test('GET /api/companies scopes Sales Representative strictly to assigned companies and blocks includeArchived', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);

    const listChain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([]),
    };
    Company.find.mockReturnValue(listChain);
    Company.countDocuments.mockResolvedValue(0);

    const res = await request(app)
      .get('/api/companies')
      .set('Authorization', `Bearer ${signFor(rep)}`);

    expect(res.status).toBe(200);
    expect(Company.find).toHaveBeenCalledWith(
      expect.objectContaining({
        isArchived: false,
        assignedTo: IDS.REP,
      })
    );

    mockAuthUser(rep);
    const archivedAttempt = await request(app)
      .get('/api/companies?includeArchived=true')
      .set('Authorization', `Bearer ${signFor(rep)}`);
    expect(archivedAttempt.status).toBe(403);
  });

  test('POST /api/companies rejects client intentScore and forbids Sales Rep creation (403)', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);

    const repRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({
        name: 'Forbidden Co',
        industry: 'Retail',
        location: 'Delhi',
        companySize: 'Small',
      });
    expect(repRes.status).toBe(403);

    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);
    const tamperRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({
        name: 'Tamper Co',
        industry: 'Retail',
        location: 'Delhi',
        companySize: 'Small',
        intentScore: 95,
      });
    expect(tamperRes.status).toBe(400);
    expect(tamperRes.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/companies creates company for Admin and prevents Marketing Manager from assigning rep', async () => {
    const mkt = makeUser(IDS.MARKETING, 'Marketing Manager');
    mockAuthUser(mkt);

    const mktAssignAttempt = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${signFor(mkt)}`)
      .send({
        name: 'GemTech',
        industry: 'Software',
        location: 'Pune',
        companySize: 'Medium',
        assignedTo: IDS.REP,
      });
    expect(mktAssignAttempt.status).toBe(403);

    const admin = makeUser(IDS.ADMIN, 'Admin');
    const createdDoc = makeCompanyDoc({ name: 'GemTech', assignedTo: null });
    mockAuthUser(admin);
    Company.create.mockResolvedValueOnce(createdDoc);
    Company.findById.mockReturnValueOnce(mockCompanyTwoPopulateChain(createdDoc));

    const okRes = await request(app)
      .post('/api/companies')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({
        name: 'GemTech',
        industry: 'Software',
        location: 'Pune',
        companySize: 'Medium',
      });

    expect(okRes.status).toBe(201);
    expect(Company.create).toHaveBeenCalledWith(
      expect.objectContaining({
        intentScore: 0,
        intentLevel: 'Low',
        isArchived: false,
      })
    );
  });

  test('GET /api/companies/:id validates ObjectId, enforces Sales Rep ownership, and returns detail summary', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);

    const badIdRes = await request(app)
      .get('/api/companies/invalid-id')
      .set('Authorization', `Bearer ${signFor(admin)}`);
    expect(badIdRes.status).toBe(400);
    expect(badIdRes.body.error.code).toBe('INVALID_ID');

    const otherRep = makeUser(IDS.OTHER_REP, 'Sales Representative');
    const companyOwnedByRep = makeCompanyDoc();
    mockAuthUser(otherRep);
    Company.findById.mockReturnValueOnce(mockCompanyPopulateChain(companyOwnedByRep));

    const forbiddenRes = await request(app)
      .get(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(otherRep)}`);
    expect(forbiddenRes.status).toBe(403);

    mockAuthUser(admin);
    Company.findById.mockReturnValueOnce(mockCompanyPopulateChain(companyOwnedByRep));
    Contact.countDocuments.mockResolvedValueOnce(3);
    Lead.countDocuments.mockResolvedValueOnce(2);
    Activity.countDocuments.mockResolvedValueOnce(4);
    const okRes = await request(app)
      .get(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(admin)}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data.company.name).toBe('Aura Jewels Pvt Ltd');
    expect(okRes.body.data.summary).toEqual({
      contactsCount: 3,
      openLeadsCount: 2,
      activitiesCount: 4,
    });
  });

  test('PUT /api/companies/:id updates company for Sales Manager and forbids Marketing Manager', async () => {
    const mkt = makeUser(IDS.MARKETING, 'Marketing Manager');
    mockAuthUser(mkt);
    const mktRes = await request(app)
      .put(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(mkt)}`)
      .send({ status: 'Customer' });
    expect(mktRes.status).toBe(403);

    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    const doc = makeCompanyDoc();
    mockAuthUser(mgr);
    Company.findById
      .mockResolvedValueOnce(doc)
      .mockReturnValueOnce(mockCompanyTwoPopulateChain({ ...doc, status: 'Customer' }));

    const okRes = await request(app)
      .put(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(mgr)}`)
      .send({ status: 'Customer' });
    expect(okRes.status).toBe(200);
    expect(doc.status).toBe('Customer');
    expect(doc.save).toHaveBeenCalled();
  });

  test('PATCH /api/companies/:id/assign validates rep role and Sales Manager team boundaries', async () => {
    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    const doc = makeCompanyDoc({ assignedTo: null });
    const otherTeamRep = makeUser(IDS.OTHER_REP, 'Sales Representative', {
      managerId: IDS.OTHER_MANAGER,
    });

    mockAuthUser(mgr);
    Company.findById.mockResolvedValueOnce(doc);
    User.findById.mockResolvedValueOnce(otherTeamRep);

    const crossTeamRes = await request(app)
      .patch(`/api/companies/${IDS.COMPANY}/assign`)
      .set('Authorization', `Bearer ${signFor(mgr)}`)
      .send({ assignedTo: IDS.OTHER_REP });
    expect(crossTeamRes.status).toBe(403);

    const ownRep = makeUser(IDS.REP, 'Sales Representative', { managerId: IDS.MANAGER });
    mockAuthUser(mgr);
    Company.findById
      .mockResolvedValueOnce(doc)
      .mockReturnValueOnce(mockCompanyTwoPopulateChain({ ...doc, assignedTo: ownRep }));
    User.findById.mockResolvedValueOnce(ownRep);

    const okRes = await request(app)
      .patch(`/api/companies/${IDS.COMPANY}/assign`)
      .set('Authorization', `Bearer ${signFor(mgr)}`)
      .send({ assignedTo: IDS.REP });
    expect(okRes.status).toBe(200);
    expect(doc.assignedTo).toBe(IDS.REP);
  });

  test('DELETE /api/companies/:id is Admin-only and returns 409 if already archived', async () => {
    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    mockAuthUser(mgr);
    const mgrRes = await request(app)
      .delete(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(mgr)}`);
    expect(mgrRes.status).toBe(403);

    const admin = makeUser(IDS.ADMIN, 'Admin');
    const activeDoc = makeCompanyDoc({ isArchived: false });
    mockAuthUser(admin);
    Company.findById.mockResolvedValueOnce(activeDoc);

    const archiveRes = await request(app)
      .delete(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(admin)}`);
    expect(archiveRes.status).toBe(200);
    expect(activeDoc.isArchived).toBe(true);
    expect(activeDoc.save).toHaveBeenCalled();

    const alreadyArchived = makeCompanyDoc({ isArchived: true });
    mockAuthUser(admin);
    Company.findById.mockResolvedValueOnce(alreadyArchived);
    const conflictRes = await request(app)
      .delete(`/api/companies/${IDS.COMPANY}`)
      .set('Authorization', `Bearer ${signFor(admin)}`);
    expect(conflictRes.status).toBe(409);
  });
});
