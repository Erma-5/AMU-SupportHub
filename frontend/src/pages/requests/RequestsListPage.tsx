import { useQuery } from '@tanstack/react-query';
import { Link, useSearchParams } from 'react-router-dom';
import { Plus, Search, Filter, RefreshCw } from 'lucide-react';
import { useState } from 'react';
import { requestsApi } from '../../api/requests.api';
import { useAuthStore } from '../../store/auth.store';
import { format } from 'date-fns';
import clsx from 'clsx';

const STATUS_LABELS: Record<string, { label: string; badge: string }> = {
  SUBMITTED:    { label: 'Submitted',    badge: 'badge-gray'   },
  UNDER_REVIEW: { label: 'Under Review', badge: 'badge-yellow' },
  ASSIGNED:     { label: 'Assigned',     badge: 'badge-blue'   },
  IN_PROGRESS:  { label: 'In Progress',  badge: 'badge-blue'   },
  WAITING:      { label: 'Waiting',      badge: 'badge-yellow' },
  RESOLVED:     { label: 'Resolved',     badge: 'badge-green'  },
  CLOSED:       { label: 'Closed',       badge: 'badge-gray'   },
  REOPENED:     { label: 'Reopened',     badge: 'badge-red'    },
};
const PRIORITY_BADGE: Record<string, string> = {
  LOW: 'badge-gray', MEDIUM: 'badge-blue', HIGH: 'badge-yellow', CRITICAL: 'badge-red',
};

export default function RequestsListPage() {
  const [searchParams, setSearchParams] = useSearchParams();
  const [search, setSearch] = useState('');
  const status = searchParams.get('status') ?? '';
  const page = parseInt(searchParams.get('page') || '1');
  const user = useAuthStore((s) => s.user);
  const isPrivileged = user?.roles.some((r) => ['service_desk','technician','supervisor','admin','management'].includes(r));

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['requests', status, page],
    queryFn: () => requestsApi.list({ status: status || undefined, page, limit: 20 }),
  });

  const filtered = data?.items?.filter((r: any) =>
    !search || r.title.toLowerCase().includes(search.toLowerCase()) ||
    r.requestNumber.toLowerCase().includes(search.toLowerCase())
  ) ?? [];

  const setFilter = (key: string, val: string) => {
    const p: Record<string, string> = {};
    if (status && key !== 'status') p.status = status;
    if (val) p[key] = val;
    setSearchParams(p);
  };

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1>Support Requests</h1>
          <p className="text-sm text-gray-500 mt-1">
            {data?.total ?? 0} total request{data?.total !== 1 ? 's' : ''}
          </p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => refetch()} className="btn-secondary" title="Refresh">
            <RefreshCw size={15} />
          </button>
          <Link to="/requests/new" className="btn-primary">
            <Plus size={16} /> New Request
          </Link>
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {[{ v: '', l: 'All' }, ...Object.entries(STATUS_LABELS).map(([v, { label: l }]) => ({ v, l }))].map(({ v, l }) => (
          <button
            key={v}
            onClick={() => setFilter('status', v)}
            className={clsx(
              'shrink-0 px-4 py-1.5 rounded-full text-sm font-medium transition-colors',
              status === v
                ? 'bg-brand-600 text-white'
                : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
            )}
          >
            {l}
          </button>
        ))}
      </div>

      {/* Search & filters */}
      <div className="card p-4 flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-56">
          <Search size={15} className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400" />
          <input
            type="search"
            placeholder="Search by title or request number…"
            className="form-input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-2">
          <Filter size={15} className="text-gray-400 shrink-0" />
          <select
            className="form-input w-auto"
            value={status}
            onChange={(e) => setFilter('status', e.target.value)}
          >
            <option value="">All statuses</option>
            {Object.entries(STATUS_LABELS).map(([v, { label }]) => (
              <option key={v} value={v}>{label}</option>
            ))}
          </select>
        </div>
      </div>

      {/* Table */}
      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-12 text-center text-gray-400">
            <RefreshCw size={24} className="animate-spin mx-auto mb-3" />
            Loading requests…
          </div>
        ) : filtered.length === 0 ? (
          <div className="p-12 text-center text-gray-400">
            <Search size={28} className="mx-auto mb-3 text-gray-300" />
            No requests found.
            <br />
            <Link to="/requests/new" className="btn-primary mt-4 inline-flex">Submit a request</Link>
          </div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-gray-100 bg-gray-50">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Request</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden sm:table-cell">Category</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden md:table-cell">Location</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden lg:table-cell">Priority</th>
                {isPrivileged && (
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden xl:table-cell">Assigned To</th>
                )}
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden lg:table-cell">Date</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((r: any) => {
                const s = STATUS_LABELS[r.status];
                return (
                  <tr key={r.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-6 py-4">
                      <Link to={`/requests/${r.id}`} className="block">
                        <p className="font-medium text-gray-900 group-hover:text-brand-600 transition-colors">{r.title}</p>
                        <p className="text-xs text-gray-400 mt-0.5">{r.requestNumber}</p>
                      </Link>
                    </td>
                    <td className="px-6 py-4 text-gray-600 text-xs hidden sm:table-cell">{r.category?.name}</td>
                    <td className="px-6 py-4 text-gray-600 text-xs hidden md:table-cell">
                      <p>{r.location?.building}</p>
                      <p className="text-gray-400">{r.location?.room}</p>
                    </td>
                    <td className="px-6 py-4">
                      <span className={s?.badge ?? 'badge-gray'}>{s?.label ?? r.status}</span>
                    </td>
                    <td className="px-6 py-4 hidden lg:table-cell">
                      <span className={PRIORITY_BADGE[r.priority] ?? 'badge-gray'}>{r.priority}</span>
                    </td>
                    {isPrivileged && (
                      <td className="px-6 py-4 text-gray-600 text-xs hidden xl:table-cell">
                        {r.assignedTo?.fullName ?? <span className="text-gray-400">Unassigned</span>}
                      </td>
                    )}
                    <td className="px-6 py-4 text-xs text-gray-400 hidden lg:table-cell">
                      {format(new Date(r.createdAt), 'dd MMM yyyy')}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        )}

        {/* Pagination */}
        {data && data.totalPages > 1 && (
          <div className="flex items-center justify-between px-6 py-3 border-t border-gray-100 bg-gray-50">
            <p className="text-xs text-gray-500">
              Page {page} of {data.totalPages} · {data.total} requests
            </p>
            <div className="flex gap-1">
              <button
                disabled={page <= 1}
                onClick={() => setFilter('page', String(page - 1))}
                className="px-3 py-1 rounded text-sm bg-white border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
              >← Prev</button>
              {Array.from({ length: Math.min(data.totalPages, 7) }, (_, i) => i + 1).map((p) => (
                <button
                  key={p}
                  onClick={() => setFilter('page', String(p))}
                  className={clsx('px-3 py-1 rounded text-sm', p === page ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-700 hover:bg-gray-50')}
                >{p}</button>
              ))}
              <button
                disabled={page >= data.totalPages}
                onClick={() => setFilter('page', String(page + 1))}
                className="px-3 py-1 rounded text-sm bg-white border border-gray-200 disabled:opacity-40 hover:bg-gray-50"
              >Next →</button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
}
