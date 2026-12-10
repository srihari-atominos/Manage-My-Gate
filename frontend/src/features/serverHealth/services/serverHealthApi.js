import apiClient from '../../../services/apiClient.js';

export const fetchCurrentServerHealth = async () => {
  return await apiClient.get('/server-health/current');
};
