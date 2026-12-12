const request = require('supertest');
const bcrypt = require('bcryptjs');
const jwt = require('jsonwebtoken');

process.env.NODE_ENV = 'test';
process.env.JWT_SECRET = 'test_jwt_secret_key_for_marketpulse_12345';
process.env.JWT_EXPIRES_IN = '1h';

jest.mock('../src/models/User');

const User = require('../src/models/User');
const app = require('../src/app');

const makeUserDoc = (overrides = {}) => {
  const doc = {
    _id: '507f1f77bcf86cd799439011',
    name: 'Asha Mehta',
    email: 'asha@example.com',
    passwordHash: bcrypt.hashSync('Password123!', 10),
    role: 'Sales Representative',
    managerId: null,
    isActive: true,
    lastLoginAt: null,
    createdAt: new Date('2026-12-08T00:00:00.000Z'),
    updatedAt: new Date('2026-12-08T00:00:00.000Z'),
    save: jest.fn().mockResolvedValue(true),
    toObject() {
      const clone = { ...this };
      delete clone.save;
      delete clone.toObject;
      return clone;
    },
    ...overrides,
  };
  return doc;
};

const mockFindById = (user) => ({
  select: jest.fn().mockResolvedValue(user),
  populate: jest.fn().mockResolvedValue(user),
});

describe('Auth & Health API', () => {
  beforeEach(() => {
    jest.clearAllMocks();
  });

  test('GET /api/health returns 200 ok payload', async () => {
    const res = await request(app).get('/api/health');
    expect(res.status).toBe(200);
    expect(res.body.success).toBe(true);
    expect(res.body.data.status).toBe('ok');
  });

  test('POST /api/auth/register creates Sales Representative and omits passwordHash', async () => {
    User.findOne.mockResolvedValue(null);
    const created = makeUserDoc();
    User.create.mockResolvedValue(created);

    const res = await request(app).post('/api/auth/register').send({
      name: 'Asha Mehta',
      email: 'asha@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(201);
    expect(res.body.success).toBe(true);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.role).toBe('Sales Representative');
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        role: 'Sales Representative',
        isActive: true,
      })
    );
  });

  test('POST /api/auth/register rejects client-supplied role escalation', async () => {
    const res = await request(app).post('/api/auth/register').send({
      name: 'Mallory',
      email: 'mallory@example.com',
      password: 'Password123!',
      role: 'Admin',
    });

    expect(res.status).toBe(400);
    expect(res.body.success).toBe(false);
    expect(res.body.error.code).toBe('VALIDATION_ERROR');
  });

  test('POST /api/auth/register returns 409 on duplicate email', async () => {
    User.findOne.mockResolvedValue(makeUserDoc());

    const res = await request(app).post('/api/auth/register').send({
      name: 'Asha Mehta',
      email: 'asha@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(409);
    expect(res.body.error.code).toBe('CONFLICT');
  });

  test('POST /api/auth/login succeeds with valid credentials and hides passwordHash', async () => {
    const user = makeUserDoc();
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(user) });

    const res = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'Password123!',
    });

    expect(res.status).toBe(200);
    expect(res.body.data.token).toBeTruthy();
    expect(res.body.data.user.passwordHash).toBeUndefined();
    expect(user.save).toHaveBeenCalled();
  });

  test('POST /api/auth/login returns 401 for wrong password or inactive user', async () => {
    const activeUser = makeUserDoc();
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(activeUser) });

    const badPass = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'WrongPassword!',
    });
    expect(badPass.status).toBe(401);

    const inactiveUser = makeUserDoc({ isActive: false });
    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(inactiveUser) });

    const inactiveRes = await request(app).post('/api/auth/login').send({
      email: 'asha@example.com',
      password: 'Password123!',
    });
    expect(inactiveRes.status).toBe(401);
  });

  test('GET /api/auth/me requires valid JWT and returns current user', async () => {
    const noToken = await request(app).get('/api/auth/me');
    expect(noToken.status).toBe(401);

    const user = makeUserDoc();
    User.findById
      .mockReturnValueOnce(mockFindById(user))
      .mockReturnValueOnce(mockFindById(user));

    const token = jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);
    const res = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);

    expect(res.status).toBe(200);
    expect(res.body.data.email).toBe('asha@example.com');
    expect(res.body.data.passwordHash).toBeUndefined();
  });

  test('PUT /api/auth/profile rejects role field and updates name', async () => {
    const user = makeUserDoc();
    User.findById.mockReturnValue(mockFindById(user));
    const token = jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

    const badRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ role: 'Admin' });
    expect(badRes.status).toBe(400);

    User.findById
      .mockReturnValueOnce(mockFindById(user))
      .mockResolvedValueOnce(user)
      .mockReturnValueOnce(mockFindById(user));

    const okRes = await request(app)
      .put('/api/auth/profile')
      .set('Authorization', `Bearer ${token}`)
      .send({ name: 'Asha M.' });
    expect(okRes.status).toBe(200);
    expect(user.name).toBe('Asha M.');
  });

  test('PUT /api/auth/change-password validates current password and updates hash', async () => {
    const user = makeUserDoc();
    const token = jwt.sign({ sub: user._id, role: user.role }, process.env.JWT_SECRET);

    User.findById
      .mockReturnValueOnce(mockFindById(user))
      .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });

    const wrongRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'WrongPassword!', newPassword: 'NewPassword456!' });
    expect(wrongRes.status).toBe(401);

    User.findById
      .mockReturnValueOnce(mockFindById(user))
      .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(user) });

    const okRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'Password123!', newPassword: 'NewPassword456!' });
    expect(okRes.status).toBe(200);
    expect(bcrypt.compareSync('NewPassword456!', user.passwordHash)).toBe(true);
  });

  test('Unknown route returns 404 NOT_FOUND', async () => {
    const res = await request(app).get('/api/unknown-endpoint');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });

  test('mustChangePassword blocks workspace endpoints (403), permits password change, and invalidates temp password', async () => {
    const tempAdmin = makeUserDoc({
      role: 'Admin',
      email: 'admin@admin.com',
      passwordHash: bcrypt.hashSync('admin', 10),
      mustChangePassword: true,
    });
    const token = jwt.sign({ sub: tempAdmin._id, role: 'Admin' }, process.env.JWT_SECRET);

    User.findById.mockReturnValueOnce(mockFindById(tempAdmin));
    const blockedUsers = await request(app)
      .get('/api/users')
      .set('Authorization', `Bearer ${token}`);
    expect(blockedUsers.status).toBe(403);
    expect(blockedUsers.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    User.findById.mockReturnValueOnce(mockFindById(tempAdmin));
    const blockedCompanies = await request(app)
      .get('/api/companies')
      .set('Authorization', `Bearer ${token}`);
    expect(blockedCompanies.status).toBe(403);
    expect(blockedCompanies.body.error.code).toBe('PASSWORD_CHANGE_REQUIRED');

    User.findById
      .mockReturnValueOnce(mockFindById(tempAdmin))
      .mockReturnValueOnce(mockFindById(tempAdmin));
    const meRes = await request(app)
      .get('/api/auth/me')
      .set('Authorization', `Bearer ${token}`);
    expect(meRes.status).toBe(200);
    expect(meRes.body.data.mustChangePassword).toBe(true);

    User.findById
      .mockReturnValueOnce(mockFindById(tempAdmin))
      .mockReturnValueOnce({ select: jest.fn().mockResolvedValue(tempAdmin) });
    const changeRes = await request(app)
      .put('/api/auth/change-password')
      .set('Authorization', `Bearer ${token}`)
      .send({ currentPassword: 'admin', newPassword: 'NewStrongPassword123!' });
    expect(changeRes.status).toBe(200);
    expect(tempAdmin.mustChangePassword).toBe(false);

    User.findOne.mockReturnValue({ select: jest.fn().mockResolvedValue(tempAdmin) });
    const oldCredLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@admin.com',
      password: 'admin',
    });
    expect(oldCredLogin.status).toBe(401);

    const newCredLogin = await request(app).post('/api/auth/login').send({
      email: 'admin@admin.com',
      password: 'NewStrongPassword123!',
    });
    expect(newCredLogin.status).toBe(200);
  });
});
