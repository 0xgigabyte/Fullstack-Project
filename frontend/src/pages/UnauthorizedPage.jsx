import { Link } from 'react-router-dom';
import { ShieldAlert } from 'lucide-react';
import { Button } from '../components/ui/Button';

export function UnauthorizedPage() {
  return (
    <div className="mx-auto max-w-md rounded-md border border-hairline bg-white p-8 text-center">
      <div className="mx-auto flex h-11 w-11 items-center justify-center rounded-full bg-rose-50 text-rose-700">
        <ShieldAlert className="h-5 w-5" />
      </div>
      <h2 className="mt-4 font-display text-base font-semibold text-stone-900">Access Denied</h2>
      <p className="mt-1.5 text-sm text-stone-600">
        Your current role does not have permission to view this section.
      </p>
      <div className="mt-6">
        <Link to="/dashboard">
          <Button variant="secondary">Return to Overview</Button>
        </Link>
      </div>
    </div>
  );
}
