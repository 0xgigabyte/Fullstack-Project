import apiClient from './apiClient';

export const fetchDashboardAnalytics = async () => {
  const { data } = await apiClient.get('/analytics/dashboard');
  return data.data;
};
