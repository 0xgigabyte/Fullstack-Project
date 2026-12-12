import { useCallback, useEffect, useState } from 'react';
import { ROLES } from '../constants/roles';
import { useAuth } from '../hooks/useAuth';
import { fetchDashboardAnalytics } from '../services/analyticsService';
import { extractApiError } from '../utils/errorUtils';
import { Alert } from '../components/ui/Alert';
import { Spinner } from '../components/ui/Spinner';
import { AdminDashboard } from '../components/dashboard/AdminDashboard';
import { MarketingDashboard } from '../components/dashboard/MarketingDashboard';
import { SalesManagerDashboard } from '../components/dashboard/SalesManagerDashboard';
import { SalesRepDashboard } from '../components/dashboard/SalesRepDashboard';

export function DashboardPage() {
  const { user } = useAuth();
  const [data, setData] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadDashboard = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const result = await fetchDashboardAnalytics();
      setData(result);
    } catch (err) {
      setError(extractApiError(err, 'Unable to load dashboard analytics.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadDashboard();
  }, [loadDashboard]);

  if (loading) {
    return <Spinner label="Loading workspace telemetry..." />;
  }

  if (error) {
    return <Alert variant="error" message={error.message} details={error.details} />;
  }

  switch (user?.role) {
    case ROLES.ADMIN:
      return <AdminDashboard data={data} />;
    case ROLES.SALES_MANAGER:
      return <SalesManagerDashboard data={data} />;
    case ROLES.MARKETING_MANAGER:
      return <MarketingDashboard data={data} />;
    case ROLES.SALES_REPRESENTATIVE:
    default:
      return <SalesRepDashboard data={data} />;
  }
}
