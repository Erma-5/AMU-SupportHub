import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ClipboardList, AlertTriangle, Clock, UserCheck,
  TrendingUp, ArrowRight, Plus,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';

const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: 'badge-gray', UNDER_REVIEW: 'badge-yellow', ASSIGNED: 'badge-blue',
  IN_PROGRESS: 'badge-blue', WAITING: 'badge-yellow', RESOLVED: 'badge-green',
  CLOSED: 'badge-gray', REOPENED: 'badge-red',
};
const PRIORITY_BADGE: Record<string, string> = {
  LOW: 'badge-gray', MEDIUM: 'badge-blue', HIGH: 'badge-yellow', CRITICAL: 'badge-red',
};

export default function ServiceDeskDashboard() {
  const user = useAuthStore((s) => s.user);

  const { data: analytics } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: () => apiClient.get('/analytics/dashboard').then((r) => r.data),
  });

  const { data: submittedRequests } = useQuery({
    queryKey: ['requests-submitted'],
    queryFn: () => apiClient.get('/requests', { params: { status: 'SUBMITTED', limit: 10 } }).then((r) => r.data),
  });

  const { data: underReview } = useQuery({
    queryKey: ['requests-under-review'],
    queryFn: () => apiClient.get('/requests', { params: { status: 'UNDER_REVIEW', limit: 10 } }).then((r) => r.data),
  });

  const { data: incidents } = useQuery({
    queryKey: ['incidents'],
    queryFn: () => apiClient.get('/incidents').then((r) => r.data),
  });

  const summary = analytics?.summary;
  const newRequests = submittedRequests?.items ?? [];
  const reviewRequests = underReview?.items ?? [];
  const openIncidents = (incidents ?? []).filter((i: any) => i.status === 'OPEN' || i.status === 'IN_PROGRESS');

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1>Service Desk — {user?.fullName?.split(' ')[0]}</h1>
          <p className="text-sm text-gray-500 mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
        </div>
        <div className="flex gap-2">
          <Link to="/incidents/new" className="btn-secondary"><AlertTriangle size={15} /> Incident</Link>
          <Link to="/requests/new" className="btn-primary"><Plus size={15} /> New Request</Link>
        </div>
      </div>

      {/* KPI strip */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-4 xl:grid-cols-6">
          {[
            { label: 'Total',        value: summary.totalRequests,   icon: ClipboardList,  color: 'bg-brand-600',   to: '/requests' },
            { label: 'New',          value: newRequests.length,      icon: Clock,          color: 'bg-amber-500',   to: '/requests?status=SUBMITTED' },
            { label: 'Under Review', value: reviewRequests.length,   icon: UserCheck,      color: 'bg-blue-500',    to: '/requests?status=UNDER_REVIEW' },
            { label: 'In Progress',  value: summary.inProgressCount, icon: TrendingUp,     color: 'bg-indigo-500',  to: '/requests?status=IN_PROGRESS' },
            { label: 'Resolved',     value: summary.resolvedCount,   icon: UserCheck,      color: 'bg-green-500',   to: '/requests?status=RESOLVED' },
            { label: 'Incidents',    value: openIncidents.length,    icon: AlertTriangle,  color: 'bg-orange-500',  to: '/incidents' },
          ].map(({ label, value, icon: Icon, color, to }) => (
            <Link key={label} to={to} className="card p-4 flex items-center gap-3 hover:shadow-md transition-shadow">
              <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
                <Icon size={18} className="text-white" />
              </div>
              <div>
                <p className="text-xl font-bold text-gray-900">{value ?? 0}</p>
                <p className="text-xs text-gray-500">{label}</p>
              </div>
            </Link>
          ))}
        </div>
      )}

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* New requests awaiting review */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">New Requests</h2>
            <Link to="/requests?status=SUBMITTED" className="flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {newRequests.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">No new requests — queue is clear!</div>
          ) : (
            <table className="w-full text-sm">
              <tbody className="divide-y divide-gray-50">
                {newRequests.slice(0, 6).map((r: any) => (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-6 py-3">
                      <Link to={`/requests/${r.id}`} className="block">
                        <p className="font-medium text-gray-900 group-hover:text-brand-600 truncate max-w-xs">{r.title}</p>
                        <p className="text-xs text-gray-400">{r.requestNumber} · {r.category?.name}</p>
                      </Link>
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span className={PRIORITY_BADGE[r.priority] ?? 'badge-gray'}>{r.priority}</span>
                    </td>
                    <td className="px-3 py-3 text-xs text-gray-400 text-right whitespace-nowrap">
                      {format(new Date(r.createdAt), 'dd MMM')}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>

        {/* Open incidents */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">Active Incidents</h2>
            <Link to="/incidents" className="flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {openIncidents.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">No active incidents.</div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {openIncidents.slice(0, 5).map((i: any) => (
                <li key={i.id}>
                  <Link to={`/incidents/${i.id}`} className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors group">
                    <AlertTriangle size={15} className={
                      i.severity === 'CRITICAL' ? 'text-red-500' :
                      i.severity === 'HIGH' ? 'text-orange-500' : 'text-yellow-500'
                    } />
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate group-hover:text-brand-600">{i.title}</p>
                      <p className="text-xs text-gray-400">{i.incidentNumber}</p>
                    </div>
                    <span className={`badge ${i.severity === 'CRITICAL' ? 'badge-red' : i.severity === 'HIGH' ? 'badge-yellow' : 'badge-gray'}`}>
                      {i.severity}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
