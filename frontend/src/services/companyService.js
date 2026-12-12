import apiClient from './apiClient';

export const listCompanies = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get('/companies', { params: cleanParams });
  return {
    companies: data.data,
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

export const createCompany = async (payload) => {
  const { data } = await apiClient.post('/companies', payload);
  return data.data;
};

export const getCompanyById = async (id, params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get(`/companies/${id}`, { params: cleanParams });
  return data.data;
};

export const updateCompany = async (id, payload) => {
  const { data } = await apiClient.put(`/companies/${id}`, payload);
  return data.data;
};

export const assignCompany = async (id, assignedTo) => {
  const { data } = await apiClient.patch(`/companies/${id}/assign`, { assignedTo });
  return data.data;
};

export const archiveCompany = async (id) => {
  const { data } = await apiClient.delete(`/companies/${id}`);
  return data.data;
};
