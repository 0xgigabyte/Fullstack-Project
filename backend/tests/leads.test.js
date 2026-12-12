const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_marketpulse_12345';

jest.mock('../src/models/User');
jest.mock('../src/models/Company');
jest.mock('../src/models/Contact');
jest.mock('../src/models/Lead');

const User = require('../src/models/User');
const Company = require('../src/models/Company');
const Contact = require('../src/models/Contact');
const Lead = require('../src/models/Lead');
const app = require('../src/app');

const IDS = {
  ADMIN: '507f1f77bcf86cd799439001',
  MANAGER: '507f1f77bcf86cd799439002',
  OTHER_MANAGER: '507f1f77bcf86cd799439099',
  REP: '507f1f77bcf86cd799439003',
  OTHER_REP: '507f1f77bcf86cd799439004',
  MARKETING: '507f1f77bcf86cd799439005',
  COMPANY: '507f1f77bcf86cd799439051',
  OTHER_COMPANY: '507f1f77bcf86cd799439052',
  CONTACT: '507f1f77bcf86cd799439061',
  LEAD: '507f1f77bcf86cd799439071',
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

const makeLeadDoc = (overrides = {}) => ({
  _id: IDS.LEAD,
  companyId: IDS.COMPANY,
  contactId: IDS.CONTACT,
  assignedTo: IDS.REP,
  title: 'ERP Annual Suite',
  status: 'New',
  estimatedValue: 50000,
  source: 'Manual',
  notes: [],
  convertedAt: null,
  lostReason: null,
  isArchived: false,
  save: jest.fn().mockResolvedValue(true),
  ...overrides,
});

const signFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

const mockAuthUser = (user) => {
  User.findById.mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });
};

const mockLeadPopulate = (resolvedDoc) => ({
  populate: jest.fn().mockReturnValue({
    populate: jest.fn().mockReturnValue({
      populate: jest.fn().mockReturnValue({
        populate: jest.fn().mockReturnValue({
          populate: jest.fn().mockResolvedValue(resolvedDoc),
        }),
      }),
    }),
  }),
});

const mockLeadListChain = (docs) => ({
  populate: jest.fn().mockReturnThis(),
  sort: jest.fn().mockReturnThis(),
  skip: jest.fn().mockReturnThis(),
  limit: jest.fn().mockResolvedValue(docs),
});

describe('Leads API, Pipeline, & RBAC', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/leads forbids Marketing Manager (403) and scopes Sales Manager to team + unassigned', async () => {
    const mkt = makeUser(IDS.MARKETING, 'Marketing Manager');
    mockAuthUser(mkt);
    const mktRes = await request(app)
      .get('/api/leads')
      .set('Authorization', `Bearer ${signFor(mkt)}`);
    expect(mktRes.status).toBe(403);

    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    mockAuthUser(mgr);
    User.find.mockReturnValueOnce({ distinct: jest.fn().mockResolvedValue([IDS.REP]) });
    Lead.find.mockReturnValueOnce(mockLeadListChain([makeLeadDoc()]));
    Lead.countDocuments.mockResolvedValueOnce(1);

    const mgrRes = await request(app)
      .get('/api/leads?status=New&page=1&limit=10')
      .set('Authorization', `Bearer ${signFor(mgr)}`);
    expect(mgrRes.status).toBe(200);
    expect(Lead.find).toHaveBeenCalledWith(
      expect.objectContaining({
        isArchived: false,
        status: 'New',
        $or: [
          { assignedTo: { $in: [IDS.REP, IDS.MANAGER] } },
          { assignedTo: null },
        ],
      })
    );
  });

  test('POST /api/leads rejects contact-company mismatch (400) and forces Sales Rep self-assignment', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);
    Company.findById.mockResolvedValueOnce({ _id: IDS.COMPANY, name: 'Aura', isArchived: false });
    Contact.findById.mockResolvedValueOnce({
      _id: IDS.CONTACT,
      companyId: IDS.OTHER_COMPANY,
      isArchived: false,
    });

    const mismatchRes = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({ companyId: IDS.COMPANY, contactId: IDS.CONTACT });
    expect(mismatchRes.status).toBe(400);

    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);
    Company.findById.mockResolvedValueOnce({
      _id: IDS.COMPANY,
      name: 'Aura',
      assignedTo: IDS.REP,
      isArchived: false,
    });
    Contact.findById.mockResolvedValueOnce({
      _id: IDS.CONTACT,
      companyId: IDS.COMPANY,
      isArchived: false,
    });

    const repAssignOther = await request(app)
      .post('/api/leads')
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({
        companyId: IDS.COMPANY,
        contactId: IDS.CONTACT,
        assignedTo: IDS.OTHER_REP,
      });
    expect(repAssignOther.status).toBe(403);
  });

  test('PATCH /api/leads/:id/status sets convertedAt and promotes Prospect company to Customer on Converted', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    const doc = makeLeadDoc({ assignedTo: IDS.REP, status: 'Negotiation' });
    mockAuthUser(rep);
    Lead.findById
      .mockResolvedValueOnce(doc)
      .mockReturnValueOnce(mockLeadPopulate({ ...doc, status: 'Converted', convertedAt: new Date() }));
    Company.updateOne.mockResolvedValueOnce({ modifiedCount: 1 });

    const res = await request(app)
      .patch(`/api/leads/${IDS.LEAD}/status`)
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({ status: 'Converted' });

    expect(res.status).toBe(200);
    expect(doc.status).toBe('Converted');
    expect(doc.convertedAt).toBeInstanceOf(Date);
    expect(Company.updateOne).toHaveBeenCalledWith(
      { _id: IDS.COMPANY, status: 'Prospect', isArchived: false },
      { $set: { status: 'Customer' } }
    );
  });

  test('PATCH /api/leads/:id/assign blocks Sales Rep (403) and Sales Manager cross-team assignment (403)', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);
    const repAttempt = await request(app)
      .patch(`/api/leads/${IDS.LEAD}/assign`)
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({ assignedTo: IDS.OTHER_REP });
    expect(repAttempt.status).toBe(403);

    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    const doc = makeLeadDoc({ assignedTo: null });
    const foreignRep = makeUser(IDS.OTHER_REP, 'Sales Representative', {
      managerId: IDS.OTHER_MANAGER,
    });
    mockAuthUser(mgr);
    Lead.findById.mockResolvedValueOnce(doc);
    User.findById.mockResolvedValueOnce(foreignRep);

    const crossTeam = await request(app)
      .patch(`/api/leads/${IDS.LEAD}/assign`)
      .set('Authorization', `Bearer ${signFor(mgr)}`)
      .send({ assignedTo: IDS.OTHER_REP });
    expect(crossTeam.status).toBe(403);
  });

  test('POST /api/leads/:id/notes appends note and enforces 100-note limit (409)', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    const doc = makeLeadDoc({ assignedTo: IDS.REP, notes: [] });
    mockAuthUser(rep);
    Lead.findById
      .mockResolvedValueOnce(doc)
      .mockReturnValueOnce(mockLeadPopulate(doc));

    const okRes = await request(app)
      .post(`/api/leads/${IDS.LEAD}/notes`)
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({ body: 'Had discovery call with COO' });
    expect(okRes.status).toBe(201);
    expect(doc.notes).toHaveLength(1);
    expect(doc.notes[0].body).toBe('Had discovery call with COO');

    const fullDoc = makeLeadDoc({
      assignedTo: IDS.REP,
      notes: Array.from({ length: 100 }, () => ({ body: 'x', authorId: IDS.REP })),
    });
    mockAuthUser(rep);
    Lead.findById.mockResolvedValueOnce(fullDoc);
    const capRes = await request(app)
      .post(`/api/leads/${IDS.LEAD}/notes`)
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({ body: 'Overflow' });
    expect(capRes.status).toBe(409);
  });
});
