import axios, { AxiosError } from 'axios';
import { useAuthStore } from '../store/auth.store';

export const apiClient = axios.create({
  baseURL: '/api/v1',
  headers: { 'Content-Type': 'application/json' },
});

// Attach access token to every request
apiClient.interceptors.request.use((config) => {
  const token = useAuthStore.getState().accessToken;
  if (token) {
    config.headers.Authorization = `Bearer ${token}`;
  }
  return config;
});

// Attempt a token refresh on 401; sign out on second failure
let isRefreshing = false;

apiClient.interceptors.response.use(
  (res) => res,
  async (error: AxiosError) => {
    const original = error.config as any;
    if (error.response?.status === 401 && !original._retry) {
      original._retry = true;
      if (!isRefreshing) {
        isRefreshing = true;
        try {
          const { refreshToken, setTokens } = useAuthStore.getState();
          if (refreshToken) {
            const { data } = await axios.post('/api/v1/auth/refresh', { refreshToken });
            setTokens(data.accessToken, data.refreshToken);
            original.headers.Authorization = `Bearer ${data.accessToken}`;
            isRefreshing = false;
            return apiClient(original);
          }
        } catch {
          useAuthStore.getState().signOut();
          isRefreshing = false;
        }
      }
    }
    return Promise.reject(error);
  },
);
