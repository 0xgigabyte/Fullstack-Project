import { useState } from 'react';
import { Link, useLocation, useNavigate } from 'react-router-dom';
import { Eye, EyeOff } from 'lucide-react';
import { AuthLayout } from '../layouts/AuthLayout';
import { useAuth } from '../hooks/useAuth';
import { extractApiError } from '../utils/errorUtils';
import { Alert } from '../components/ui/Alert';
import { Button } from '../components/ui/Button';
import { Input } from '../components/ui/Input';

export function LoginPage() {
  const { login } = useAuth();
  const navigate = useNavigate();
  const location = useLocation();
  const redirectTo = location.state?.from?.pathname || '/dashboard';

  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [fieldErrors, setFieldErrors] = useState({});
  const [apiError, setApiError] = useState(null);
  const [submitting, setSubmitting] = useState(false);

  const validate = () => {
    const errors = {};
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!password) {
      errors.password = 'Password is required.';
    }
    setFieldErrors(errors);
    return Object.keys(errors).length === 0;
  };

  const handleSubmit = async (event) => {
    event.preventDefault();
    if (!validate()) return;

    setSubmitting(true);
    setApiError(null);
    try {
      await login({ email: email.trim().toLowerCase(), password });
      navigate(redirectTo, { replace: true });
    } catch (error) {
      setApiError(extractApiError(error, 'Unable to sign in.'));
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <AuthLayout
      title="Sign in to MarketPulse"
      subtitle="Enter your workspace credentials to continue."
    >
      <form onSubmit={handleSubmit} className="space-y-4" noValidate>
        {apiError && (
          <Alert variant="error" message={apiError.message} details={apiError.details} />
        )}

        <Input
          label="Work Email"
          name="email"
          type="email"
          autoComplete="email"
          required
          value={email}
          onChange={(e) => setEmail(e.target.value)}
          placeholder="you@company.com"
          error={fieldErrors.email}
        />

        <div className="space-y-1">
          <div className="flex items-center justify-between">
            <label htmlFor="login-password" className="block text-xs font-medium text-slate-700">
              Password<span className="ml-0.5 text-rose-600">*</span>
            </label>
          </div>
          <div className="relative">
            <input
              id="login-password"
              name="password"
              type={showPassword ? 'text' : 'password'}
              autoComplete="current-password"
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Enter your password"
              aria-invalid={Boolean(fieldErrors.password)}
              className={`block h-9 w-full rounded-md border bg-white px-3 pr-9 text-sm text-stone-900 placeholder:text-stone-400 focus:outline-none focus:ring-2 ${
                fieldErrors.password
                  ? 'border-rose-400 focus:border-rose-600 focus:ring-rose-100'
                  : 'border-hairline focus:border-accent focus:ring-accent/15'
              }`}
            />
            <button
              type="button"
              onClick={() => setShowPassword((prev) => !prev)}
              aria-label={showPassword ? 'Hide password' : 'Show password'}
              className="absolute inset-y-0 right-0 flex items-center px-2.5 text-slate-400 hover:text-slate-600"
            >
              {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
            </button>
          </div>
          {fieldErrors.password && <p className="text-xs text-rose-600">{fieldErrors.password}</p>}
        </div>

        <Button type="submit" loading={submitting} className="w-full" size="lg">
          Sign in
        </Button>

        <p className="pt-2 text-center text-xs text-stone-600">
          Need a workspace account?{' '}
          <Link to="/register" className="font-medium text-accent hover:text-accent-hover">
            Create an account
          </Link>
        </p>
      </form>
    </AuthLayout>
  );
}
