import apiClient from './apiClient';

const clean = (params) => Object.fromEntries(Object.entries(params).filter(([, value]) => value !== '' && value !== undefined && value !== null));
export const listCampaigns = async (params = {}) => {
  const { data } = await apiClient.get('/campaigns', { params: clean(params) });
  return { campaigns: data.data, pagination: data.meta?.pagination };
};
export const createCampaign = async (payload) => (await apiClient.post('/campaigns', payload)).data.data;
export const getCampaign = async (id) => (await apiClient.get(`/campaigns/${id}`)).data.data;
export const updateCampaign = async (id, payload) => (await apiClient.put(`/campaigns/${id}`, payload)).data.data;
export const setCampaignStatus = async (id, status) => (await apiClient.patch(`/campaigns/${id}/status`, { status })).data.data;
export const listCampaignAccounts = async (id, params = {}) => {
  const { data } = await apiClient.get(`/campaigns/${id}/accounts`, { params: clean(params) });
  return { accounts: data.data, pagination: data.meta?.pagination };
};
export const addCampaignAccounts = async (id, payload) => (await apiClient.post(`/campaigns/${id}/accounts`, payload)).data.data;
export const removeCampaignAccount = async (id, companyId) => apiClient.delete(`/campaigns/${id}/accounts/${companyId}`);
export const archiveCampaign = async (id) => apiClient.delete(`/campaigns/${id}`);
