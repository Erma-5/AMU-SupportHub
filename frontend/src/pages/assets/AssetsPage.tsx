import { useQuery } from '@tanstack/react-query';
import { Link } from 'react-router-dom';
import { Plus, Package, Search, RefreshCw, MapPin, Tag, QrCode } from 'lucide-react';
import { useState } from 'react';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../store/auth.store';

const STATUS_BADGE: Record<string, string> = {
  ACTIVE: 'badge-green', UNDER_MAINTENANCE: 'badge-yellow', RETIRED: 'badge-gray', DISPOSED: 'badge-red',
};
const STATUS_COLOR: Record<string, string> = {
  ACTIVE: 'bg-green-100', UNDER_MAINTENANCE: 'bg-yellow-100', RETIRED: 'bg-gray-100', DISPOSED: 'bg-red-100',
};

export default function AssetsPage() {
  const isStaff = useAuthStore((s) => s.user?.roles.some((r) => ['technician','supervisor','admin'].includes(r)));
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');

  const { data, isLoading, refetch } = useQuery({
    queryKey: ['assets', statusFilter],
    queryFn: () => apiClient.get('/assets', { params: statusFilter ? { status: statusFilter } : {} }).then((r) => r.data),
  });

  const filtered = (data ?? []).filter((a: any) =>
    !search ||
    a.name.toLowerCase().includes(search.toLowerCase()) ||
    a.assetTag.toLowerCase().includes(search.toLowerCase()) ||
    a.manufacturer?.toLowerCase().includes(search.toLowerCase())
  );

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1>Asset Registry</h1>
          <p className="text-sm text-gray-500 mt-1">{data?.length ?? 0} assets registered</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => refetch()} className="btn-secondary"><RefreshCw size={15} /></button>
          {isStaff && (
            <Link to="/assets/new" className="btn-primary">
              <Plus size={16} /> Register Asset
            </Link>
          )}
        </div>
      </div>

      {/* Status tabs */}
      <div className="flex gap-2 overflow-x-auto pb-1">
        {['', 'ACTIVE', 'UNDER_MAINTENANCE', 'RETIRED', 'DISPOSED'].map((s) => (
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
            placeholder="Search by name, asset tag or manufacturer…"
            className="form-input pl-9"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </div>

      {/* Assets grid */}
      {isLoading ? (
        <div className="p-12 text-center text-gray-400">
          <RefreshCw size={24} className="animate-spin mx-auto mb-3" />Loading assets…
        </div>
      ) : filtered.length === 0 ? (
        <div className="card p-12 text-center text-gray-400">
          <Package size={32} className="mx-auto mb-3 text-gray-300" />
          No assets found.
          {isStaff && <div className="mt-4"><Link to="/assets/new" className="btn-primary inline-flex">Register first asset</Link></div>}
        </div>
      ) : (
        <>
          {/* Table view */}
          <div className="card overflow-hidden">
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Asset</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden sm:table-cell">Tag</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden md:table-cell">Manufacturer / Model</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden lg:table-cell">Location</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide">Status</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase tracking-wide hidden xl:table-cell">QR</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {filtered.map((a: any) => (
                  <tr key={a.id} className="hover:bg-gray-50 transition-colors group">
                    <td className="px-6 py-4">
                      <Link to={`/assets/${a.id}`} className="flex items-center gap-3">
                        <div className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg ${STATUS_COLOR[a.status] ?? 'bg-gray-100'}`}>
                          <Package size={16} className="text-gray-600" />
                        </div>
                        <div>
                          <p className="font-medium text-gray-900 group-hover:text-brand-600 transition-colors">{a.name}</p>
                          <p className="text-xs text-gray-400">{a.description?.slice(0, 50)}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="px-6 py-4 hidden sm:table-cell">
                      <span className="font-mono text-xs bg-gray-100 px-2 py-0.5 rounded">{a.assetTag}</span>
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600 hidden md:table-cell">
                      <p>{a.manufacturer}</p>
                      <p className="text-gray-400">{a.model}</p>
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600 hidden lg:table-cell">
                      {a.location ? (
                        <div className="flex items-center gap-1">
                          <MapPin size={12} className="text-gray-400 shrink-0" />
                          <span>{[a.location.building, a.location.room].filter(Boolean).join(', ')}</span>
                        </div>
                      ) : <span className="text-gray-400">—</span>}
                    </td>
                    <td className="px-6 py-4">
                      <span className={STATUS_BADGE[a.status] ?? 'badge-gray'}>{a.status?.replace('_', ' ')}</span>
                    </td>
                    <td className="px-6 py-4 hidden xl:table-cell">
                      {a.qrCodePath ? (
                        <div className="flex items-center gap-1 text-xs text-brand-600">
                          <QrCode size={14} /> Available
                        </div>
                      ) : <span className="text-gray-400 text-xs">—</span>}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Summary stats */}
          <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
            {[
              { label: 'Total', count: data?.length ?? 0, color: 'bg-gray-100 text-gray-700' },
              { label: 'Active', count: data?.filter((a: any) => a.status === 'ACTIVE').length ?? 0, color: 'bg-green-100 text-green-700' },
              { label: 'Under Maintenance', count: data?.filter((a: any) => a.status === 'UNDER_MAINTENANCE').length ?? 0, color: 'bg-yellow-100 text-yellow-700' },
              { label: 'Retired/Disposed', count: data?.filter((a: any) => ['RETIRED','DISPOSED'].includes(a.status)).length ?? 0, color: 'bg-red-100 text-red-700' },
            ].map((s) => (
              <div key={s.label} className={`card p-4 text-center ${s.color}`}>
                <p className="text-2xl font-bold">{s.count}</p>
                <p className="text-sm font-medium mt-0.5">{s.label}</p>
              </div>
            ))}
          </div>
        </>
      )}
    </div>
  );
}
