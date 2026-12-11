import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Wrench, ClipboardList, Clock, CheckCircle, AlertCircle, ArrowRight } from 'lucide-react';
import { useAuthStore } from '../../store/auth.store';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';

export default function TechnicianDashboard() {
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const { data: assignedRequests } = useQuery({
    queryKey: ['assigned-requests'],
    queryFn: () => apiClient.get('/requests', { params: { assignedToId: user?.id, limit: 10 } }).then((r) => r.data),
  });

  const { data: myTasks } = useQuery({
    queryKey: ['my-tasks'],
    queryFn: () => apiClient.get('/maintenance/tasks', { params: { assignedToId: user?.id } }).then((r) => r.data),
  });

  const completeMutation = useMutation({
    mutationFn: (taskId: string) =>
      apiClient.patch(`/maintenance/tasks/${taskId}/complete`, { notes: 'Completed', checklistResults: {} }),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['my-tasks'] }),
  });

  const requests = assignedRequests?.items ?? [];
  const tasks = myTasks ?? [];
  const overdue = tasks.filter((t: any) => t.status === 'OVERDUE');
  const upcoming = tasks.filter((t: any) => t.status === 'SCHEDULED');

  return (
    <div className="space-y-8">
      <div>
        <h1>My Workboard — {user?.fullName?.split(' ')[0]}</h1>
        <p className="text-sm text-gray-500 mt-1">{format(new Date(), 'EEEE, dd MMMM yyyy')}</p>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Assigned Requests', value: requests.length,   color: 'bg-brand-100', text: 'text-brand-700', icon: ClipboardList },
          { label: 'Open Requests',     value: requests.filter((r: any) => !['RESOLVED','CLOSED'].includes(r.status)).length, color: 'bg-amber-100', text: 'text-amber-700', icon: Clock },
          { label: 'Maintenance Tasks', value: tasks.length,       color: 'bg-purple-100', text: 'text-purple-700', icon: Wrench },
          { label: 'Overdue Tasks',     value: overdue.length,     color: 'bg-red-100',    text: 'text-red-700',    icon: AlertCircle },
        ].map(({ label, value, color, text, icon: Icon }) => (
          <div key={label} className="card p-5 flex items-center gap-3">
            <div className={`flex h-11 w-11 shrink-0 items-center justify-center rounded-xl ${color}`}>
              <Icon size={20} className={text} />
            </div>
            <div>
              <p className="text-xl font-bold text-gray-900">{value}</p>
              <p className="text-xs text-gray-500 mt-0.5">{label}</p>
            </div>
          </div>
        ))}
      </div>

      <div className="grid grid-cols-1 gap-6 xl:grid-cols-2">
        {/* Assigned requests */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">Assigned Requests</h2>
            <Link to="/requests" className="flex items-center gap-1 text-sm text-brand-600 font-medium hover:text-brand-700">
              All <ArrowRight size={14} />
            </Link>
          </div>
          {requests.length === 0 ? (
            <div className="p-10 text-center text-gray-400">
              <CheckCircle size={28} className="mx-auto text-green-300 mb-2" />
              No requests assigned to you.
            </div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {requests.slice(0, 6).map((r: any) => (
                <li key={r.id}>
                  <Link to={`/requests/${r.id}`} className="flex items-center gap-3 px-6 py-3 hover:bg-gray-50 transition-colors group">
                    <div className="flex-1 min-w-0">
                      <p className="text-sm font-medium text-gray-900 truncate group-hover:text-brand-600">{r.title}</p>
                      <p className="text-xs text-gray-400">{r.requestNumber} · {r.category?.name}</p>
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

        {/* Maintenance tasks */}
        <div className="card overflow-hidden">
          <div className="flex items-center justify-between px-6 py-4 border-b border-gray-100">
            <h2 className="text-base font-semibold">My Maintenance Tasks</h2>
            <Link to="/maintenance" className="flex items-center gap-1 text-sm text-brand-600 font-medium hover:text-brand-700">
              All <ArrowRight size={14} />
            </Link>
          </div>
          {tasks.length === 0 ? (
            <div className="p-10 text-center text-gray-400">No maintenance tasks assigned.</div>
          ) : (
            <ul className="divide-y divide-gray-50">
              {tasks.slice(0, 6).map((t: any) => (
                <li key={t.id} className={`flex items-center gap-3 px-6 py-3 ${t.status === 'OVERDUE' ? 'bg-red-50' : ''}`}>
                  <div className="flex-1 min-w-0">
                    <p className="text-sm font-medium text-gray-900 truncate">{t.title}</p>
                    <p className="text-xs text-gray-400">Due {format(new Date(t.dueAt), 'dd MMM yyyy')}</p>
                  </div>
                  {['SCHEDULED','IN_PROGRESS','OVERDUE'].includes(t.status) && (
                    <button
                      className="btn-secondary text-xs py-1 px-2 shrink-0"
                      onClick={() => completeMutation.mutate(t.id)}
                      disabled={completeMutation.isPending}
                    >
                      ✓ Done
                    </button>
                  )}
                  {t.status === 'COMPLETED' && (
                    <CheckCircle size={16} className="text-green-500 shrink-0" />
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
