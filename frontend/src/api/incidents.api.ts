import { apiClient } from './client';

export interface CreateIncidentPayload {
  title: string;
  description: string;
  severity: 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
  affectedLocations: string[];
  assignedToId?: string;
}

export const incidentsApi = {
  list: (params?: { status?: string; severity?: string }) =>
    apiClient.get('/incidents', { params }).then((r) => r.data),

  getById: (id: string) =>
    apiClient.get(`/incidents/${id}`).then((r) => r.data),

  create: (data: CreateIncidentPayload) =>
    apiClient.post('/incidents', data).then((r) => r.data),

  updateStatus: (id: string, status: string, resolutionSummary?: string) =>
    apiClient.patch(`/incidents/${id}/status`, { status, resolutionSummary }).then((r) => r.data),

  linkRequest: (incidentId: string, requestId: string) =>
    apiClient.post(`/incidents/${incidentId}/requests/${requestId}`).then((r) => r.data),

  addUpdate: (incidentId: string, content: string, publishToUsers: boolean) =>
    apiClient.post(`/incidents/${incidentId}/updates`, { content, publishToUsers }).then((r) => r.data),
};
