import { useEffect, useState } from 'react';
import { ROLE_BADGE_STYLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { changePassword, updateProfile } from '../services/authService';
import { extractApiError } from '../utils/errorUtils';
import { formatDate } from '../utils/formatters';
import { Alert } from '../components/ui/Alert';
import { Badge } from '../components/ui/Badge';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { isStrongPassword, STRONG_PASSWORD_HINT } from '../utils/passwordValidation';

export function ProfilePage() {
  const { user, setUser } = useAuth();

  const [profileForm, setProfileForm] = useState({ name: '', email: '' });
  const [profileErrors, setProfileErrors] = useState({});
  const [profileAlert, setProfileAlert] = useState(null);
  const [savingProfile, setSavingProfile] = useState(false);

  const [passwordForm, setPasswordForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [passwordErrors, setPasswordErrors] = useState({});
  const [passwordAlert, setPasswordAlert] = useState(null);
  const [savingPassword, setSavingPassword] = useState(false);

  useEffect(() => {
    if (user) {
      setProfileForm({ name: user.name || '', email: user.email || '' });
    }
  }, [user]);

  const handleProfileSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    if (profileForm.name.trim().length < 2) {
      errors.name = 'Name must be at least 2 characters.';
    }
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(profileForm.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    setProfileErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingProfile(true);
    setProfileAlert(null);
    try {
      const updated = await updateProfile({
        name: profileForm.name.trim(),
        email: profileForm.email.trim().toLowerCase(),
      });
      setUser(updated);
      setProfileAlert({ variant: 'success', message: 'Profile updated successfully.' });
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to update profile.');
      setProfileAlert({ variant: 'error', message: parsed.message, details: parsed.details });
    } finally {
      setSavingProfile(false);
    }
  };

  const handlePasswordSubmit = async (event) => {
    event.preventDefault();
    const errors = {};
    if (!passwordForm.currentPassword) {
      errors.currentPassword = 'Current password is required.';
    }
    if (!isStrongPassword(passwordForm.newPassword)) {
      errors.newPassword = STRONG_PASSWORD_HINT;
    } else if (passwordForm.newPassword === passwordForm.currentPassword) {
      errors.newPassword = 'New password must differ from current password.';
    }
    if (passwordForm.confirmPassword !== passwordForm.newPassword) {
      errors.confirmPassword = 'Passwords do not match.';
    }
    setPasswordErrors(errors);
    if (Object.keys(errors).length > 0) return;

    setSavingPassword(true);
    setPasswordAlert(null);
    try {
      await changePassword({
        currentPassword: passwordForm.currentPassword,
        newPassword: passwordForm.newPassword,
      });
      setPasswordForm({ currentPassword: '', newPassword: '', confirmPassword: '' });
      setPasswordAlert({ variant: 'success', message: 'Password updated successfully.' });
    } catch (error) {
      const parsed = extractApiError(error, 'Failed to update password.');
      setPasswordAlert({ variant: 'error', message: parsed.message, details: parsed.details });
    } finally {
      setSavingPassword(false);
    }
  };

  return (
    <div className="grid gap-6 lg:grid-cols-12">
      <section className="rounded-md border border-hairline bg-white p-6 lg:col-span-7">
        <div className="border-b border-hairline pb-4">
          <h2 className="font-display text-base font-semibold text-stone-900">Account Information</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Update your name and email address. Role and reporting lines are managed by an Admin.
          </p>
        </div>

        <form onSubmit={handleProfileSubmit} className="mt-5 space-y-4" noValidate>
          {profileAlert && (
            <Alert
              variant={profileAlert.variant}
              message={profileAlert.message}
              details={profileAlert.details}
              onDismiss={() => setProfileAlert(null)}
            />
          )}

          <Input
            label="Full Name"
            name="name"
            required
            value={profileForm.name}
            onChange={(e) => setProfileForm((prev) => ({ ...prev, name: e.target.value }))}
            error={profileErrors.name}
          />

          <Input
            label="Work Email"
            name="email"
            type="email"
            required
            value={profileForm.email}
            onChange={(e) => setProfileForm((prev) => ({ ...prev, email: e.target.value }))}
            error={profileErrors.email}
          />

          <div className="grid gap-4 rounded-md border border-hairline bg-canvas p-3.5 text-xs sm:grid-cols-3">
            <div>
              <p className="text-stone-500">Assigned Role</p>
              <div className="mt-1">
                <Badge className={ROLE_BADGE_STYLES[user?.role] || undefined}>{user?.role}</Badge>
              </div>
            </div>
            <div>
              <p className="text-stone-500">Reporting Manager</p>
              <p className="mt-1 font-medium text-stone-900">
                {user?.managerId?.name || 'Not assigned'}
              </p>
            </div>
            <div>
              <p className="text-stone-500">Member Since</p>
              <p className="mt-1 font-medium text-stone-900">{formatDate(user?.createdAt)}</p>
            </div>
          </div>

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={savingProfile}>
              Save Profile
            </Button>
          </div>
        </form>
      </section>

      <section className="rounded-md border border-hairline bg-white p-6 lg:col-span-5">
        <div className="border-b border-hairline pb-4">
          <h2 className="font-display text-base font-semibold text-stone-900">Change Password</h2>
          <p className="mt-0.5 text-xs text-stone-500">
            Verify your existing password before setting a new credential.
          </p>
        </div>

        <form onSubmit={handlePasswordSubmit} className="mt-5 space-y-4" noValidate>
          {passwordAlert && (
            <Alert
              variant={passwordAlert.variant}
              message={passwordAlert.message}
              details={passwordAlert.details}
              onDismiss={() => setPasswordAlert(null)}
            />
          )}

          <Input
            label="Current Password"
            name="currentPassword"
            type="password"
            required
            value={passwordForm.currentPassword}
            onChange={(e) =>
              setPasswordForm((prev) => ({ ...prev, currentPassword: e.target.value }))
            }
            error={passwordErrors.currentPassword}
          />

          <Input
            label="New Password"
            name="newPassword"
            type="password"
            required
            value={passwordForm.newPassword}
            onChange={(e) => setPasswordForm((prev) => ({ ...prev, newPassword: e.target.value }))}
            hint={STRONG_PASSWORD_HINT}
            error={passwordErrors.newPassword}
          />

          <Input
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            required
            value={passwordForm.confirmPassword}
            onChange={(e) =>
              setPasswordForm((prev) => ({ ...prev, confirmPassword: e.target.value }))
            }
            error={passwordErrors.confirmPassword}
          />

          <div className="flex justify-end pt-2">
            <Button type="submit" loading={savingPassword}>
              Update Password
            </Button>
          </div>
        </form>
      </section>
    </div>
  );
}
