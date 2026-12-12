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
  REP: '507f1f77bcf86cd799439003',
  MARKETING: '507f1f77bcf86cd799439005',
  COMPANY: '507f1f77bcf86cd799439051',
  OTHER_COMPANY: '507f1f77bcf86cd799439052',
  CONTACT: '507f1f77bcf86cd799439061',
};

const makeUser = (id, role) => ({
  _id: id,
  name: `${role} User`,
  email: `${role.toLowerCase().replace(/\s+/g, '')}@example.com`,
  role,
  isActive: true,
});

const makeContactDoc = (overrides = {}) => ({
  _id: IDS.CONTACT,
  companyId: { _id: IDS.COMPANY, name: 'Aura Jewels', assignedTo: IDS.REP, isArchived: false },
  firstName: 'Asha',
  lastName: 'Mehta',
  email: 'asha@aurajewels.com',
  phone: '+91 98200 12345',
  designation: 'COO',
  isArchived: false,
  save: jest.fn().mockResolvedValue(true),
  ...overrides,
});

const signFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

const mockAuthUser = (user) => {
  User.findById.mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });
};

const mockTwoPopulate = (doc) => ({
  populate: jest.fn().mockReturnValue({
    populate: jest.fn().mockResolvedValue(doc),
  }),
});

describe('Contacts API & RBAC', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/contacts scopes Sales Representative to assigned companies', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);

    Company.find.mockReturnValueOnce({
      select: jest.fn().mockResolvedValue([{ _id: IDS.COMPANY }]),
    });

    const listChain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([makeContactDoc()]),
    };
    Contact.find.mockReturnValueOnce(listChain);
    Contact.countDocuments.mockResolvedValueOnce(1);

    const okRes = await request(app)
      .get('/api/contacts?search=Asha&page=1&limit=10')
      .set('Authorization', `Bearer ${signFor(rep)}`);
    expect(okRes.status).toBe(200);
    expect(okRes.body.data).toHaveLength(1);

    mockAuthUser(rep);
    Company.find.mockReturnValueOnce({
      select: jest.fn().mockResolvedValue([{ _id: IDS.COMPANY }]),
    });
    const crossCompanyRes = await request(app)
      .get(`/api/contacts?companyId=${IDS.OTHER_COMPANY}`)
      .set('Authorization', `Bearer ${signFor(rep)}`);
    expect(crossCompanyRes.status).toBe(403);
  });

  test('POST /api/contacts validates company ownership, duplicates (409), and forbids Marketing Manager (403)', async () => {
    const mkt = makeUser(IDS.MARKETING, 'Marketing Manager');
    mockAuthUser(mkt);
    const mktRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${signFor(mkt)}`)
      .send({
        companyId: IDS.COMPANY,
        firstName: 'Asha',
        lastName: 'Mehta',
        email: 'asha@aurajewels.com',
      });
    expect(mktRes.status).toBe(403);

    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);
    Company.findById.mockResolvedValueOnce({ _id: IDS.COMPANY, isArchived: false });
    Contact.findOne.mockResolvedValueOnce(makeContactDoc());

    const dupRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({
        companyId: IDS.COMPANY,
        firstName: 'Asha',
        lastName: 'Mehta',
        email: 'asha@aurajewels.com',
      });
    expect(dupRes.status).toBe(409);

    const createdDoc = makeContactDoc();
    mockAuthUser(admin);
    Company.findById.mockResolvedValueOnce({ _id: IDS.COMPANY, isArchived: false });
    Contact.findOne.mockResolvedValueOnce(null);
    Contact.create.mockResolvedValueOnce(createdDoc);
    Contact.findById.mockReturnValueOnce(mockTwoPopulate(createdDoc));

    const okRes = await request(app)
      .post('/api/contacts')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({
        companyId: IDS.COMPANY,
        firstName: 'Asha',
        lastName: 'Mehta',
        email: 'asha@aurajewels.com',
        designation: 'COO',
      });
    expect(okRes.status).toBe(201);
    expect(okRes.body.data.email).toBe('asha@aurajewels.com');
  });

  test('PUT /api/contacts/:id enforces Sales Rep company ownership and validates ObjectId', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);
    const badIdRes = await request(app)
      .put('/api/contacts/bad-id')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({ firstName: 'Updated' });
    expect(badIdRes.status).toBe(400);

    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);
    Contact.findById.mockResolvedValueOnce(makeContactDoc({ companyId: IDS.OTHER_COMPANY }));
    Company.findById.mockResolvedValueOnce({
      _id: IDS.OTHER_COMPANY,
      assignedTo: '507f1f77bcf86cd799439099',
      isArchived: false,
    });

    const forbiddenRes = await request(app)
      .put(`/api/contacts/${IDS.CONTACT}`)
      .set('Authorization', `Bearer ${signFor(rep)}`)
      .send({ firstName: 'Updated' });
    expect(forbiddenRes.status).toBe(403);
  });

  test('DELETE /api/contacts/:id blocks archiving when active leads exist (409) and archives cleanly otherwise', async () => {
    const mgr = makeUser(IDS.MANAGER, 'Sales Manager');
    mockAuthUser(mgr);
    Contact.findById.mockResolvedValueOnce(makeContactDoc());
    Lead.exists.mockResolvedValueOnce({ _id: 'lead1' });

    const blockedRes = await request(app)
      .delete(`/api/contacts/${IDS.CONTACT}`)
      .set('Authorization', `Bearer ${signFor(mgr)}`);
    expect(blockedRes.status).toBe(409);

    const doc = makeContactDoc();
    mockAuthUser(mgr);
    Contact.findById.mockResolvedValueOnce(doc);
    Lead.exists.mockResolvedValueOnce(null);

    const okRes = await request(app)
      .delete(`/api/contacts/${IDS.CONTACT}`)
      .set('Authorization', `Bearer ${signFor(mgr)}`);
    expect(okRes.status).toBe(200);
    expect(doc.isArchived).toBe(true);
    expect(doc.save).toHaveBeenCalled();
  });
});
