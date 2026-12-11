import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { useAuthStore } from '../../store/auth.store';
import { useState } from 'react';
import {
  Users, Tag, MapPin, Shield, Loader2, Plus,
  UserX, UserCheck, X, AlertTriangle, CheckCircle,
} from 'lucide-react';
import { format } from 'date-fns';

type Tab = 'users' | 'categories' | 'locations';

// ─── Confirmation Dialog ──────────────────────────────────────────────────────
function ConfirmDialog({
  title, message, confirmLabel, confirmClass, onConfirm, onCancel, children,
}: {
  title: string;
  message: string;
  confirmLabel: string;
  confirmClass: string;
  onConfirm: () => void;
  onCancel: () => void;
  children?: React.ReactNode;
}) {
  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-md p-6">
        <div className="flex items-start gap-3 mb-4">
          <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-red-100">
            <AlertTriangle size={20} className="text-red-600" />
          </div>
          <div>
            <h3 className="text-base font-semibold text-gray-900">{title}</h3>
            <p className="text-sm text-gray-500 mt-1">{message}</p>
          </div>
        </div>
        {children}
        <div className="flex gap-3 justify-end mt-6">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button className={confirmClass} onClick={onConfirm}>{confirmLabel}</button>
        </div>
      </div>
    </div>
  );
}

// ─── Toast notification ───────────────────────────────────────────────────────
function Toast({ message, type }: { message: string; type: 'success' | 'error' }) {
  return (
    <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-lg px-4 py-3 shadow-lg text-sm font-medium text-white ${type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
      {type === 'success' ? <CheckCircle size={16} /> : <AlertTriangle size={16} />}
      {message}
    </div>
  );
}

// ─── Main AdminPage ───────────────────────────────────────────────────────────
export default function AdminPage() {
  const user = useAuthStore((s) => s.user);
  const [tab, setTab] = useState<Tab>('users');

  if (!user?.roles.includes('admin')) {
    return (
      <div className="p-10 text-center">
        <Shield size={40} className="mx-auto text-gray-300 mb-4" />
        <p className="text-gray-500 text-sm">You do not have permission to access this page.</p>
      </div>
    );
  }

  const tabs: { id: Tab; label: string; icon: React.ElementType }[] = [
    { id: 'users',      label: 'Users & Roles', icon: Users  },
    { id: 'categories', label: 'Categories',    icon: Tag    },
    { id: 'locations',  label: 'Locations',     icon: MapPin },
  ];

  return (
    <div className="space-y-6">
      <div>
        <h1>Administration</h1>
        <p className="text-sm text-gray-500 mt-1">Manage users, roles, categories and locations</p>
      </div>

      {/* Tab bar */}
      <div className="flex gap-1 border-b border-gray-200">
        {tabs.map(({ id, label, icon: Icon }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={`flex items-center gap-2 px-4 py-2.5 text-sm font-medium border-b-2 transition-colors -mb-px ${
              tab === id
                ? 'border-brand-600 text-brand-600'
                : 'border-transparent text-gray-500 hover:text-gray-700 hover:border-gray-300'
            }`}
          >
            <Icon size={15} /> {label}
          </button>
        ))}
      </div>

      {tab === 'users'      && <UsersTab currentUserId={user.id} />}
      {tab === 'categories' && <CategoriesTab />}
      {tab === 'locations'  && <LocationsTab />}
    </div>
  );
}

// ─── Users Tab ────────────────────────────────────────────────────────────────
function UsersTab({ currentUserId }: { currentUserId: string }) {
  const qc = useQueryClient();
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);
  const [suspendTarget, setSuspendTarget] = useState<any>(null);
  const [suspendReason, setSuspendReason] = useState('');
  const [roleTarget, setRoleTarget] = useState<any>(null);
  const [newRole, setNewRole] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [search, setSearch] = useState('');

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const { data, isLoading } = useQuery({
    queryKey: ['admin-users'],
    queryFn: () => apiClient.get('/users').then((r) => r.data),
  });

  const { data: roles } = useQuery({
    queryKey: ['roles'],
    queryFn: () => apiClient.get('/users/roles').then((r) => r.data),
  });

  const suspendMutation = useMutation({
    mutationFn: ({ userId, reason }: { userId: string; reason: string }) =>
      apiClient.patch(`/users/${userId}/suspend`, { reason }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      setSuspendTarget(null);
      setSuspendReason('');
      showToast(res.data?.message ?? 'Account suspended.', 'success');
    },
    onError: (err: any) => {
      setSuspendTarget(null);
      showToast(err.response?.data?.message ?? 'Suspension failed.', 'error');
    },
  });

  const reactivateMutation = useMutation({
    mutationFn: (userId: string) => apiClient.patch(`/users/${userId}/reactivate`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast(res.data?.message ?? 'Account reactivated.', 'success');
    },
    onError: (err: any) => {
      showToast(err.response?.data?.message ?? 'Reactivation failed.', 'error');
    },
  });

  const assignRoleMutation = useMutation({
    mutationFn: ({ userId, roleName }: { userId: string; roleName: string }) =>
      apiClient.post(`/users/${userId}/roles`, { roleName }),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      setRoleTarget(null);
      setNewRole('');
      showToast(res.data?.message ?? 'Role assigned.', 'success');
    },
    onError: (err: any) => {
      showToast(err.response?.data?.message ?? 'Role assignment failed.', 'error');
    },
  });

  const removeRoleMutation = useMutation({
    mutationFn: ({ userId, roleName }: { userId: string; roleName: string }) =>
      apiClient.delete(`/users/${userId}/roles/${roleName}`),
    onSuccess: (res) => {
      qc.invalidateQueries({ queryKey: ['admin-users'] });
      showToast(res.data?.message ?? 'Role removed.', 'success');
    },
    onError: (err: any) => {
      showToast(err.response?.data?.message ?? 'Failed to remove role.', 'error');
    },
  });

  const filtered = (data ?? []).filter((u: any) => {
    const matchStatus = !statusFilter || u.accountStatus === statusFilter;
    const matchSearch = !search ||
      u.fullName.toLowerCase().includes(search.toLowerCase()) ||
      u.universityId.toLowerCase().includes(search.toLowerCase());
    return matchStatus && matchSearch;
  });

  return (
    <div className="space-y-4">
      {/* Filters */}
      <div className="flex flex-wrap gap-3 items-center">
        <input
          type="search"
          placeholder="Search by name or ID…"
          className="form-input w-64"
          value={search}
          onChange={(e) => setSearch(e.target.value)}
        />
        <select className="form-input w-auto" value={statusFilter} onChange={(e) => setStatusFilter(e.target.value)}>
          <option value="">All statuses</option>
          <option value="ACTIVE">Active</option>
          <option value="PENDING_VERIFICATION">Pending</option>
          <option value="SUSPENDED">Suspended</option>
          <option value="DEACTIVATED">Deactivated</option>
        </select>
        <span className="text-sm text-gray-500">{filtered.length} user{filtered.length !== 1 ? 's' : ''}</span>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-10 text-center text-gray-400">Loading users…</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">University ID</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Roles</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">Joined</th>
                <th className="px-6 py-3" />
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {filtered.map((u: any) => (
                <tr key={u.id} className="hover:bg-gray-50 transition-colors">
                  <td className="px-6 py-4">
                    <p className="font-medium text-gray-900">{u.fullName}</p>
                    <p className="text-xs text-gray-400">{u.userType}</p>
                  </td>
                  <td className="px-6 py-4 text-gray-500 hidden sm:table-cell font-mono text-xs">{u.universityId}</td>
                  <td className="px-6 py-4">
                    <div className="flex flex-wrap gap-1">
                      {(u.roles ?? []).map((r: string) => (
                        <span key={r} className="inline-flex items-center gap-1 badge badge-blue group">
                          {r}
                          {u.id !== currentUserId && (
                            <button
                              className="hidden group-hover:inline-flex text-blue-500 hover:text-red-500 ml-0.5"
                              onClick={() => removeRoleMutation.mutate({ userId: u.id, roleName: r })}
                              title={`Remove ${r} role`}
                            >
                              <X size={10} />
                            </button>
                          )}
                        </span>
                      ))}
                      {u.id !== currentUserId && (
                        <button
                          className="badge badge-gray hover:badge-blue cursor-pointer"
                          onClick={() => { setRoleTarget(u); setNewRole(''); }}
                          title="Add role"
                        >
                          <Plus size={10} />
                        </button>
                      )}
                    </div>
                  </td>
                  <td className="px-6 py-4">
                    <span className={`badge ${
                      u.accountStatus === 'ACTIVE' ? 'badge-green' :
                      u.accountStatus === 'SUSPENDED' ? 'badge-red' :
                      u.accountStatus === 'PENDING_VERIFICATION' ? 'badge-yellow' : 'badge-gray'
                    }`}>
                      {u.accountStatus?.replace('_', ' ')}
                    </span>
                  </td>
                  <td className="px-6 py-4 text-xs text-gray-400 hidden lg:table-cell">
                    {format(new Date(u.createdAt), 'dd MMM yyyy')}
                  </td>
                  <td className="px-6 py-4 text-right">
                    {u.id !== currentUserId && u.accountStatus === 'ACTIVE' && (
                      <button
                        className="inline-flex items-center gap-1 text-xs text-red-600 hover:text-red-800 font-medium"
                        onClick={() => { setSuspendTarget(u); setSuspendReason(''); }}
                      >
                        <UserX size={13} /> Suspend
                      </button>
                    )}
                    {u.id !== currentUserId && u.accountStatus === 'SUSPENDED' && (
                      <button
                        className="inline-flex items-center gap-1 text-xs text-green-600 hover:text-green-800 font-medium"
                        onClick={() => reactivateMutation.mutate(u.id)}
                        disabled={reactivateMutation.isPending}
                      >
                        <UserCheck size={13} /> Reactivate
                      </button>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>

      {/* Suspend confirmation dialog */}
      {suspendTarget && (
        <ConfirmDialog
          title={`Suspend ${suspendTarget.fullName}?`}
          message="This will prevent the user from logging in. You can reactivate the account later."
          confirmLabel={suspendMutation.isPending ? 'Suspending…' : 'Confirm Suspension'}
          confirmClass="btn-danger"
          onConfirm={() => {
            if (!suspendReason.trim()) return;
            suspendMutation.mutate({ userId: suspendTarget.id, reason: suspendReason });
          }}
          onCancel={() => { setSuspendTarget(null); setSuspendReason(''); }}
        >
          <div className="mt-3">
            <label className="form-label">Reason for suspension *</label>
            <textarea
              rows={3}
              className="form-input resize-none"
              placeholder="Required: explain why this account is being suspended…"
              value={suspendReason}
              onChange={(e) => setSuspendReason(e.target.value)}
            />
            {!suspendReason.trim() && (
              <p className="text-xs text-red-500 mt-1">A reason is required.</p>
            )}
          </div>
        </ConfirmDialog>
      )}

      {/* Role assignment dialog */}
      {roleTarget && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
          <div className="bg-white rounded-xl shadow-xl w-full max-w-sm p-6">
            <h3 className="text-base font-semibold text-gray-900 mb-4">
              Assign role to {roleTarget.fullName}
            </h3>
            <div className="mb-4">
              <label className="form-label">Select role</label>
              <select
                className="form-input"
                value={newRole}
                onChange={(e) => setNewRole(e.target.value)}
              >
                <option value="">Choose a role…</option>
                {(roles ?? [])
                  .filter((r: any) => !(roleTarget.roles ?? []).includes(r.name))
                  .map((r: any) => (
                    <option key={r.id} value={r.name}>{r.name}</option>
                  ))}
              </select>
            </div>
            <div className="flex gap-3 justify-end">
              <button className="btn-secondary" onClick={() => { setRoleTarget(null); setNewRole(''); }}>
                Cancel
              </button>
              <button
                className="btn-primary"
                disabled={!newRole || assignRoleMutation.isPending}
                onClick={() => assignRoleMutation.mutate({ userId: roleTarget.id, roleName: newRole })}
              >
                {assignRoleMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Assign Role'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast */}
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}

// ─── Categories Tab ───────────────────────────────────────────────────────────
function CategoriesTab() {
  const qc = useQueryClient();
  const [name, setName] = useState('');
  const [unit, setUnit] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.get('/categories').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post('/categories', { name, responsibleUnit: unit }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['categories'] });
      setName('');
      setUnit('');
      setToast({ msg: `Category "${name}" created.`, type: 'success' });
      setTimeout(() => setToast(null), 3000);
    },
    onError: (err: any) => {
      setToast({ msg: err.response?.data?.message ?? 'Failed to create category.', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    },
  });

  return (
    <div className="space-y-4">
      <div className="card p-5 flex flex-wrap gap-3 items-end">
        <div>
          <label className="form-label">Category name *</label>
          <input
            type="text"
            className="form-input"
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="e.g. Electrical"
          />
        </div>
        <div>
          <label className="form-label">Responsible unit</label>
          <input
            type="text"
            className="form-input"
            value={unit}
            onChange={(e) => setUnit(e.target.value)}
            placeholder="e.g. Facilities"
          />
        </div>
        <button
          className="btn-primary"
          disabled={!name.trim() || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          {createMutation.isPending && <Loader2 size={14} className="animate-spin" />}
          <Plus size={14} /> Add Category
        </button>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading…</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Name</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden sm:table-cell">Responsible Unit</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Default Priority</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Active</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(data ?? []).map((c: any) => (
                <tr key={c.id} className="hover:bg-gray-50">
                  <td className="px-6 py-3 font-medium text-gray-900">{c.name}</td>
                  <td className="px-6 py-3 text-gray-600 hidden sm:table-cell">{c.responsibleUnit ?? '—'}</td>
                  <td className="px-6 py-3">
                    <span className={`badge ${c.defaultPriority === 'HIGH' || c.defaultPriority === 'CRITICAL' ? 'badge-red' : c.defaultPriority === 'MEDIUM' ? 'badge-yellow' : 'badge-gray'}`}>
                      {c.defaultPriority}
                    </span>
                  </td>
                  <td className="px-6 py-3">
                    <span className={`badge ${c.isActive ? 'badge-green' : 'badge-gray'}`}>
                      {c.isActive ? 'Active' : 'Inactive'}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}

// ─── Locations Tab ────────────────────────────────────────────────────────────
function LocationsTab() {
  const qc = useQueryClient();
  const [campus, setCampus] = useState('Main Campus');
  const [building, setBuilding] = useState('');
  const [room, setRoom] = useState('');
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const { data, isLoading } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiClient.get('/locations').then((r) => r.data),
  });

  const createMutation = useMutation({
    mutationFn: () => apiClient.post('/locations', { campus, building, room }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['locations'] });
      setBuilding('');
      setRoom('');
      setToast({ msg: 'Location added.', type: 'success' });
      setTimeout(() => setToast(null), 3000);
    },
    onError: (err: any) => {
      setToast({ msg: err.response?.data?.message ?? 'Failed to add location.', type: 'error' });
      setTimeout(() => setToast(null), 3000);
    },
  });

  return (
    <div className="space-y-4">
      <div className="card p-5 flex flex-wrap gap-3 items-end">
        <div>
          <label className="form-label">Campus</label>
          <input
            type="text"
            className="form-input"
            value={campus}
            onChange={(e) => setCampus(e.target.value)}
            placeholder="Main Campus"
          />
        </div>
        <div>
          <label className="form-label">Building *</label>
          <input
            type="text"
            className="form-input"
            value={building}
            onChange={(e) => setBuilding(e.target.value)}
            placeholder="e.g. Engineering Block"
          />
        </div>
        <div>
          <label className="form-label">Room</label>
          <input
            type="text"
            className="form-input"
            value={room}
            onChange={(e) => setRoom(e.target.value)}
            placeholder="e.g. Lab 101"
          />
        </div>
        <button
          className="btn-primary"
          disabled={!campus.trim() || !building.trim() || createMutation.isPending}
          onClick={() => createMutation.mutate()}
        >
          {createMutation.isPending && <Loader2 size={14} className="animate-spin" />}
          <Plus size={14} /> Add Location
        </button>
      </div>

      <div className="card overflow-hidden">
        {isLoading ? (
          <div className="p-8 text-center text-gray-400">Loading…</div>
        ) : (
          <table className="w-full text-sm">
            <thead>
              <tr className="bg-gray-50 border-b border-gray-100">
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Campus</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Building</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Floor</th>
                <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Room</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-gray-50">
              {(data ?? []).map((l: any) => (
                <tr key={l.id} className="hover:bg-gray-50">
                  <td className="px-6 py-3 text-gray-700">{l.campus}</td>
                  <td className="px-6 py-3 font-medium text-gray-900">{l.building ?? '—'}</td>
                  <td className="px-6 py-3 text-gray-500 hidden md:table-cell">{l.floor ?? '—'}</td>
                  <td className="px-6 py-3 text-gray-500">{l.room ?? '—'}</td>
                </tr>
              ))}
            </tbody>
          </table>
        )}
      </div>
      {toast && <Toast message={toast.msg} type={toast.type} />}
    </div>
  );
}
