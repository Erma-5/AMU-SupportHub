import { useQuery } from '@tanstack/react-query';
import { useParams, Link } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { apiClient } from '../../api/client';
import { format } from 'date-fns';

export default function IncidentDetailPage() {
  const { id } = useParams<{ id: string }>();

  const { data: incident, isLoading } = useQuery({
    queryKey: ['incident', id],
    queryFn: () => apiClient.get(`/incidents/${id}`).then((r) => r.data),
    enabled: !!id,
  });

  if (isLoading) return <div className="p-10 text-center text-gray-400">Loading…</div>;
  if (!incident) return <div className="p-10 text-center text-red-500">Incident not found.</div>;

  return (
    <div className="max-w-3xl mx-auto">
      <Link to="/incidents" className="inline-flex items-center gap-1 text-sm text-gray-500 hover:text-gray-700 mb-4">
        <ArrowLeft size={14} /> Back to incidents
      </Link>

      <div className="card p-6 mb-4">
        <h1 className="text-lg font-semibold mb-1">{incident.title}</h1>
        <p className="text-xs text-gray-400 mb-4">{incident.incidentNumber}</p>
        <p className="text-sm text-gray-700 mb-4">{incident.description}</p>

        <dl className="grid grid-cols-2 gap-4 text-sm">
          <div><dt className="text-gray-400">Severity</dt><dd className="font-medium">{incident.severity}</dd></div>
          <div><dt className="text-gray-400">Status</dt><dd className="font-medium">{incident.status}</dd></div>
          <div>
            <dt className="text-gray-400">Affected locations</dt>
            <dd className="font-medium">{incident.affectedLocations?.join(', ')}</dd>
          </div>
          <div>
            <dt className="text-gray-400">Assigned to</dt>
            <dd className="font-medium">{incident.assignedTo?.fullName ?? 'Unassigned'}</dd>
          </div>
        </dl>
      </div>

      {/* Linked requests */}
      <div className="card mb-4">
        <h2 className="px-5 py-4 text-sm font-semibold border-b border-gray-100">
          Linked requests ({incident.requestLinks?.length ?? 0})
        </h2>
        {incident.requestLinks?.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-400">No requests linked yet.</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {incident.requestLinks?.map((link: any) => (
              <li key={link.requestId} className="px-5 py-3">
                <Link to={`/requests/${link.requestId}`} className="text-sm text-brand-600 hover:underline">
                  {link.request.requestNumber} — {link.request.title}
                </Link>
              </li>
            ))}
          </ul>
        )}
      </div>

      {/* Status updates */}
      <div className="card">
        <h2 className="px-5 py-4 text-sm font-semibold border-b border-gray-100">Status updates</h2>
        {incident.statusUpdates?.length === 0 ? (
          <p className="px-5 py-4 text-sm text-gray-400">No updates posted yet.</p>
        ) : (
          <ul className="divide-y divide-gray-50">
            {incident.statusUpdates?.map((u: any) => (
              <li key={u.id} className="px-5 py-3 text-sm">
                <div className="flex justify-between gap-2 mb-1">
                  <span className="font-medium text-gray-700">Update</span>
                  <span className="text-xs text-gray-400">{format(new Date(u.createdAt), 'dd MMM HH:mm')}</span>
                </div>
                <p className="text-gray-600">{u.content}</p>
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
