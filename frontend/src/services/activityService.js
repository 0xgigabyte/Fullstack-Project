import apiClient from './apiClient';

export const listActivities = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get('/activities', { params: cleanParams });
  return {
    activities: data.data,
    pagination: data.meta?.pagination || {
      page: 1,
      limit: 20,
      total: 0,
      totalPages: 1,
      hasNextPage: false,
      hasPrevPage: false,
    },
  };
};

export const getCompanyIntent = async (companyId) => {
  const { data } = await apiClient.get(`/companies/${companyId}/intent`);
  return data.data;
};

export const associateVisitor = async (payload) => {
  const { data } = await apiClient.post('/activities/associate', payload);
  return data.data;
};

export const reverseActivity = async (activityId, reason) => {
  const { data } = await apiClient.post(`/activities/${activityId}/reverse`, { reason });
  return data.data;
};
