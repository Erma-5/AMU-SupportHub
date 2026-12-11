import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, AlertTriangle, Search, RefreshCw, CheckCircle } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../store/auth.store';
import { format } from 'date-fns';

const SEVERITY_BADGE: Record<string, string> = {
  LOW: 'badge-gray', MEDIUM: 'badge-yellow', HIGH: 'badge-red', CRITICAL: 'badge-red',
};
const SEVERITY_COLOR: Record<string, string> = {
  LOW: 'bg-gray-100', MEDIUM: 'bg-yellow-100', HIGH: 'bg-orange-100', CRITICAL: 'bg-red-100',
};
const SEVERITY_ICON_COLOR: Record<string, string> = {
  LOW: 'text-gray-500', MEDIUM: 'text-yellow-600', HIGH: 'text-orange-600', CRITICAL: 'text-red-600',
};
const STATUS_BADGE: Record<string, string> = {
  OPEN: 'badge-red', IN_PROGRESS: 'badge-yellow', RESOLVED: 'badge-green', CLOSED: 'badge-gray',
};

export default function IncidentsPage() {
  const canCreate = useAuthStore((s) =>
    s.user?.roles.some((r) => ['service_desk','supervisor','admin'].includes(r))
  );
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['incidents', statusFilter],
    queryFn: () => apiClient.get('/incidents', { params: statusFilter ? { status: statusFilter } : {} }).then((r) => r.data),
  });

  const filtered = (data ?? []).filter((i: any) =>
    !search ||
    i.title.toLowerCase().includes(search.toLowerCase()) ||
    i.incidentNumber.toLowerCase().includes(search.toLowerCase())
  );

  const open = (data ?? []).filter((i: any) => i.status === 'OPEN').length;
  const inProgress = (data ?? []).filter((i: any) => i.status === 'IN_PROGRESS').length;
  const resolved = (data ?? []).filter((i: any) => i.status === 'RESOLVED').length;
  const critical = (data ?? []).filter((i: any) => i.severity === 'CRITICAL').length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1>Major Incidents</h1>
          <p className="text-sm text-gray-500 mt-1">Campus-wide service disruptions and emergencies</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => refetch()} className="btn-secondary"><RefreshCw size={15} /></button>
          {canCreate && (
            <Link to="/incidents/new" className="btn-primary">
              <Plus size={16} /> Create Incident
            </Link>
          )}
        </div>
      </div>

      {/* Stats row */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Open', count: open, color: 'bg-red-50 border-red-200', text: 'text-red-700' },
          { label: 'In Progress', count: inProgress, color: 'bg-yellow-50 border-yellow-200', text: 'text-yellow-700' },
          { label: 'Resolved', count: resolved, color: 'bg-green-50 border-green-200', text: 'text-green-700' },
          { label: 'Critical', count: critical, color: 'bg-orange-50 border-orange-200', text: 'text-orange-700' },
        ].map((s) => (
          <div key={s.label} className={`card p-4 border ${s.color}`}>
            <p className={`text-2xl font-bold ${s.text}`}>{s.count}</p>
            <p className={`text-sm font-medium ${s.text} mt-0.5`}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Status tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['', 'OPEN', 'IN_PROGRESS', 'RESOLVED', 'CLOSED'].map((s) => (
          <button
            key={s}
            onClick={() => setStatusFilter(s)}
            className={`shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors ${
              statusFilter === s ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            }`}
          >
            {s === '' ? 'All' : s.replace('_', ' ')}
          </button>
        ))}
      </div>

      {/* Search */}
      <div className="card p-4">
        <div className="relative">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            placeholder="Search incidents by title or number…"
            className="form-input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Incidents table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-gray-400">
            <RefreshCw size={24} className="animate-spin mx-auto mb-3" />Loading incidents…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <CheckCircle size={32} className="mx-auto mb-3 text-green-300" />
            No incidents found — all clear!
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Incident</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Severity</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden md:table-cell">Linked Requests</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden lg:table-cell">Assigned To</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden lg:table-cell">Created</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((inc: any) => (
                <tr key={inc.id} className="hover:bg-gray-50 transition-colors group">
                  <td className="px-6 py-4">
                    <Link to={`/incidents/${inc.id}`} className="flex items-center gap-3">
                      <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${SEVERITY_COLOR[inc.severity] ?? 'bg-gray-100'}`}>
                        <AlertTriangle size={16} className={SEVERITY_ICON_COLOR[inc.severity] ?? 'text-gray-500'} />
                      </div>
                      <div>
                        <p className="font-medium text-gray-900 group-hover:text-brand-600 transition-colors">{inc.title}</p>
                        <p className="text-xs text-gray-400">{inc.incidentNumber}</p>
                      </div>
                    </Link>
                  </td>
                  <td className="px-6 py-4">
                    <span className={SEVERITY_BADGE[inc.severity] ?? 'badge-gray'}>{inc.severity}</span>
                  </td>
                  <td className="px-6 py-4">
                    <span className={STATUS_BADGE[inc.status] ?? 'badge-gray'}>{inc.status?.replace('_', ' ')}</span>
                  </td>
                  <td className="px-6 py-4 text-gray-600 hidden md:table-cell">
                    {inc._count?.requestLinks ?? 0} request{inc._count?.requestLinks !== 1 ? 's' : ''}
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-600 hidden lg:table-cell">
                    {inc.assignedTo?.fullName ?? <span className="text-gray-400">Unassigned</span>}
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-400 hidden lg:table-cell">
                    {format(new Date(inc.createdAt), 'dd MMM yyyy HH:mm')}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
    </div>
  );
}
