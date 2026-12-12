import apiClient from './apiClient';

export const listUsers = async (params = {}) => {
  const cleanParams = Object.fromEntries(
    Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null)
  );
  const { data } = await apiClient.get('/users', { params: cleanParams });
  return {
    users: data.data,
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

export const createUser = async (payload) => {
  const { data } = await apiClient.post('/users', payload);
  return data.data;
};

export const getUserById = async (id) => {
  const { data } = await apiClient.get(`/users/${id}`);
  return data.data;
};

export const updateUser = async (id, payload) => {
  const { data } = await apiClient.put(`/users/${id}`, payload);
  return data.data;
};

export const deactivateUser = async (id) => {
  const { data } = await apiClient.delete(`/users/${id}`);
  return data.data;
};
