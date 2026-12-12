const request = require('supertest');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_marketpulse_12345';

jest.mock('../src/models/User');

const User = require('../src/models/User');
const app = require('../src/app');

const IDS = {
  ADMIN: '507f1f77bcf86cd799439001',
  MANAGER: '507f1f77bcf86cd799439002',
  REP: '507f1f77bcf86cd799439003',
  OTHER_REP: '507f1f77bcf86cd799439004',
  MARKETING: '507f1f77bcf86cd799439005',
};

const makeUser = (id, role, extra = {}) => ({
  _id: id,
  name: `${role} User`,
  email: `${role.toLowerCase().replace(/\s+/g, '')}@example.com`,
  role,
  managerId: null,
  isActive: true,
  save: jest.fn().mockResolvedValue(true),
  toObject() {
    const obj = { ...this };
    delete obj.save;
    delete obj.toObject;
    return obj;
  },
  ...extra,
});

const signFor = (user) =>
  jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

const mockAuthUser = (user) => {
  User.findById.mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });
};

describe('Users & RBAC Enforcement', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/users forbids Sales Representative and Marketing Manager (403)', async () => {
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(rep);
    const repRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${signFor(rep)}`);
    expect(repRes.status).toBe(403);
    expect(repRes.body.error.code).toBe('FORBIDDEN');

    const mkt = makeUser(IDS.MARKETING, 'Marketing Manager');
    mockAuthUser(mkt);
    const mktRes = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${signFor(mkt)}`);
    expect(mktRes.status).toBe(403);
  });

  test('GET /api/users scopes Sales Manager to their Sales Representatives', async () => {
    const manager = makeUser(IDS.MANAGER, 'Sales Manager');
    const rep = makeUser(IDS.REP, 'Sales Representative', { managerId: IDS.MANAGER });
    mockAuthUser(manager);

    const chain = {
      populate: jest.fn().mockReturnThis(),
      sort: jest.fn().mockReturnThis(),
      skip: jest.fn().mockReturnThis(),
      limit: jest.fn().mockResolvedValue([rep]),
    };
    User.find.mockReturnValue(chain);
    User.countDocuments.mockResolvedValue(1);

    const res = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${signFor(manager)}`);

    expect(res.status).toBe(200);
    expect(User.find).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'Sales Representative',
        managerId: IDS.MANAGER,
      })
    );
    expect(res.body.data).toHaveLength(1);
    expect(res.body.meta.pagination.total).toBe(1);
  });

  test('GET /api/users/:id returns 400 INVALID_ID for malformed ObjectId', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);

    const res = await request(app)
      .get('/api/users/not-an-object-id')
      .set('Authorization', `Bearer ${signFor(admin)}`);

    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_ID');
  });

  test('GET /api/users/:id forbids Sales Manager from viewing unmanaged rep', async () => {
    const manager = makeUser(IDS.MANAGER, 'Sales Manager');
    const otherRep = makeUser(IDS.OTHER_REP, 'Sales Representative', {
      managerId: { _id: '507f1f77bcf86cd799439099', name: 'Other Mgr' },
    });
    mockAuthUser(manager);
    User.findById.mockReturnValueOnce({ populate: jest.fn().mockResolvedValue(otherRep) });

    const res = await request(app)
      .get(`/api/users/${IDS.OTHER_REP}`)
      .set('Authorization', `Bearer ${signFor(manager)}`);

    expect(res.status).toBe(403);
  });

  test('POST /api/users allows Admin to create user with role and managerId, forbids Sales Manager', async () => {
    const manager = makeUser(IDS.MANAGER, 'Sales Manager');
    mockAuthUser(manager);
    const mgrAttempt = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${signFor(manager)}`)
      .send({
        name: 'New Rep',
        email: 'newrep@example.com',
        password: 'Password123!',
        role: 'Sales Representative',
      });
    expect(mgrAttempt.status).toBe(403);

    const admin = makeUser(IDS.ADMIN, 'Admin');
    const createdRep = makeUser(IDS.REP, 'Sales Representative', { managerId: IDS.MANAGER });
    mockAuthUser(admin);
    User.findOne.mockResolvedValue(null);
    User.findById
      .mockResolvedValueOnce(manager)
      .mockReturnValueOnce({ populate: jest.fn().mockResolvedValue(createdRep) });
    User.create.mockResolvedValue(createdRep);

    const adminRes = await request(app)
      .post('/api/users')
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({
        name: 'New Rep',
        email: 'newrep@example.com',
        password: 'Password123!',
        role: 'Sales Representative',
        managerId: IDS.MANAGER,
      });

    expect(adminRes.status).toBe(201);
    expect(adminRes.body.data.role).toBe('Sales Representative');
  });

  test('PUT /api/users/:id and DELETE /api/users/:id prevent Admin self-lockout (409)', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    mockAuthUser(admin);
    User.findById.mockResolvedValueOnce(admin);

    const selfDemote = await request(app)
      .put(`/api/users/${IDS.ADMIN}`)
      .set('Authorization', `Bearer ${signFor(admin)}`)
      .send({ role: 'Sales Manager' });
    expect(selfDemote.status).toBe(409);

    mockAuthUser(admin);
    const selfDelete = await request(app)
      .delete(`/api/users/${IDS.ADMIN}`)
      .set('Authorization', `Bearer ${signFor(admin)}`);
    expect(selfDelete.status).toBe(409);
  });

  test('DELETE /api/users/:id soft-deactivates target user for Admin', async () => {
    const admin = makeUser(IDS.ADMIN, 'Admin');
    const rep = makeUser(IDS.REP, 'Sales Representative');
    mockAuthUser(admin);
    User.findById.mockResolvedValueOnce(rep);

    const res = await request(app)
      .delete(`/api/users/${IDS.REP}`)
      .set('Authorization', `Bearer ${signFor(admin)}`);

    expect(res.status).toBe(200);
    expect(rep.isActive).toBe(false);
    expect(rep.save).toHaveBeenCalled();
  });
});
