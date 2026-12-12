import apiClient from './apiClient';

export const registerUser = async (payload) => {
  const { data } = await apiClient.post('/auth/register', payload);
  return data.data;
};

export const loginUser = async (payload) => {
  const { data } = await apiClient.post('/auth/login', payload);
  return data.data;
};

export const logoutUser = async () => {
  const { data } = await apiClient.post('/auth/logout');
  return data;
};

export const fetchCurrentUser = async () => {
  const { data } = await apiClient.get('/auth/me');
  return data.data;
};

export const updateProfile = async (payload) => {
  const { data } = await apiClient.put('/auth/profile', payload);
  return data.data;
};

export const changePassword = async (payload) => {
  const { data } = await apiClient.put('/auth/change-password', payload);
  return data;
};
