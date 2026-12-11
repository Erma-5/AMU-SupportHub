import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';

export default function NewIncidentPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const { data: locations } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiClient.get('/locations').then((r) => r.data),
  });

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: { title: '', description: '', severity: 'MEDIUM', affectedLocations: '' },
  });

  const onSubmit = async (values: any) => {
    setError('');
    try {
      const res = await apiClient.post('/incidents', {
        title: values.title,
        description: values.description,
        severity: values.severity,
        affectedLocations: values.affectedLocations
          ? values.affectedLocations.split(',').map((s: string) => s.trim())
          : [],
      });
      navigate(`/incidents/${res.data.id}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to create incident.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1>Create Major Incident</h1>
        <p className="text-sm text-gray-500 mt-1">Report a major incident that affects multiple users or systems.</p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-5">
        <div>
          <label className="form-label">Title *</label>
          <input type="text" className="form-input" placeholder="e.g. Power outage in Engineering Block"
            {...register('title', { required: 'Title is required', minLength: { value: 5, message: 'Min 5 characters' } })} />
          {errors.title && <p className="form-error">{errors.title.message as string}</p>}
        </div>

        <div>
          <label className="form-label">Description *</label>
          <textarea rows={4} className="form-input resize-none" placeholder="Describe what happened and its impact…"
            {...register('description', { required: 'Description is required', minLength: { value: 10, message: 'Min 10 characters' } })} />
          {errors.description && <p className="form-error">{errors.description.message as string}</p>}
        </div>

        <div>
          <label className="form-label">Severity *</label>
          <select className="form-input" {...register('severity', { required: true })}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>
        </div>

        <div>
          <label className="form-label">Affected Locations</label>
          <select className="form-input" {...register('affectedLocations')}>
            <option value="">Select a location…</option>
            {locations?.map((l: any) => (
              <option key={l.id} value={l.id}>
                {[l.campus, l.building, l.room].filter(Boolean).join(' — ')}
              </option>
            ))}
          </select>
          <p className="text-xs text-gray-400 mt-1">Select the primary affected location.</p>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={isSubmitting} className="btn-primary flex items-center gap-2">
            {isSubmitting && <Loader2 size={16} className="animate-spin" />}
            Create incident
          </button>
          <button type="button" onClick={() => navigate('/incidents')} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
