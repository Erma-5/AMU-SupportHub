import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { useState } from 'react';
import {
  ArrowLeft, Loader2, Star, Clock, CheckCircle,
  User, AlertTriangle, MessageSquare, RefreshCw,
} from 'lucide-react';
import { requestsApi } from '../../api/requests.api';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';
import clsx from 'clsx';

const STATUS_OPTIONS = [
  'SUBMITTED','UNDER_REVIEW','ASSIGNED','IN_PROGRESS','WAITING','RESOLVED','CLOSED','REOPENED',
];
const STATUS_BADGE: Record<string, string> = {
  SUBMITTED: 'badge-gray', UNDER_REVIEW: 'badge-yellow', ASSIGNED: 'badge-blue',
  IN_PROGRESS: 'badge-blue', WAITING: 'badge-yellow', RESOLVED: 'badge-green',
  CLOSED: 'badge-gray', REOPENED: 'badge-red',
};
const PRIORITY_BADGE: Record<string, string> = {
  LOW: 'badge-gray', MEDIUM: 'badge-blue', HIGH: 'badge-yellow', CRITICAL: 'badge-red',
};
const EVENT_ICON: Record<string, React.ReactNode> = {
  CREATED:       <Clock size={14} className="text-gray-400" />,
  STATUS_CHANGE: <RefreshCw size={14} className="text-blue-500" />,
  ASSIGNED:      <User size={14} className="text-purple-500" />,
  COMMENT:       <MessageSquare size={14} className="text-gray-500" />,
  RESOLVED:      <CheckCircle size={14} className="text-green-500" />,
};

export default function RequestDetailPage() {
  const { id } = useParams<{ id: string }>();
  const user = useAuthStore((s) => s.user);
  const qc = useQueryClient();

  const isStaff = user?.roles.some((r) =>
    ['service_desk','technician','supervisor','admin'].includes(r)
  );
  const canAssign = user?.roles.some((r) =>
    ['service_desk','supervisor','admin'].includes(r)
  );

  const [note, setNote] = useState('');
  const [assignId, setAssignId] = useState('');
  const [rating, setRating] = useState(0);
  const [showAssign, setShowAssign] = useState(false);

  // ── Data ──────────────────────────────────────────────────────────────────

  const { data: request, isLoading, error } = useQuery({
    queryKey: ['request', id],
    queryFn: () => requestsApi.getById(id!),
    enabled: !!id,
  });

  const { data: duplicates } = useQuery({
    queryKey: ['duplicates', id],
    queryFn: () => requestsApi.getDuplicates(id!),
    enabled: !!id && !!isStaff,
  });

  const { data: classification } = useQuery({
    queryKey: ['classification', id],
    queryFn: () => apiClient.get(`/requests/${id}/classification`).then((r) => r.data),
    enabled: !!id,
  });

  const { data: staffList } = useQuery({
    queryKey: ['staff-users'],
    queryFn: () => apiClient.get('/users', { params: { status: 'ACTIVE' } }).then((r) => r.data),
    enabled: !!canAssign,
  });

  // ── Mutations ─────────────────────────────────────────────────────────────

  const updateMutation = useMutation({
    mutationFn: (data: any) => requestsApi.update(id!, data),
    onSuccess: () => {
      qc.invalidateQueries({ queryKey: ['request', id] });
      setNote('');
      setAssignId('');
      setShowAssign(false);
    },
  });

  const feedbackMutation = useMutation({
    mutationFn: () => requestsApi.submitFeedback(id!, rating, ''),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['request', id] }),
  });

  const confirmDuplicate = useMutation({
    mutationFn: (dupId: string) => requestsApi.confirmDuplicate(id!, dupId),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['duplicates', id] }),
  });

  // ── Guards ────────────────────────────────────────────────────────────────

  if (isLoading) return (
    <div className="flex items-center justify-center p-16 text-gray-400">
      <Loader2 size={24} className="animate-spin mr-2" /> Loading request…
    </div>
  );

  if (error || !request) return (
    <div className="p-10 text-center">
      <AlertTriangle size={32} className="mx-auto text-red-300 mb-3" />
      <p className="text-red-500 font-medium">Request not found.</p>
      <Link to="/requests" className="btn-secondary mt-4 inline-flex">← Back to requests</Link>
    </div>
  );

  const canFeedback =
    request.reporterId === user?.id &&
    ['RESOLVED','CLOSED'].includes(request.status) &&
    !(request as any).feedback;

  const eligibleStaff = (staffList ?? []).filter((u: any) =>
    u.roles?.some((r: string) => ['technician','service_desk','supervisor'].includes(r))
  );

  return (
    <div className="space-y-6">
      {/* Back link */}
      <Link to="/requests" className="inline-flex items-center gap-1.5 text-sm text-gray-500 hover:text-gray-700 font-medium">
        <ArrowLeft size={14} /> Back to requests
      </Link>

      {/* Main request card */}
      <div className="grid grid-cols-1 gap-6 xl:grid-cols-3">

        {/* Left — 2/3 */}
        <div className="xl:col-span-2 space-y-6">

          {/* Header card */}
          <div className="card p-6">
            <div className="flex items-start justify-between gap-4 mb-4 flex-wrap">
              <div className="min-w-0">
                <h1 className="text-lg font-semibold text-gray-900">{request.title}</h1>
                <p className="text-sm text-gray-400 font-mono mt-0.5">{request.requestNumber}</p>
              </div>
              <div className="flex items-center gap-2 shrink-0">
                <span className={PRIORITY_BADGE[request.priority] ?? 'badge-gray'}>{request.priority}</span>
                <span className={STATUS_BADGE[request.status] ?? 'badge-gray'}>
                  {request.status?.replace('_', ' ')}
                </span>
              </div>
            </div>

            <p className="text-sm text-gray-700 leading-relaxed whitespace-pre-line mb-5">
              {request.description}
            </p>

            <dl className="grid grid-cols-2 gap-x-8 gap-y-3 text-sm sm:grid-cols-4">
              <div>
                <dt className="text-xs text-gray-400 mb-0.5">Category</dt>
                <dd className="font-medium text-gray-800">{(request as any).category?.name ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 mb-0.5">Location</dt>
                <dd className="font-medium text-gray-800">
                  {[(request as any).location?.building, (request as any).location?.room].filter(Boolean).join(' — ') || '—'}
                </dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 mb-0.5">Reporter</dt>
                <dd className="font-medium text-gray-800">{(request as any).reporter?.fullName ?? '—'}</dd>
              </div>
              <div>
                <dt className="text-xs text-gray-400 mb-0.5">Submitted</dt>
                <dd className="font-medium text-gray-800">{format(new Date(request.createdAt), 'dd MMM yyyy HH:mm')}</dd>
              </div>
              {(request as any).assignedTo && (
                <div>
                  <dt className="text-xs text-gray-400 mb-0.5">Assigned To</dt>
                  <dd className="font-medium text-gray-800">{(request as any).assignedTo.fullName}</dd>
                </div>
              )}
              {request.resolvedAt && (
                <div>
                  <dt className="text-xs text-gray-400 mb-0.5">Resolved</dt>
                  <dd className="font-medium text-gray-800">{format(new Date(request.resolvedAt), 'dd MMM yyyy')}</dd>
                </div>
              )}
            </dl>

            {(request as any).resolutionNotes && (
              <div className="mt-4 p-3 bg-green-50 border border-green-200 rounded-lg">
                <p className="text-xs font-semibold text-green-700 mb-1">Resolution Notes</p>
                <p className="text-sm text-green-800">{(request as any).resolutionNotes}</p>
              </div>
            )}
          </div>

          {/* Duplicate suggestions */}
          {isStaff && duplicates?.length > 0 && (
            <div className="card p-5 border-amber-200 bg-amber-50">
              <p className="text-sm font-semibold text-amber-800 mb-3">
                ⚠ {duplicates.length} possible duplicate request{duplicates.length > 1 ? 's' : ''} detected
              </p>
              <ul className="space-y-2">
                {duplicates.map((d: any) => (
                  <li key={d.id ?? d.duplicateId} className="flex items-center justify-between gap-3 text-sm">
                    <Link
                      to={`/requests/${d.duplicate?.id}`}
                      className="text-brand-600 hover:underline truncate"
                    >
                      {d.duplicate?.requestNumber} — {d.duplicate?.title}
                    </Link>
                    <div className="flex items-center gap-2 shrink-0">
                      <span className="text-xs text-gray-400">{(d.similarityScore * 100).toFixed(0)}% match</span>
                      <button
                        className="btn-secondary text-xs py-1 px-2"
                        onClick={() => confirmDuplicate.mutate(d.duplicate?.id ?? d.duplicateId)}
                        disabled={confirmDuplicate.isPending}
                      >
                        Confirm duplicate
                      </button>
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}

          {/* Staff update panel */}
          {isStaff && (
            <div className="card p-5 space-y-4">
              <h3 className="text-sm font-semibold text-gray-900">Update Request</h3>

              <div className="flex flex-wrap gap-3 items-end">
                {/* Status */}
                <div>
                  <label className="form-label">Status</label>
                  <select
                    className="form-input w-auto"
                    value={request.status}
                    onChange={(e) => updateMutation.mutate({ status: e.target.value })}
                    disabled={updateMutation.isPending}
                  >
                    {STATUS_OPTIONS.map((s) => (
                      <option key={s} value={s}>{s.replace('_', ' ')}</option>
                    ))}
                  </select>
                </div>

                {/* Priority */}
                <div>
                  <label className="form-label">Priority</label>
                  <select
                    className="form-input w-auto"
                    value={request.priority}
                    onChange={(e) => updateMutation.mutate({ priority: e.target.value })}
                    disabled={updateMutation.isPending}
                  >
                    {['LOW','MEDIUM','HIGH','CRITICAL'].map((p) => (
                      <option key={p} value={p}>{p}</option>
                    ))}
                  </select>
                </div>

                {/* Assign button */}
                {canAssign && (
                  <button
                    className="btn-secondary"
                    onClick={() => setShowAssign(!showAssign)}
                  >
                    <User size={14} /> Assign
                  </button>
                )}
              </div>

              {/* Assignment panel */}
              {showAssign && canAssign && (
                <div className="flex gap-3 items-end border-t border-gray-100 pt-4">
                  <div className="flex-1">
                    <label className="form-label">Assign to staff member</label>
                    <select
                      className="form-input"
                      value={assignId}
                      onChange={(e) => setAssignId(e.target.value)}
                    >
                      <option value="">Select staff member…</option>
                      {eligibleStaff.map((u: any) => (
                        <option key={u.id} value={u.id}>
                          {u.fullName} ({u.roles?.join(', ')})
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    className="btn-primary"
                    disabled={!assignId || updateMutation.isPending}
                    onClick={() => updateMutation.mutate({ assignedToId: assignId, status: 'ASSIGNED' })}
                  >
                    {updateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Assign'}
                  </button>
                </div>
              )}

              {/* Work note */}
              <div className="flex gap-3 items-start border-t border-gray-100 pt-4">
                <textarea
                  rows={2}
                  placeholder="Add a work note or comment…"
                  className="form-input flex-1 resize-none"
                  value={note}
                  onChange={(e) => setNote(e.target.value)}
                />
                <button
                  className="btn-primary shrink-0"
                  disabled={!note.trim() || updateMutation.isPending}
                  onClick={() => updateMutation.mutate({ note })}
                >
                  {updateMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Add Note'}
                </button>
              </div>

              {updateMutation.isSuccess && (
                <p className="text-sm text-green-600 flex items-center gap-1">
                  <CheckCircle size={14} /> Updated successfully.
                </p>
              )}
              {updateMutation.isError && (
                <p className="text-sm text-red-600">
                  Error: {(updateMutation.error as any)?.response?.data?.message ?? 'Update failed.'}
                </p>
              )}
            </div>
          )}

          {/* Feedback (reporter only, after resolution) */}
          {canFeedback && (
            <div className="card p-5">
              <h3 className="text-sm font-semibold mb-3">Was your issue resolved satisfactorily?</h3>
              <div className="flex gap-1 mb-4">
                {[1,2,3,4,5].map((n) => (
                  <button key={n} onClick={() => setRating(n)} aria-label={`Rate ${n}`}>
                    <Star
                      size={28}
                      className={n <= rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'}
                    />
                  </button>
                ))}
              </div>
              <button
                className="btn-primary"
                disabled={rating === 0 || feedbackMutation.isPending}
                onClick={() => feedbackMutation.mutate()}
              >
                {feedbackMutation.isPending ? <Loader2 size={14} className="animate-spin" /> : 'Submit Feedback'}
              </button>
              {feedbackMutation.isSuccess && (
                <p className="text-sm text-green-600 mt-2">Thank you for your feedback!</p>
              )}
            </div>
          )}

          {/* Existing feedback */}
          {(request as any).feedback && (
            <div className="card p-5 bg-green-50 border-green-200">
              <p className="text-sm font-semibold text-green-800 mb-1">Feedback Submitted</p>
              <div className="flex gap-0.5">
                {[1,2,3,4,5].map((n) => (
                  <Star key={n} size={16} className={n <= (request as any).feedback.rating ? 'text-yellow-400 fill-yellow-400' : 'text-gray-300'} />
                ))}
              </div>
            </div>
          )}
        </div>

        {/* Right — activity history + classification */}
        <div className="space-y-6">

          {/* AI Classification panel */}
          {classification && (
            <div className="card overflow-hidden">
              <div className="px-6 py-4 border-b border-gray-100 flex items-center justify-between">
                <h3 className="text-sm font-semibold text-gray-900">AI Classification</h3>
                <span className={`badge ${
                  classification.classifierSource === 'openai' ? 'badge-purple' : 'badge-gray'
                }`}>
                  {classification.classifierSource === 'openai' ? '🤖 OpenAI' : '⚙ Local rules'}
                </span>
              </div>
              <div className="p-5 space-y-3">
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Suggested Category</span>
                  <span className="font-medium">{classification.suggestedCategory ?? '—'}</span>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Suggested Priority</span>
                  <span className={`badge ${
                    classification.suggestedPriority === 'CRITICAL' ? 'badge-red' :
                    classification.suggestedPriority === 'HIGH' ? 'badge-yellow' :
                    classification.suggestedPriority === 'MEDIUM' ? 'badge-blue' : 'badge-gray'
                  }`}>{classification.suggestedPriority}</span>
                </div>
                <div className="flex justify-between text-sm items-center">
                  <span className="text-gray-500">Confidence</span>
                  <div className="flex items-center gap-2">
                    <div className="w-24 h-2 bg-gray-100 rounded-full overflow-hidden">
                      <div
                        className={`h-full rounded-full ${
                          classification.confidence >= 0.65 ? 'bg-green-500' :
                          classification.confidence >= 0.4 ? 'bg-yellow-500' : 'bg-red-400'
                        }`}
                        style={{ width: `${(classification.confidence * 100).toFixed(0)}%` }}
                      />
                    </div>
                    <span className="text-xs font-mono text-gray-600">
                      {(classification.confidence * 100).toFixed(0)}%
                    </span>
                  </div>
                </div>
                <div className="flex justify-between text-sm">
                  <span className="text-gray-500">Review Status</span>
                  <span className={`badge ${
                    classification.reviewStatus === 'APPROVED' ? 'badge-green' :
                    classification.reviewStatus === 'CORRECTED' ? 'badge-yellow' :
                    classification.reviewStatus === 'PENDING' ? 'badge-red' : 'badge-gray'
                  }`}>{classification.reviewStatus}</span>
                </div>
                {classification.latencyMs && (
                  <div className="flex justify-between text-sm">
                    <span className="text-gray-500">Latency</span>
                    <span className="text-xs text-gray-400">{classification.latencyMs}ms</span>
                  </div>
                )}

                {/* Review panel for privileged staff */}
                {isStaff && classification.reviewStatus === 'PENDING' && (
                  <ClassificationReviewPanel
                    requestId={id!}
                    classification={classification}
                    onReviewed={() => qc.invalidateQueries({ queryKey: ['classification', id] })}
                  />
                )}

                {classification.correctedCategory && (
                  <div className="mt-2 p-2 bg-yellow-50 rounded text-xs text-yellow-700">
                    Corrected: {classification.correctedCategory} / {classification.correctedPriority}
                    {classification.correctionReason && ` — ${classification.correctionReason}`}
                  </div>
                )}
              </div>
            </div>
          )}

          {/* Activity history */}
          <div className="card overflow-hidden h-fit">
          <div className="px-6 py-4 border-b border-gray-100">
            <h3 className="text-sm font-semibold text-gray-900">Activity History</h3>
          </div>
          {!(request as any).history?.length ? (
            <div className="p-6 text-center text-sm text-gray-400">No history yet.</div>
          ) : (
            <div className="relative">
              {/* Timeline line */}
              <div className="absolute left-8 top-0 bottom-0 w-px bg-gray-100" />
              <ul className="space-y-0">
                {(request as any).history.map((h: any, i: number) => (
                  <li key={h.id} className={clsx('relative flex gap-4 px-6 py-4', i > 0 && 'border-t border-gray-50')}>
                    <div className="relative flex h-6 w-6 shrink-0 items-center justify-center rounded-full bg-white border-2 border-gray-200 z-10">
                      {EVENT_ICON[h.eventType] ?? <Clock size={12} className="text-gray-400" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <div className="flex items-center justify-between gap-2">
                        <p className="text-xs font-semibold text-gray-700">
                          {h.eventType.replace(/_/g, ' ')}
                        </p>
                        <time className="text-xs text-gray-400 shrink-0">
                          {format(new Date(h.createdAt), 'dd MMM HH:mm')}
                        </time>
                      </div>
                      {h.fromStatus && h.toStatus && (
                        <p className="text-xs text-gray-500 mt-0.5">
                          {h.fromStatus.replace('_',' ')} → {h.toStatus.replace('_',' ')}
                        </p>
                      )}
                      {h.note && <p className="text-sm text-gray-600 mt-1">{h.note}</p>}
                    </div>
                  </li>
                ))}
              </ul>
            </div>
          )}
        </div>
        </div>  {/* end right column */}
      </div>
    </div>
  );
}

// ─── Classification Review Panel ──────────────────────────────────────────────
function ClassificationReviewPanel({
  requestId,
  classification,
  onReviewed,
}: {
  requestId: string;
  classification: any;
  onReviewed: () => void;
}) {
  const [correctedCategory, setCorrectedCategory] = useState('');
  const [correctedPriority, setCorrectedPriority] = useState('');
  const [correctionReason, setCorrectionReason] = useState('');
  const [mode, setMode] = useState<'approve' | 'correct' | null>(null);

  const reviewMutation = useMutation({
    mutationFn: (data: any) =>
      apiClient.patch(`/requests/${requestId}/classification/review`, data),
    onSuccess: () => { onReviewed(); setMode(null); },
  });

  if (mode === null) {
    return (
      <div className="border-t border-gray-100 pt-3 flex gap-2">
        <button className="btn-primary text-xs py-1 flex-1" onClick={() => setMode('approve')}>
          <CheckCircle size={12} /> Approve
        </button>
        <button className="btn-secondary text-xs py-1 flex-1" onClick={() => setMode('correct')}>
          Correct
        </button>
      </div>
    );
  }

  if (mode === 'approve') {
    return (
      <div className="border-t border-gray-100 pt-3 space-y-2">
        <p className="text-xs text-gray-500">Confirm the AI suggestion is correct?</p>
        <div className="flex gap-2">
          <button
            className="btn-primary text-xs py-1 flex-1"
            onClick={() => reviewMutation.mutate({ approved: true })}
            disabled={reviewMutation.isPending}
          >
            {reviewMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : 'Confirm Approval'}
          </button>
          <button className="btn-secondary text-xs py-1" onClick={() => setMode(null)}>Cancel</button>
        </div>
      </div>
    );
  }

  return (
    <div className="border-t border-gray-100 pt-3 space-y-2">
      <p className="text-xs font-medium text-gray-700">Correct the classification</p>
      <div>
        <label className="form-label text-xs">Category</label>
        <select className="form-input text-xs" value={correctedCategory} onChange={(e) => setCorrectedCategory(e.target.value)}>
          <option value="">Keep current</option>
          {['Electrical','Plumbing / Water','ICT / Network','Computer / Printer','Classroom Equipment','Furniture','Security','Other'].map((c) => (
            <option key={c} value={c}>{c}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="form-label text-xs">Priority</label>
        <select className="form-input text-xs" value={correctedPriority} onChange={(e) => setCorrectedPriority(e.target.value)}>
          <option value="">Keep current</option>
          {['LOW','MEDIUM','HIGH','CRITICAL'].map((p) => (
            <option key={p} value={p}>{p}</option>
          ))}
        </select>
      </div>
      <div>
        <label className="form-label text-xs">Reason *</label>
        <input
          type="text"
          className="form-input text-xs"
          value={correctionReason}
          onChange={(e) => setCorrectionReason(e.target.value)}
          placeholder="Why is the AI classification wrong?"
        />
      </div>
      <div className="flex gap-2">
        <button
          className="btn-primary text-xs py-1 flex-1"
          disabled={!correctionReason.trim() || reviewMutation.isPending}
          onClick={() => reviewMutation.mutate({
            approved: false,
            correctedCategory: correctedCategory || undefined,
            correctedPriority: correctedPriority || undefined,
            correctionReason,
          })}
        >
          {reviewMutation.isPending ? <Loader2 size={12} className="animate-spin" /> : 'Save Correction'}
        </button>
        <button className="btn-secondary text-xs py-1" onClick={() => setMode(null)}>Cancel</button>
      </div>
      {reviewMutation.isError && (
        <p className="text-xs text-red-500">{(reviewMutation.error as any)?.response?.data?.message ?? 'Failed'}</p>
      )}
    </div>
  );
}
