import { apiClient } from './client';
import type { SupportRequest, PaginatedResponse } from '../types';

export interface CreateRequestPayload {
  title: string;
  description: string;
  categoryId: string;
  locationId: string;
  priority?: string;
  assetId?: string;
}

export const requestsApi = {
  create: (data: CreateRequestPayload) =>
    apiClient.post<{ id: string; requestNumber: string }>('/requests', data).then((r) => r.data),

  list: (params?: Record<string, string | number | undefined>) =>
    apiClient.get<PaginatedResponse<SupportRequest>>('/requests', { params }).then((r) => r.data),

  getById: (id: string) =>
    apiClient.get<SupportRequest>(`/requests/${id}`).then((r) => r.data),

  update: (id: string, data: Partial<{ status: string; priority: string; note: string; assignedToId: string; resolutionNotes: string }>) =>
    apiClient.patch<SupportRequest>(`/requests/${id}`, data).then((r) => r.data),

  submitFeedback: (id: string, rating: number, comment?: string) =>
    apiClient.post(`/requests/${id}/feedback`, { rating, comment }).then((r) => r.data),

  getDuplicates: (id: string) =>
    apiClient.get(`/requests/${id}/duplicates`).then((r) => r.data),

  confirmDuplicate: (originalId: string, duplicateId: string) =>
    apiClient.post(`/requests/${originalId}/duplicates/${duplicateId}/confirm`).then((r) => r.data),

  rejectDuplicate: (originalId: string, duplicateId: string) =>
    apiClient.post(`/requests/${originalId}/duplicates/${duplicateId}/reject`).then((r) => r.data),
};
