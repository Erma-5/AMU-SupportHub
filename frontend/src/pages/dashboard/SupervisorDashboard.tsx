import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ClipboardList, AlertTriangle, CheckCircle, Clock,
  TrendingUp, Wrench, BarChart3, ArrowRight,
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';
import {
  BarChart, Bar, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer,
} from 'recharts';

export default function SupervisorDashboard() {
  const user = useAuthStore((s) => s.user);

  const { data: analytics } = useQuery({
    queryKey: ['analytics-dashboard'],
    queryFn: () => apiClient.get('/analytics/dashboard').then((r) => r.data),
  });
  const { data: trend } = useQuery({
    queryKey: ['analytics-trend'],
    queryFn: () => apiClient.get('/analytics/trend').then((r) => r.data),
  });
  const { data: overdue } = useQuery({
    queryKey: ['requests-overdue'],
    queryFn: () => apiClient.get('/requests', { params: { status: 'WAITING', limit: 8 } }).then((r) => r.data),
  });
  const { data: tasks } = useQuery({
    queryKey: ['maintenance-tasks-overdue'],
    queryFn: () => apiClient.get('/maintenance/tasks', { params: { status: 'OVERDUE' } }).then((r) => r.data),
  });

  const summary = analytics?.summary;
  const statusData = (analytics?.byStatus ?? []).map((s: any) => ({
    name: s.status.replace(/_/g, ' '),
    count: s._count?.id ?? 0,
  }));
  const trendData = (trend ?? []).slice(-14); // last 14 days
  const overdueTasks = tasks ?? [];

  return (
    <div className="space-y-8">
      <div className="flex items-center justify-between">
        <div>
          <h1>Supervisor Overview</h1>
          <p className="text-sm text-gray-500 mt-1">
            {user?.fullName} · {format(new Date(), 'EEEE, dd MMMM yyyy')}
          </p>
        </div>
        <Link to="/analytics" className="btn-secondary">
          <BarChart3 size={15} /> Full Analytics
        </Link>
      </div>

      {/* KPIs */}
      {summary && (
        <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-6">
          {[
            { label: 'Total Requests', value: summary.totalRequests,   icon: ClipboardList,  color: 'bg-brand-600',   to: '/requests' },
            { label: 'Open',           value: summary.openCount,       icon: Clock,          color: 'bg-amber-500',   to: '/requests?status=SUBMITTED' },
            { label: 'In Progress',    value: summary.inProgressCount, icon: TrendingUp,     color: 'bg-blue-500',    to: '/requests?status=IN_PROGRESS' },
            { label: 'Resolved',       value: summary.resolvedCount,   icon: CheckCircle,    color: 'bg-green-500',   to: '/requests?status=RESOLVED' },
            { label: 'SLA Breaches',   value: summary.overdueCount,    icon: AlertTriangle,  color: 'bg-red-500' },
            { label: 'Overdue Tasks',  value: summary.overdueMaintenanceTasks, icon: Wrench, color: 'bg-purple-500',  to: '/maintenance' },
          ].map(({ label, value, icon: Icon, color, to }) => {
            const inner = (
              <div className="card p-4 flex items-center gap-3 hover:shadow-md transition-shadow">
                <div className={`flex h-10 w-10 shrink-0 items-center justify-center rounded-xl ${color}`}>
                  <Icon size={18} className="text-white" />
                </div>
                <div>
                  <p className="text-xl font-bold text-gray-900">{value ?? 0}</p>
                  <p className="text-xs text-gray-500">{label}</p>
                </div>
              </div>
            );
            return to ? <Link key={label} to={to}>{inner}</Link> : <div key={label}>{inner}</div>;
          })}
        </div>
      )}

      {/* Charts row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Status chart */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Requests by Status</h2>
          {statusData.length === 0 ? (
            <div className="h-44 flex items-center justify-center text-gray-400 text-sm">No data yet</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={statusData} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="name" tick={{ fontSize: 10 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill="#2563eb" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>

        {/* Trend */}
        <div className="card p-6">
          <h2 className="text-sm font-semibold text-gray-900 mb-4">Request Volume (14 days)</h2>
          {!trendData.length ? (
            <div className="h-44 flex items-center justify-center text-gray-400 text-sm">No trend data</div>
          ) : (
            <ResponsiveContainer width="100%" height={200}>
              <BarChart data={trendData} margin={{ left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" vertical={false} stroke="#f0f0f0" />
                <XAxis dataKey="date" tick={{ fontSize: 9 }} />
                <YAxis tick={{ fontSize: 11 }} allowDecimals={false} />
                <Tooltip contentStyle={{ fontSize: 12 }} />
                <Bar dataKey="count" fill="#16a34a" radius={[4, 4, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </div>
      </div>

      {/* Bottom row */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Waiting/overdue requests */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">Requests Needing Attention</h2>
            <Link to="/requests?status=WAITING" className="flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {!overdue?.items?.length ? (
            <div className="p-8 text-center text-gray-400 text-sm">No waiting requests.</div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {overdue.items.slice(0, 5).map((r: any) => (
                <li key={r.id}>
                  <Link to={`/requests/${r.id}`} className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate group-hover:text-brand-600">{r.title}</p>
                      <p className="text-xs text-gray-400">{r.requestNumber}</p>
                    </div>
                    <span className={`badge ${r.priority === 'CRITICAL' ? 'badge-red' : r.priority === 'HIGH' ? 'badge-yellow' : 'badge-gray'}`}>
                      {r.priority}
                    </span>
                  </Link>
                </li>
              ))}
            </ul>
          )}
        </div>

        {/* Overdue maintenance */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">Overdue Maintenance Tasks</h2>
            <Link to="/maintenance" className="flex items-center gap-1 text-sm text-brand-600 hover:text-brand-700 font-medium">
              View all <ArrowRight size={14} />
            </Link>
          </div>
          {overdueTasks.length === 0 ? (
            <div className="p-8 text-center text-gray-400 text-sm">
              <CheckCircle size={24} className="mx-auto text-green-300 mb-2" />
              No overdue tasks!
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {overdueTasks.slice(0, 5).map((t: any) => (
                <li key={t.id} className="flex items-center gap-3 px-6 py-3 bg-red-50">
                  <AlertTriangle size={14} className="text-red-500 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p className="text-xs text-red-500">Due {format(new Date(t.dueAt), 'dd MMM yyyy')}</p>
                  </div>
                  {t.assignedTo && (
                    <span className="text-xs text-gray-500 shrink-0">{t.assignedTo.fullName}</span>
                  )}
                </li>
              ))}
            </ul>
          )}
        </div>
      </div>
    </div>
  );
}
