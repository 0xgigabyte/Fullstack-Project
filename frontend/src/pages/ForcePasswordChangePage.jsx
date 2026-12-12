import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { KeyRound, LogOut } from 'lucide-react';
import { useAuth } from '../hooks/useAuth';
import { changePassword } from '../services/authService';
import { extractApiError } from '../utils/errorUtils';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';
import { isStrongPassword, STRONG_PASSWORD_HINT } from '../utils/passwordValidation';

export function ForcePasswordChangePage() {
  const { user, logout, refreshUser } = useAuth();
  const navigate = useNavigate();

  const [form, setForm] = useState({
    currentPassword: '',
    newPassword: '',
    confirmPassword: '',
  });
  const [errors, setErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (event) => {
    event.preventDefault();
    const nextErrors = {};
    if (!form.currentPassword) {
      nextErrors.currentPassword = 'Enter your temporary password.';
    }
    if (!isStrongPassword(form.newPassword)) {
      nextErrors.newPassword = STRONG_PASSWORD_HINT;
    } else if (form.newPassword === form.currentPassword) {
      nextErrors.newPassword = 'New password must differ from your temporary password.';
    }
    if (form.confirmPassword !== form.newPassword) {
      nextErrors.confirmPassword = 'Passwords do not match.';
    }
    setErrors(nextErrors);
    if (Object.keys(nextErrors).length > 0) return;

    setSubmitting(true);
    setApiError(null);
    try {
      await changePassword({
        currentPassword: form.currentPassword,
        newPassword: form.newPassword,
      });
      await refreshUser();
      navigate('/dashboard', { replace: true });
    } catch (error) {
      setApiError(extractApiError(error, 'Unable to update password.'));
    } finally {
      setSubmitting(false);
    }
  };

  const handleSignOut = async () => {
    await logout();
    navigate('/login', { replace: true });
  };

  return (
    <div className="flex min-h-screen items-center justify-center bg-canvas px-4 py-10">
      <div className="w-full max-w-md rounded-md border border-hairline bg-white p-6 sm:p-8">
        <div className="flex items-start justify-between gap-4 border-b border-hairline pb-4">
          <div className="flex items-center gap-2.5">
            <div className="flex h-8 w-8 items-center justify-center rounded-md bg-accent-soft text-accent">
              <KeyRound className="h-4 w-4" />
            </div>
            <div>
              <h1 className="font-display text-base font-semibold text-stone-900">
                Set a New Password
              </h1>
              <p className="text-xs text-stone-500">{user?.email}</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleSignOut}
            className="inline-flex items-center gap-1 rounded-md border border-hairline px-2.5 py-1 text-xs font-medium text-stone-600 hover:bg-stone-50 hover:text-stone-900"
          >
            <LogOut className="h-3.5 w-3.5" />
            Sign out
          </button>
        </div>

        <p className="mt-4 text-xs leading-5 text-stone-600">
          Your account was provisioned with a temporary bootstrap credential. Replace it with a
          a strong password before accessing MarketPulse.
        </p>

        <form onSubmit={handleSubmit} className="mt-5 space-y-4" noValidate>
          {apiError && (
            <Alert variant="error" message={apiError.message} details={apiError.details} />
          )}

          <Input
            label="Temporary Password"
            name="currentPassword"
            type="password"
            required
            value={form.currentPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, currentPassword: e.target.value }))}
            error={errors.currentPassword}
          />

          <Input
            label="New Password"
            name="newPassword"
            type="password"
            required
            value={form.newPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, newPassword: e.target.value }))}
            hint={STRONG_PASSWORD_HINT}
            error={errors.newPassword}
          />

          <Input
            label="Confirm New Password"
            name="confirmPassword"
            type="password"
            required
            value={form.confirmPassword}
            onChange={(e) => setForm((prev) => ({ ...prev, confirmPassword: e.target.value }))}
            error={errors.confirmPassword}
          />

          <Button type="submit" loading={submitting} className="w-full" size="lg">
            Update Password and Continue
          </Button>
        </form>
      </div>
    </div>
  );
}
