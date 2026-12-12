const bcrypt = require('bcryptjs');

jest.mock('../src/models/User');
jest.mock('../src/config/db', () => ({
  connectDB: jest.fn().mockResolvedValue(true),
  getDatabaseStatus: jest.fn().mockReturnValue('connected'),
}));

const User = require('../src/models/User');
const { runBootstrap } = require('../src/scripts/bootstrapAdmin');

describe('Admin Bootstrap Logic', () => {
  const originalEnv = process.env;

  beforeEach(() => {
    jest.clearAllMocks();
    process.env = {
      ...originalEnv,
      MONGODB_URI: 'mongodb+srv://test:test@cluster.example.com/marketpulse',
      BOOTSTRAP_ADMIN_NAME: 'System Admin',
      BOOTSTRAP_ADMIN_EMAIL: 'admin@marketpulse.local',
      BOOTSTRAP_ADMIN_PASSWORD: 'StrongPassword123!',
    };
  });

  afterAll(() => {
    process.env = originalEnv;
  });

  test('refuses to create a second Admin when one already exists', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    User.exists.mockResolvedValueOnce({ _id: 'existing-admin' });

    const result = await runBootstrap();

    expect(result).toEqual({ created: false, reason: 'ADMIN_EXISTS' });
    expect(User.create).not.toHaveBeenCalled();
    expect(logSpy).toHaveBeenCalledWith(expect.stringContaining('Admin user already exists'));

    logSpy.mockRestore();
  });

  test('hashes temporary password and creates first Admin with mustChangePassword=true', async () => {
    const logSpy = jest.spyOn(console, 'log').mockImplementation(() => {});
    process.env.BOOTSTRAP_ADMIN_NAME = 'admin';
    process.env.BOOTSTRAP_ADMIN_EMAIL = 'admin@admin.com';
    process.env.BOOTSTRAP_ADMIN_PASSWORD = 'admin';
    User.exists.mockResolvedValueOnce(null).mockResolvedValueOnce(null);
    User.create.mockResolvedValueOnce({ email: 'admin@admin.com' });

    const result = await runBootstrap();

    expect(result).toEqual({ created: true, email: 'admin@admin.com' });
    expect(User.create).toHaveBeenCalledWith(
      expect.objectContaining({
        name: 'admin',
        email: 'admin@admin.com',
        role: 'Admin',
        isActive: true,
        mustChangePassword: true,
      })
    );
    const createdArg = User.create.mock.calls[0][0];
    expect(bcrypt.compareSync('admin', createdArg.passwordHash)).toBe(true);

    logSpy.mockRestore();
  });
});
