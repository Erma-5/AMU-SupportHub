// ─── Shared Domain Types ──────────────────────────────────────────────────────

export type UserType = 'STUDENT' | 'STAFF';
export type AccountStatus = 'PENDING_VERIFICATION' | 'ACTIVE' | 'SUSPENDED' | 'DEACTIVATED';

export type RequestStatus =
  | 'SUBMITTED'
  | 'UNDER_REVIEW'
  | 'ASSIGNED'
  | 'IN_PROGRESS'
  | 'WAITING'
  | 'RESOLVED'
  | 'CLOSED'
  | 'REOPENED';

export type Priority = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentSeverity = 'LOW' | 'MEDIUM' | 'HIGH' | 'CRITICAL';
export type IncidentStatus = 'OPEN' | 'IN_PROGRESS' | 'RESOLVED' | 'CLOSED';
export type AssetStatus = 'ACTIVE' | 'UNDER_MAINTENANCE' | 'RETIRED' | 'DISPOSED';
export type MaintenanceTaskStatus = 'SCHEDULED' | 'IN_PROGRESS' | 'COMPLETED' | 'OVERDUE' | 'CANCELLED';

export interface AuthUser {
  id: string;
  fullName: string;
  universityId: string;
  userType: UserType;
  roles: string[];
}

export interface SupportRequest {
  id: string;
  requestNumber: string;
  title: string;
  description: string;
  status: RequestStatus;
  priority: Priority;
  categoryId: string;
  locationId: string;
  reporterId: string;
  assignedToId?: string;
  assetId?: string;
  createdAt: string;
  updatedAt: string;
  resolvedAt?: string;
  closedAt?: string;
  reporter?: { id: string; fullName: string; universityId: string };
  category?: { id: string; name: string };
  location?: { id: string; campus: string; building?: string; room?: string };
  assignedTo?: { id: string; fullName: string };
}

export interface Location {
  id: string;
  campus: string;
  building?: string;
  floor?: string;
  room?: string;
  description?: string;
}

export interface Category {
  id: string;
  name: string;
  responsibleUnit?: string;
  defaultPriority: Priority;
}

export interface Asset {
  id: string;
  assetTag: string;
  name: string;
  status: AssetStatus;
  locationId?: string;
  qrCodePath?: string;
  riskScore?: number;
  location?: Location;
}

export interface Incident {
  id: string;
  incidentNumber: string;
  title: string;
  severity: IncidentSeverity;
  status: IncidentStatus;
  affectedLocations: string[];
  createdAt: string;
}

export interface Notification {
  id: string;
  title: string;
  body: string;
  link?: string;
  isRead: boolean;
  createdAt: string;
}

export interface PaginatedResponse<T> {
  items: T[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
}
