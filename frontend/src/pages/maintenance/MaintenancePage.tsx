import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';
import {
  CheckCircle2, Clock, AlertCircle, Wrench, RefreshCw,
  Calendar, Plus, X, Loader2, CheckCircle,
} from 'lucide-react';
import { useState } from 'react';
import { useAuthStore } from '../../store/auth.store';
import clsx from 'clsx';

const STATUS_CONFIG: Record<string, { icon: React.ElementType; badge: string; color: string }> = {
  SCHEDULED:   { icon: Clock,        badge: 'badge-blue',   color: 'text-blue-500'   },
  IN_PROGRESS: { icon: Clock,        badge: 'badge-yellow', color: 'text-yellow-500' },
  COMPLETED:   { icon: CheckCircle2, badge: 'badge-green',  color: 'text-green-500'  },
  OVERDUE:     { icon: AlertCircle,  badge: 'badge-red',    color: 'text-red-500'    },
  CANCELLED:   { icon: Clock,        badge: 'badge-gray',   color: 'text-gray-400'   },
};

// ─── Completion Dialog ────────────────────────────────────────────────────────
function CompleteTaskDialog({
  task,
  onConfirm,
  onCancel,
  isPending,
}: {
  task: any;
  onConfirm: (notes: string, checklist: Record<string, boolean>) => void;
  onCancel: () => void;
  isPending: boolean;
}) {
  const [notes, setNotes] = useState('');
  const checklist: { item: string; required: boolean }[] = (() => {
    try { return JSON.parse(task.plan?.checklist ?? task.checklist ?? '[]'); } catch { return []; }
  })();
  const [checks, setChecks] = useState<Record<string, boolean>>(
    Object.fromEntries(checklist.map((c) => [c.item, false]))
  );

  const requiredDone = checklist.filter((c) => c.required).every((c) => checks[c.item]);

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-lg p-6 max-h-screen overflow-y-auto">
        <div className="flex items-center justify-between mb-4">
          <h3 className="text-base font-semibold">Complete: {task.title}</h3>
          <button onClick={onCancel} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        {checklist.length > 0 && (
          <div className="mb-4">
            <p className="text-sm font-medium text-gray-700 mb-2">Checklist</p>
            <div className="space-y-2">
              {checklist.map((c) => (
                <label key={c.item} className="flex items-start gap-2 cursor-pointer">
                  <input
                    type="checkbox"
                    className="mt-0.5 shrink-0"
                    checked={checks[c.item] ?? false}
                    onChange={(e) => setChecks({ ...checks, [c.item]: e.target.checked })}
                  />
                  <span className="text-sm text-gray-700">
                    {c.item}
                    {c.required && <span className="text-red-500 ml-1">*</span>}
                  </span>
                </label>
              ))}
              {checklist.some((c) => c.required) && (
                <p className="text-xs text-gray-400">* Required items must be checked to complete.</p>
              )}
            </div>
          </div>
        )}

        <div className="mb-5">
          <label className="form-label">Completion notes *</label>
          <textarea
            rows={3}
            className="form-input resize-none"
            placeholder="Describe the work performed, any faults found, parts used…"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
          />
        </div>

        <div className="flex gap-3 justify-end">
          <button className="btn-secondary" onClick={onCancel}>Cancel</button>
          <button
            className="btn-primary"
            disabled={!notes.trim() || !requiredDone || isPending}
            onClick={() => onConfirm(notes, checks)}
          >
            {isPending ? <Loader2 size={14} className="animate-spin" /> : <CheckCircle size={14} />}
            Mark Complete
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── New Plan Form ────────────────────────────────────────────────────────────
function NewPlanForm({ onClose }: { onClose: () => void }) {
  const qc = useQueryClient();
  const [form, setForm] = useState({
    assetId: '', title: '', description: '', frequency: 'MONTHLY',
    responsibleTeam: '', assignedToId: '',
  });
  const [checklistItems, setChecklistItems] = useState<string[]>(['']);
  const [error, setError] = useState('');

  const { data: assets } = useQuery({
    queryKey: ['assets'],
    queryFn: () => apiClient.get('/assets').then((r) => r.data),
  });

  const { data: staff } = useQuery({
    queryKey: ['staff-users'],
    queryFn: () => apiClient.get('/users', { params: { status: 'ACTIVE' } }).then((r) => r.data),
  });

  const techStaff = (staff ?? []).filter((u: any) =>
    u.roles?.some((r: string) => ['technician','supervisor','admin'].includes(r))
  );

  const createMutation = useMutation({
    mutationFn: (data: any) => apiClient.post('/maintenance/plans', data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['maintenance-plans'] });
      qc.invalidateQueries({ queryKey: ['maintenance-tasks'] });
      onClose();
    },
    onError: (err: any) => setError(err.response?.data?.message ?? 'Failed to create plan.'),
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  const handleSubmit = () => {
    if (!form.assetId || !form.title) { setError('Asset and title are required.'); return; }
    const checklist = checklistItems
      .filter((s) => s.trim())
      .map((item) => ({ item: item.trim(), required: true }));

    createMutation.mutate({
      assetId: form.assetId,
      title: form.title,
      description: form.description || undefined,
      frequency: form.frequency,
      responsibleTeam: form.responsibleTeam || undefined,
      assignedToId: form.assignedToId || undefined,
      checklist: checklist.length > 0 ? checklist : undefined,
    });
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/40">
      <div className="bg-white rounded-xl shadow-xl w-full max-w-2xl p-6 max-h-screen overflow-y-auto">
        <div className="flex items-center justify-between mb-5">
          <h3 className="text-base font-semibold">Create Maintenance Plan</h3>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600"><X size={18} /></button>
        </div>

        {error && (
          <div className="mb-4 p-3 bg-red-50 border border-red-200 rounded-lg text-sm text-red-700">{error}</div>
        )}

        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="sm:col-span-2">
            <label className="form-label">Asset *</label>
            <select className="form-input" value={form.assetId} onChange={(e) => set('assetId', e.target.value)}>
              <option value="">Select an asset…</option>
              {(assets ?? []).map((a: any) => (
                <option key={a.id} value={a.id}>{a.name} ({a.assetTag})</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">Plan Title *</label>
            <input type="text" className="form-input" value={form.title} onChange={(e) => set('title', e.target.value)} placeholder="e.g. Monthly Server Health Check" />
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">Description</label>
            <textarea rows={2} className="form-input resize-none" value={form.description} onChange={(e) => set('description', e.target.value)} placeholder="What does this plan cover?" />
          </div>
          <div>
            <label className="form-label">Frequency *</label>
            <select className="form-input" value={form.frequency} onChange={(e) => set('frequency', e.target.value)}>
              {['DAILY','WEEKLY','MONTHLY','QUARTERLY','BIANNUAL','ANNUAL'].map((f) => (
                <option key={f} value={f}>{f}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="form-label">Responsible Team</label>
            <input type="text" className="form-input" value={form.responsibleTeam} onChange={(e) => set('responsibleTeam', e.target.value)} placeholder="e.g. ICT Department" />
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">Assign First Task To</label>
            <select className="form-input" value={form.assignedToId} onChange={(e) => set('assignedToId', e.target.value)}>
              <option value="">Unassigned</option>
              {techStaff.map((u: any) => (
                <option key={u.id} value={u.id}>{u.fullName} ({u.roles?.join(', ')})</option>
              ))}
            </select>
          </div>
          <div className="sm:col-span-2">
            <label className="form-label">Checklist Items</label>
            <div className="space-y-2">
              {checklistItems.map((item, i) => (
                <div key={i} className="flex gap-2">
                  <input
                    type="text"
                    className="form-input flex-1"
                    value={item}
                    onChange={(e) => {
                      const next = [...checklistItems];
                      next[i] = e.target.value;
                      setChecklistItems(next);
                    }}
                    placeholder={`Step ${i + 1}…`}
                  />
                  {checklistItems.length > 1 && (
                    <button
                      className="text-gray-400 hover:text-red-500"
                      onClick={() => setChecklistItems(checklistItems.filter((_, j) => j !== i))}
                    >
                      <X size={16} />
                    </button>
                  )}
                </div>
              ))}
              <button
                className="btn-secondary text-xs py-1"
                onClick={() => setChecklistItems([...checklistItems, ''])}
              >
                <Plus size={12} /> Add step
              </button>
            </div>
          </div>
        </div>

        <div className="flex gap-3 justify-end mt-6">
          <button className="btn-secondary" onClick={onClose}>Cancel</button>
          <button
            className="btn-primary"
            onClick={handleSubmit}
            disabled={createMutation.isPending}
          >
            {createMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : <Plus size={14} />}
            Create Plan
          </button>
        </div>
      </div>
    </div>
  );
}

// ─── Main Page ────────────────────────────────────────────────────────────────
export default function MaintenancePage() {
  const qc = useQueryClient();
  const user = useAuthStore((s) => s.user);
  const canManage = user?.roles.some((r) => ['technician','supervisor','admin'].includes(r));

  const [tab, setTab] = useState<'tasks' | 'plans'>('tasks');
  const [statusFilter, setStatusFilter] = useState('');
  const [completeTarget, setCompleteTarget] = useState<any>(null);
  const [showNewPlan, setShowNewPlan] = useState(false);
  const [toast, setToast] = useState<{ msg: string; type: 'success' | 'error' } | null>(null);

  const showToast = (msg: string, type: 'success' | 'error') => {
    setToast({ msg, type });
    setTimeout(() => setToast(null), 3500);
  };

  const { data: tasks, isLoading: tasksLoading } = useQuery({
    queryKey: ['maintenance-tasks'],
    queryFn: () => apiClient.get('/maintenance/tasks').then((r) => r.data),
  });

  const { data: plans, isLoading: plansLoading } = useQuery({
    queryKey: ['maintenance-plans'],
    queryFn: () => apiClient.get('/maintenance/plans').then((r) => r.data),
  });

  const completeMutation = useMutation({
    mutationFn: ({ taskId, notes, checklist }: { taskId: string; notes: string; checklist: Record<string, boolean> }) =>
      apiClient.patch(`/maintenance/tasks/${taskId}/complete`, {
        notes,
        checklistResults: checklist,
      }),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['maintenance-tasks'] });
      setCompleteTarget(null);
      showToast('Task marked as completed. Next task scheduled.', 'success');
    },
    onError: (err: any) => {
      setCompleteTarget(null);
      showToast(err.response?.data?.message ?? 'Failed to complete task.', 'error');
    },
  });

  const filteredTasks = (tasks ?? []).filter((t: any) =>
    !statusFilter || t.status === statusFilter
  );

  const overdue  = (tasks ?? []).filter((t: any) => t.status === 'OVERDUE').length;
  const scheduled = (tasks ?? []).filter((t: any) => t.status === 'SCHEDULED').length;
  const completed = (tasks ?? []).filter((t: any) => t.status === 'COMPLETED').length;
  const total   = (tasks ?? []).length;

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex items-center justify-between">
        <div>
          <h1>Preventive Maintenance</h1>
          <p className="text-sm text-gray-500 mt-1">Scheduled plans and tasks</p>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={() => qc.invalidateQueries()} className="btn-secondary"><RefreshCw size={15} /></button>
          {canManage && (
            <button className="btn-primary" onClick={() => setShowNewPlan(true)}>
              <Plus size={16} /> New Plan
            </button>
          )}
        </div>
      </div>

      {/* Stats */}
      <div className="grid grid-cols-2 gap-4 sm:grid-cols-4">
        {[
          { label: 'Total Tasks',  count: total,     color: 'bg-gray-50 border-gray-200',   text: 'text-gray-700' },
          { label: 'Scheduled',    count: scheduled,  color: 'bg-blue-50 border-blue-200',   text: 'text-blue-700' },
          { label: 'Overdue',      count: overdue,    color: 'bg-red-50 border-red-200',     text: 'text-red-700' },
          { label: 'Completed',    count: completed,  color: 'bg-green-50 border-green-200', text: 'text-green-700' },
        ].map((s) => (
          <div key={s.label} className={`card p-4 border ${s.color}`}>
            <p className={`text-2xl font-bold ${s.text}`}>{s.count}</p>
            <p className={`text-sm font-medium ${s.text} mt-0.5`}>{s.label}</p>
          </div>
        ))}
      </div>

      {/* Tabs */}
      <div className="flex gap-1 bg-gray-100 p-1 rounded-lg w-fit">
        {[
          { id: 'tasks' as const, label: 'Tasks', icon: Clock, count: total },
          { id: 'plans' as const, label: 'Plans', icon: Wrench, count: (plans ?? []).length },
        ].map(({ id, label, icon: Icon, count }) => (
          <button
            key={id}
            onClick={() => setTab(id)}
            className={clsx('flex items-center gap-2 px-4 py-2 rounded-md text-sm font-medium transition-colors',
              tab === id ? 'bg-white text-gray-900 shadow-sm' : 'text-gray-600 hover:text-gray-900'
            )}
          >
            <Icon size={15} /> {label} {count > 0 && <span className="text-xs text-gray-400">({count})</span>}
          </button>
        ))}
      </div>

      {/* ── Tasks Tab ── */}
      {tab === 'tasks' && (
        <>
          <div className="flex gap-2 flex-wrap">
            {['', 'SCHEDULED', 'IN_PROGRESS', 'OVERDUE', 'COMPLETED', 'CANCELLED'].map((s) => (
              <button
                key={s}
                onClick={() => setStatusFilter(s)}
                className={clsx('px-3 py-1.5 rounded-full text-xs font-medium transition-colors',
                  statusFilter === s ? 'bg-brand-600 text-white' : 'bg-white border border-gray-200 text-gray-600 hover:bg-gray-50'
                )}
              >
                {s === '' ? 'All' : s.replace('_', ' ')}
              </button>
            ))}
          </div>

          <div className="card overflow-hidden">
            {tasksLoading ? (
              <div className="p-12 text-center text-gray-400"><RefreshCw size={24} className="animate-spin mx-auto mb-3" />Loading…</div>
            ) : filteredTasks.length === 0 ? (
              <div className="p-12 text-center text-gray-400">
                <Wrench size={28} className="mx-auto mb-3 text-gray-300" />No tasks found.
              </div>
            ) : (
              <table className="w-full text-sm">
                <thead>
                  <tr className="bg-gray-50 border-b border-gray-100">
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Task</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Plan</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">Assigned To</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Due</th>
                    <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Status</th>
                    <th className="px-6 py-3" />
                  </tr>
                </thead>
                <tbody className="divide-y divide-gray-50">
                  {filteredTasks.map((task: any) => {
                    const cfg = STATUS_CONFIG[task.status] ?? STATUS_CONFIG['SCHEDULED'];
                    const Icon = cfg.icon;
                    const isOverdue = task.status === 'OVERDUE';
                    return (
                      <tr key={task.id} className={clsx('hover:bg-gray-50 transition-colors', isOverdue && 'bg-red-50')}>
                        <td className="px-6 py-4">
                          <p className="font-medium text-gray-900">{task.title}</p>
                          {task.description && <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{task.description}</p>}
                        </td>
                        <td className="px-6 py-4 text-xs text-gray-600 hidden md:table-cell">{task.plan?.title ?? '—'}</td>
                        <td className="px-6 py-4 text-xs text-gray-600 hidden lg:table-cell">
                          {task.assignedTo?.fullName ?? <span className="text-gray-400">Unassigned</span>}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5 text-xs">
                            <Calendar size={12} className={isOverdue ? 'text-red-500' : 'text-gray-400'} />
                            <span className={isOverdue ? 'text-red-600 font-medium' : 'text-gray-600'}>
                              {format(new Date(task.dueAt), 'dd MMM yyyy')}
                            </span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-1.5">
                            <Icon size={14} className={cfg.color} />
                            <span className={`text-xs font-medium ${cfg.color}`}>{task.status.replace('_', ' ')}</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-right">
                          {canManage && ['SCHEDULED','IN_PROGRESS','OVERDUE'].includes(task.status) && (
                            <button
                              className="btn-secondary text-xs py-1 px-3"
                              onClick={() => setCompleteTarget(task)}
                            >
                              ✓ Complete
                            </button>
                          )}
                          {task.status === 'COMPLETED' && (
                            <span className="text-xs text-green-600 flex items-center gap-1 justify-end">
                              <CheckCircle size={13} /> Done
                            </span>
                          )}
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            )}
          </div>
        </>
      )}

      {/* ── Plans Tab ── */}
      {tab === 'plans' && (
        <div className="card overflow-hidden">
          {plansLoading ? (
            <div className="p-12 text-center text-gray-400"><RefreshCw size={24} className="animate-spin mx-auto mb-3" />Loading…</div>
          ) : !(plans ?? []).length ? (
            <div className="p-12 text-center text-gray-400">
              <Calendar size={28} className="mx-auto mb-3 text-gray-300" />
              No maintenance plans yet.
              {canManage && (
                <div className="mt-4">
                  <button className="btn-primary inline-flex" onClick={() => setShowNewPlan(true)}>
                    <Plus size={14} /> Create First Plan
                  </button>
                </div>
              )}
            </div>
          ) : (
            <table className="w-full text-sm">
              <thead>
                <tr className="bg-gray-50 border-b border-gray-100">
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Plan</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden md:table-cell">Asset</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Frequency</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">Team</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase hidden lg:table-cell">Next Due</th>
                  <th className="px-6 py-3 text-left text-xs font-medium text-gray-500 uppercase">Tasks</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-gray-50">
                {(plans ?? []).map((plan: any) => (
                  <tr key={plan.id} className="hover:bg-gray-50 transition-colors">
                    <td className="px-6 py-4">
                      <p className="font-medium text-gray-900">{plan.title}</p>
                      {plan.description && <p className="text-xs text-gray-400 mt-0.5 truncate max-w-xs">{plan.description}</p>}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600 hidden md:table-cell">
                      {plan.asset?.name ?? '—'}
                      {plan.asset?.assetTag && <p className="text-gray-400 font-mono">{plan.asset.assetTag}</p>}
                    </td>
                    <td className="px-6 py-4"><span className="badge badge-blue">{plan.frequency}</span></td>
                    <td className="px-6 py-4 text-xs text-gray-600 hidden lg:table-cell">{plan.responsibleTeam ?? '—'}</td>
                    <td className="px-6 py-4 text-xs text-gray-600 hidden lg:table-cell">
                      {plan.nextDueAt ? format(new Date(plan.nextDueAt), 'dd MMM yyyy') : '—'}
                    </td>
                    <td className="px-6 py-4 text-xs text-gray-600">
                      {plan._count?.tasks ?? 0} task{plan._count?.tasks !== 1 ? 's' : ''}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      )}

      {/* Dialogs */}
      {completeTarget && (
        <CompleteTaskDialog
          task={completeTarget}
          isPending={completeMutation.isPending}
          onConfirm={(notes, checklist) =>
            completeMutation.mutate({ taskId: completeTarget.id, notes, checklist })
          }
          onCancel={() => setCompleteTarget(null)}
        />
      )}
      {showNewPlan && <NewPlanForm onClose={() => setShowNewPlan(false)} />}

      {/* Toast */}
      {toast && (
        <div className={`fixed bottom-6 right-6 z-50 flex items-center gap-2 rounded-lg px-4 py-3 shadow-lg text-sm font-medium text-white ${toast.type === 'success' ? 'bg-green-600' : 'bg-red-600'}`}>
          {toast.type === 'success' ? <CheckCircle size={16} /> : <AlertCircle size={16} />}
          {toast.msg}
        </div>
      )}
    </div>
  );
}
