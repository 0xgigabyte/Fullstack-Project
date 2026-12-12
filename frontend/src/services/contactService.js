import apiClient from './apiClient';

export const listContacts = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get('/contacts', { params: cleanParams });
  return {
    contacts: data.data,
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

export const createContact = async (payload) => {
  const { data } = await apiClient.post('/contacts', payload);
  return data.data;
};

export const getContactById = async (id) => {
  const { data } = await apiClient.get(`/contacts/${id}`);
  return data.data;
};

export const updateContact = async (id, payload) => {
  const { data } = await apiClient.put(`/contacts/${id}`, payload);
  return data.data;
};

export const archiveContact = async (id) => {
  const { data } = await apiClient.delete(`/contacts/${id}`);
  return data.data;
};
