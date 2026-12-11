import { apiClient } from './client';
import type { AuthUser } from '../types';

export const authApi = {
  login: (universityId: string, password: string) =>
    apiClient.post<{ accessToken: string; refreshToken: string; user: AuthUser }>(
      '/auth/login', { universityId, password }
    ).then((r) => r.data),

  logout: () =>
    apiClient.post('/auth/logout').then((r) => r.data),

  setPassword: (password: string, confirmPassword: string) =>
    apiClient.post('/auth/set-password', { password, confirmPassword }).then((r) => r.data),

  getProfile: () =>
    apiClient.get<AuthUser>('/users/me').then((r) => r.data),
};
