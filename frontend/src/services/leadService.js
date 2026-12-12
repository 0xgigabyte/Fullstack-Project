import apiClient from './apiClient';

export const listLeads = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get('/leads', { params: cleanParams });
  return {
    leads: data.data,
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

export const createLead = async (payload) => {
  const { data } = await apiClient.post('/leads', payload);
  return data.data;
};

export const getLeadById = async (id) => {
  const { data } = await apiClient.get(`/leads/${id}`);
  return data.data;
};

export const updateLead = async (id, payload) => {
  const { data } = await apiClient.put(`/leads/${id}`, payload);
  return data.data;
};

export const updateLeadStatus = async (id, payload) => {
  const { data } = await apiClient.patch(`/leads/${id}/status`, payload);
  return data.data;
};

export const assignLead = async (id, assignedTo) => {
  const { data } = await apiClient.patch(`/leads/${id}/assign`, { assignedTo });
  return data.data;
};

export const addLeadNote = async (id, body) => {
  const { data } = await apiClient.post(`/leads/${id}/notes`, { body });
  return data.data;
};

export const archiveLead = async (id) => {
  const { data } = await apiClient.delete(`/leads/${id}`);
  return data.data;
};
