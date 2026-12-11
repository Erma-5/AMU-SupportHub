import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import {
  ClipboardList, CheckCircle, AlertCircle, Zap, Bell, BookOpen,
  MapPin, Users, HardDrive, Database, Activity, Phone, Info,
  ArrowRight, BarChart3, Wrench, MapPin as MapIcon
} from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';

export default function AdminDashboard() {
  const user = useAuthStore((s) => s.user);

  const { data: requests } = useQuery({
    queryKey: ['requests-admin'],
    queryFn: () => apiClient.get('/requests', { params: { limit: 100 } }).then((r) => r.data),
  });

  const { data: maintenance } = useQuery({
    queryKey: ['maintenance-tasks'],
    queryFn: () => apiClient.get('/maintenance/tasks').then((r) => r.data),
  });

  const { data: users } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiClient.get('/users').then((r) => r.data),
  });

  const { data: notifications } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => apiClient.get('/notifications').then((r) => r.data),
  });

  const allRequests = requests?.items ?? [];
  const totalRequests = allRequests.length;
  const resolvedRequests = allRequests.filter((r: any) => r.status === 'RESOLVED').length;
  const inProgressRequests = allRequests.filter((r: any) => r.status === 'IN_PROGRESS').length;
  const overdueRequests = allRequests.filter((r: any) => {
    const daysDiff = (new Date().getTime() - new Date(r.createdAt).getTime()) / (1000 * 60 * 60 * 24);
    return daysDiff > 7 && !['RESOLVED', 'CLOSED'].includes(r.status);
  }).length;

  // Category breakdown
  const categoryMap: Record<string, number> = {};
  allRequests.forEach((r: any) => {
    const cat = r.category?.name || 'Other';
    categoryMap[cat] = (categoryMap[cat] || 0) + 1;
  });
  const topCategories = Object.entries(categoryMap).sort((a, b) => b[1] - a[1]).slice(0, 6);

  const upcomingMaintenance = (maintenance ?? [])
    .filter((t: any) => t.status === 'SCHEDULED')
    .sort((a: any, b: any) => new Date(a.dueAt).getTime() - new Date(b.dueAt).getTime())
    .slice(0, 4);

  const unread = (notifications ?? []).filter((n: any) => !n.isRead).length;

  return (
    <div className="space-y-6">
      {/* Header with user greeting */}
      <div className="flex items-start justify-between">
        <div className="flex items-center gap-4">
          <img src={`https://api.dicebear.com/7.x/avataaars/svg?seed=${user?.id}`} alt={user?.fullName} className="w-16 h-16 rounded-full border-2 border-gray-200" />
          <div>
            <h1 className="text-2xl font-bold text-gray-900">Good morning, {user?.fullName?.split(' ')[0]}! 👋</h1>
            <p className="text-sm text-gray-500 mt-1">Here's what's happening with your assigned tasks and support requests today.</p>
            <p className="text-xs text-gray-400 mt-2">{format(new Date(), 'EEEE, dd MMMM yyyy hh:mm a')}</p>
          </div>
        </div>
        <div className="text-right">
          <p className="text-xs text-gray-500">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
          <p className="text-xs text-gray-400 mt-1">{format(new Date(), 'hh:mm a')}</p>
        </div>
      </div>

      {/* 4 Stat Cards */}
      <div className="grid grid-cols-4 gap-4">
        <div className="card p-6 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-3xl font-bold text-gray-900">{totalRequests}</p>
              <p className="text-xs text-gray-500 mt-2">Total Requests</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-blue-100">
              <ClipboardList size={24} className="text-blue-600" />
            </div>
          </div>
          <Link to="/requests" className="text-xs text-blue-600 font-medium mt-3 inline-flex items-center gap-1 hover:text-blue-700">
            View details <ArrowRight size={12} />
          </Link>
        </div>

        <div className="card p-6 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-3xl font-bold text-gray-900">{resolvedRequests}</p>
              <p className="text-xs text-gray-500 mt-2">Resolved Today</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-green-100">
              <CheckCircle size={24} className="text-green-600" />
            </div>
          </div>
          <Link to="/requests" className="text-xs text-green-600 font-medium mt-3 inline-flex items-center gap-1 hover:text-green-700">
            View details <ArrowRight size={12} />
          </Link>
        </div>

        <div className="card p-6 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-3xl font-bold text-gray-900">{inProgressRequests}</p>
              <p className="text-xs text-gray-500 mt-2">In Progress</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-amber-100">
              <Zap size={24} className="text-amber-600" />
            </div>
          </div>
          <Link to="/requests" className="text-xs text-amber-600 font-medium mt-3 inline-flex items-center gap-1 hover:text-amber-700">
            View details <ArrowRight size={12} />
          </Link>
        </div>

        <div className="card p-6 rounded-lg">
          <div className="flex items-start justify-between">
            <div>
              <p className="text-3xl font-bold text-gray-900">{overdueRequests}</p>
              <p className="text-xs text-gray-500 mt-2">Overdue</p>
            </div>
            <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-red-100">
              <AlertCircle size={24} className="text-red-600" />
            </div>
          </div>
          <Link to="/requests" className="text-xs text-red-600 font-medium mt-3 inline-flex items-center gap-1 hover:text-red-700">
            View details <ArrowRight size={12} />
          </Link>
        </div>
      </div>

      {/* Main Grid: Charts + Tasks + Map */}
      <div className="grid grid-cols-3 gap-6">
        {/* Left: Charts (2 columns) */}
        <div className="col-span-2 space-y-6">
          {/* Request Overview Chart */}
          <div className="card p-6 rounded-lg">
            <div className="flex items-center justify-between mb-6">
              <div>
                <h2 className="text-sm font-semibold text-gray-900">Request Overview</h2>
                <p className="text-xs text-gray-500 mt-1">Last 7 Days</p>
              </div>
              <button className="text-xs text-gray-500 hover:text-gray-700 px-3 py-1 border border-gray-200 rounded">Last 7 Days</button>
            </div>
            <div className="h-40 flex items-end justify-around gap-2 px-4">
              {[15, 18, 12, 20, 16, 22, 19].map((val, i) => (
                <div key={i} className="flex flex-col items-center flex-1">
                  <div className="w-full bg-gradient-to-t from-blue-500 to-blue-400 rounded-t" style={{ height: `${(val / 25) * 100}%` }} />
                  <span className="text-xs text-gray-400 mt-2">{['Oct 11', 'Oct 12', 'Oct 13', 'Oct 14', 'Oct 15', 'Oct 16', 'Oct 17'][i]}</span>
                </div>
              ))}
            </div>
            <div className="flex items-center justify-center gap-6 mt-6 pt-6 border-t border-gray-100 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500" />
                <span className="text-gray-600">Total</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500" />
                <span className="text-gray-600">Resolved</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-amber-500" />
                <span className="text-gray-600">In Progress</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500" />
                <span className="text-gray-600">Overdue</span>
              </div>
            </div>
          </div>

          {/* My Assigned Tasks (Admin: All Requests) */}
          <div className="card p-6 rounded-lg overflow-hidden">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-900">My Assigned Requests</h2>
              <Link to="/requests" className="text-xs text-brand-600 font-medium hover:text-brand-700">View all</Link>
            </div>
            <div className="overflow-x-auto">
              <table className="w-full text-xs">
                <thead className="bg-gray-50 border-b border-gray-100">
                  <tr>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">ID</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Title</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Asset / Location</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Priority</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Due Date</th>
                    <th className="px-4 py-3 text-left font-medium text-gray-600">Status</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {allRequests.slice(0, 4).map((r: any) => (
                    <tr key={r.id} className="hover:bg-gray-50 transition-colors">
                      <td className="px-4 py-3 text-gray-900 font-medium">{r.requestNumber}</td>
                      <td className="px-4 py-3 text-gray-700">{r.title}</td>
                      <td className="px-4 py-3 text-gray-600">{r.location?.description || r.location?.room || 'N/A'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                          r.priority === 'CRITICAL' ? 'bg-red-100 text-red-800' :
                          r.priority === 'HIGH' ? 'bg-orange-100 text-orange-800' :
                          r.priority === 'MEDIUM' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {r.priority}
                        </span>
                      </td>
                      <td className="px-4 py-3 text-gray-600">{r.createdAt ? format(new Date(r.createdAt), 'MMM dd, yyyy') : 'N/A'}</td>
                      <td className="px-4 py-3">
                        <span className={`inline-flex items-center px-2 py-1 rounded text-xs font-medium ${
                          r.status === 'RESOLVED' ? 'bg-green-100 text-green-800' :
                          r.status === 'IN_PROGRESS' ? 'bg-blue-100 text-blue-800' :
                          r.status === 'PENDING' ? 'bg-yellow-100 text-yellow-800' :
                          'bg-gray-100 text-gray-800'
                        }`}>
                          {r.status?.replace('_', ' ')}
                        </span>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>

          {/* Recent Activity */}
          <div className="card p-6 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-900">Recent Activity</h2>
              <Link to="/requests" className="text-xs text-brand-600 font-medium hover:text-brand-700">View all</Link>
            </div>
            <div className="space-y-3">
              {allRequests.slice(0, 5).map((r: any, idx) => (
                <div key={r.id} className="flex items-start gap-3 pb-3 border-b border-gray-50 last:border-0">
                  <div className="w-2 h-2 rounded-full bg-blue-500 mt-1.5 shrink-0" />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-900 font-medium">{idx === 0 ? 'Status changed' : idx === 1 ? 'Assigned request' : 'Submitted request'}</p>
                    <p className="text-xs text-gray-500 mt-0.5 truncate">{r.requestNumber} - {r.title}</p>
                  </div>
                  <p className="text-xs text-gray-400 shrink-0">{idx}h ago</p>
                </div>
              ))}
            </div>
          </div>
        </div>

        {/* Right Column */}
        <div className="space-y-6">
          {/* Requests by Category */}
          <div className="card p-6 rounded-lg">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Requests by Category</h2>
            <div className="flex items-center justify-center mb-6">
              <div className="w-32 h-32 rounded-full border-8 border-blue-500 flex items-center justify-center" style={{
                background: 'conic-gradient(rgb(59, 130, 246) 0deg 90deg, rgb(16, 185, 129) 90deg 150deg, rgb(251, 146, 60) 150deg 210deg, rgb(239, 68, 68) 210deg 270deg, rgb(168, 85, 247) 270deg 330deg, rgb(148, 113, 188) 330deg 360deg)'
              }}>
                <div className="w-28 h-28 rounded-full bg-white flex items-center justify-center flex-col">
                  <span className="text-lg font-bold text-gray-900">{totalRequests}</span>
                  <span className="text-xs text-gray-500">Total</span>
                </div>
              </div>
            </div>
            <div className="space-y-2">
              {topCategories.map(([cat, count], i) => (
                <div key={cat} className="flex items-center justify-between text-xs">
                  <div className="flex items-center gap-2">
                    <div className="w-2 h-2 rounded-full" style={{
                      backgroundColor: ['#3b82f6', '#10b981', '#f97316', '#ef4444', '#a855f7', '#94718c'][i % 6]
                    }} />
                    <span className="text-gray-600">{cat}</span>
                  </div>
                  <span className="text-gray-900 font-medium">{((count / totalRequests) * 100).toFixed(0)}% ({count})</span>
                </div>
              ))}
            </div>
          </div>

          {/* Upcoming Maintenance */}
          <div className="card p-6 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Wrench size={16} /> Upcoming Maintenance
              </h2>
              <Link to="/maintenance" className="text-xs text-brand-600 hover:text-brand-700 font-medium">View all</Link>
            </div>
            <div className="space-y-3">
              {upcomingMaintenance.length > 0 ? upcomingMaintenance.map((m: any) => (
                <div key={m.id} className="pb-3 border-b border-gray-50 last:border-0">
                  <p className="text-xs text-gray-900 font-medium truncate">{m.title}</p>
                  <div className="flex items-center justify-between mt-1">
                    <p className="text-xs text-gray-500">{m.status}</p>
                    <p className="text-xs text-gray-400">{format(new Date(m.dueAt), 'MMM dd')}</p>
                  </div>
                </div>
              )) : (
                <p className="text-xs text-gray-400">No upcoming maintenance tasks</p>
              )}
            </div>
          </div>

          {/* Campus Map */}
          <div className="card p-6 rounded-lg">
            <div className="flex items-center justify-between mb-3">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <MapIcon size={16} /> Campus Map
              </h2>
              <Link to="/assets" className="text-xs text-brand-600 hover:text-brand-700 font-medium">View all</Link>
            </div>
            <div className="bg-gray-100 rounded h-40 flex items-center justify-center text-gray-400 text-xs">
              [Campus Map Preview]
            </div>
            <div className="mt-3 space-y-1 text-xs">
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-red-500" /> Major Incident
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-blue-500" /> In Progress
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-green-500" /> Resolved
              </div>
              <div className="flex items-center gap-2">
                <div className="w-2 h-2 rounded-full bg-gray-400" /> Maintenance
              </div>
            </div>
          </div>

          {/* Notifications */}
          <div className="card p-6 rounded-lg">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-sm font-semibold text-gray-900 flex items-center gap-2">
                <Bell size={16} /> Notifications
              </h2>
              {unread > 0 && <span className="badge badge-red text-xs">{unread}</span>}
            </div>
            <div className="space-y-3 max-h-56 overflow-y-auto">
              {(notifications ?? []).slice(0, 6).map((n: any, idx) => (
                <div key={n.id} className="flex gap-3 pb-3 border-b border-gray-50 last:border-0">
                  <div className={`w-2 h-2 rounded-full mt-1 shrink-0 ${['bg-red-500', 'bg-green-500', 'bg-blue-500', 'bg-amber-500'][idx % 4]}`} />
                  <div className="flex-1 min-w-0">
                    <p className="text-xs text-gray-900 font-medium line-clamp-1">{n.title}</p>
                    <p className="text-xs text-gray-500 mt-0.5 line-clamp-2">{n.body}</p>
                  </div>
                </div>
              ))}
              {!(notifications ?? []).length && <p className="text-xs text-gray-400">No notifications</p>}
            </div>
          </div>

          {/* System Status */}
          <div className="card p-6 rounded-lg">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">System Status</h2>
            <div className="space-y-2 text-xs">
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2"><Zap size={14} /> API Server</span>
                <span className="font-medium text-green-600">• Online</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2"><Database size={14} /> Database</span>
                <span className="font-medium text-green-600">• Online</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2"><HardDrive size={14} /> File Storage</span>
                <span className="font-medium text-green-600">• Online</span>
              </div>
              <div className="flex items-center justify-between">
                <span className="text-gray-600 flex items-center gap-2"><Activity size={14} /> Scheduler</span>
                <span className="font-medium text-green-600">• Online</span>
              </div>
            </div>
          </div>

          {/* Quick Actions */}
          <div className="card p-6 rounded-lg">
            <h2 className="text-sm font-semibold text-gray-900 mb-4">Quick Actions</h2>
            <div className="space-y-2">
              <Link to="/requests/new" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-blue-50 hover:bg-blue-100 transition-colors">
                <ClipboardList size={16} className="text-blue-600" />
                <span className="text-sm font-medium text-blue-700">Submit a Request</span>
              </Link>
              <Link to="/admin" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-green-50 hover:bg-green-100 transition-colors">
                <Users size={16} className="text-green-600" />
                <span className="text-sm font-medium text-green-700">Manage Users</span>
              </Link>
              <Link to="/maintenance" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-amber-50 hover:bg-amber-100 transition-colors">
                <Wrench size={16} className="text-amber-600" />
                <span className="text-sm font-medium text-amber-700">Maintenance</span>
              </Link>
              <Link to="/analytics" className="flex items-center gap-3 px-4 py-3 rounded-lg bg-purple-50 hover:bg-purple-100 transition-colors">
                <BarChart3 size={16} className="text-purple-600" />
                <span className="text-sm font-medium text-purple-700">Analytics</span>
              </Link>
            </div>
          </div>

          {/* Live Support */}
          <div className="card p-6 rounded-lg bg-gradient-to-br from-blue-50 to-indigo-50 border border-blue-100">
            <h2 className="text-sm font-semibold text-gray-900 mb-3">Live Support / Screen Sharing</h2>
            <p className="text-xs text-gray-600 mb-4">Help users solve problems instantly with screen sharing.</p>
            <button className="w-full flex items-center justify-center gap-2 bg-blue-600 hover:bg-blue-700 text-white px-4 py-3 rounded-lg font-medium text-sm transition-colors">
              <Phone size={16} /> Start Support Session
            </button>
            <p className="text-xs text-gray-500 mt-3 text-center">
              <Info size={12} className="inline mr-1" /> Requires user permission
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
