import { apiClient } from './client';
import type { Asset } from '../types';

export const assetsApi = {
  list: (params?: { status?: string; locationId?: string }) =>
    apiClient.get<Asset[]>('/assets', { params }).then((r) => r.data),

  getById: (id: string) =>
    apiClient.get<Asset>(`/assets/${id}`).then((r) => r.data),

  getByTag: (assetTag: string) =>
    apiClient.get<Asset>(`/assets/tag/${assetTag}`).then((r) => r.data),

  create: (data: Partial<Asset> & { name: string }) =>
    apiClient.post<Asset>('/assets', data).then((r) => r.data),

  update: (id: string, data: Partial<Asset>) =>
    apiClient.patch<Asset>(`/assets/${id}`, data).then((r) => r.data),

  getHistory: (id: string) =>
    apiClient.get(`/assets/${id}/history`).then((r) => r.data),

  getRiskScore: (id: string) =>
    apiClient.get<{ assetId: string; riskScore: number }>(`/assets/${id}/risk-score`).then((r) => r.data),

  addDependency: (dependentId: string, requiredAssetId: string, relationshipType: string, notes?: string) =>
    apiClient.post(`/assets/${dependentId}/dependencies`, { requiredAssetId, relationshipType, notes }).then((r) => r.data),
};
