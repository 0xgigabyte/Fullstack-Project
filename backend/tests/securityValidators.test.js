const { registerSchema, changePasswordSchema } = require('../src/validators/authValidator');
const { createUserSchema } = require('../src/validators/userValidator');

describe('privileged account and password validation', () => {
  test('public registration cannot accept an elevated role', () => {
    const { error } = registerSchema.validate({ name: 'Test Person', email: 'test@example.com', password: 'StrongPass1!', role: 'Admin' });
    expect(error).toBeDefined();
  });

  test('registration, password changes, and admin-created users require a strong password', () => {
    expect(registerSchema.validate({ name: 'Test Person', email: 'test@example.com', password: 'weakpass' }).error).toBeDefined();
    expect(changePasswordSchema.validate({ currentPassword: 'old', newPassword: 'weakpass' }).error).toBeDefined();
    expect(createUserSchema.validate({ name: 'Admin User', email: 'admin@example.com', password: 'weakpass', role: 'Admin' }).error).toBeDefined();
    expect(createUserSchema.validate({ name: 'Admin User', email: 'admin@example.com', password: 'StrongPass1!', role: 'Admin' }).error).toBeUndefined();
    expect(registerSchema.validate({ name: 'Test Person', email: 'test@example.com', password: 'StrongPass1 ' }).error).toBeDefined();
  });
});
