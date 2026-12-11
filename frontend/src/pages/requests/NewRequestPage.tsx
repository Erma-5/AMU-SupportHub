import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { useQuery } from '@tanstack/react-query';
import { useState, useEffect } from 'react';
import { Loader2, Lightbulb } from 'lucide-react';
import { apiClient } from '../../api/client';
import { requestsApi } from '../../api/requests.api';

const schema = z.object({
  title: z.string().min(5, 'Title must be at least 5 characters').max(200),
  description: z.string().min(10, 'Please describe the issue in more detail'),
  categoryId: z.string().uuid('Select a category'),
  locationId: z.string().uuid('Select a location'),
  priority: z.enum(['LOW', 'MEDIUM', 'HIGH', 'CRITICAL']).optional(),
  assetId: z.string().optional(),
});

type FormValues = z.infer<typeof schema>;

export default function NewRequestPage() {
  const navigate = useNavigate();
  const [searchParams] = useSearchParams();
  const prefilledAssetId = searchParams.get('assetId') ?? undefined;
  const [error, setError] = useState('');
  const [suggestions, setSuggestions] = useState<{ id: string; title: string }[]>([]);

  const { data: categories } = useQuery({
    queryKey: ['categories'],
    queryFn: () => apiClient.get('/categories').then((r) => r.data),
  });

  const { data: locations } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiClient.get('/locations').then((r) => r.data),
  });

  const {
    register,
    handleSubmit,
    watch,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({
    resolver: zodResolver(schema),
    defaultValues: { assetId: prefilledAssetId, priority: 'MEDIUM' },
  });

  const watchedCategory = watch('categoryId');
  const watchedTitle = watch('title');

  // Fetch knowledge article suggestions when category and title are set
  useEffect(() => {
    if (!watchedCategory || !watchedTitle || watchedTitle.length < 5) return;
    const timer = setTimeout(async () => {
      try {
        const res = await apiClient.get('/knowledge/suggest', {
          params: { categoryId: watchedCategory, keywords: watchedTitle.split(' ').slice(0, 3).join(',') },
        });
        setSuggestions(res.data.slice(0, 3));
      } catch { /* non-critical */ }
    }, 600);
    return () => clearTimeout(timer);
  }, [watchedCategory, watchedTitle]);

  const onSubmit = async (values: FormValues) => {
    setError('');
    try {
      const result = await requestsApi.create(values);
      navigate(`/requests/${result.id}`, {
        state: { message: `Request ${result.requestNumber} submitted successfully.` },
      });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to submit request. Please try again.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1>Submit a support request</h1>
        <p className="text-sm text-gray-500 mt-1">
          Describe the problem clearly so the right team can respond quickly.
        </p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate className="card p-6 space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label htmlFor="categoryId" className="form-label">Category *</label>
            <select id="categoryId" className="form-input" {...register('categoryId')}>
              <option value="">Select a category…</option>
              {categories?.map((c: any) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
            {errors.categoryId && <p className="form-error">{errors.categoryId.message}</p>}
          </div>

          <div>
            <label htmlFor="locationId" className="form-label">Location *</label>
            <select id="locationId" className="form-input" {...register('locationId')}>
              <option value="">Select a location…</option>
              {locations?.map((l: any) => (
                <option key={l.id} value={l.id}>
                  {[l.campus, l.building, l.room].filter(Boolean).join(' — ')}
                </option>
              ))}
            </select>
            {errors.locationId && <p className="form-error">{errors.locationId.message}</p>}
          </div>
        </div>

        <div>
          <label htmlFor="title" className="form-label">Title *</label>
          <input id="title" type="text" placeholder="Short summary of the problem" className="form-input" {...register('title')} />
          {errors.title && <p className="form-error">{errors.title.message}</p>}
        </div>

        <div>
          <label htmlFor="description" className="form-label">Description *</label>
          <textarea
            id="description"
            rows={4}
            placeholder="Describe the issue and its impact in detail…"
            className="form-input resize-none"
            {...register('description')}
          />
          {errors.description && <p className="form-error">{errors.description.message}</p>}
        </div>

        <div>
          <label htmlFor="priority" className="form-label">Impact (suggested priority)</label>
          <select id="priority" className="form-input" {...register('priority')}>
            <option value="LOW">Low</option>
            <option value="MEDIUM">Medium</option>
            <option value="HIGH">High</option>
            <option value="CRITICAL">Critical</option>
          </select>
          <p className="text-xs text-gray-400 mt-1">Authorized staff will confirm the operational priority.</p>
        </div>

        {prefilledAssetId && (
          <div>
            <label className="form-label">Linked asset</label>
            <input type="text" className="form-input bg-gray-50" value={prefilledAssetId} readOnly />
          </div>
        )}

        {/* Knowledge suggestions */}
        {suggestions.length > 0 && (
          <div className="rounded-lg bg-brand-50 border border-brand-100 p-4">
            <div className="flex items-center gap-2 mb-2">
              <Lightbulb size={16} className="text-brand-600" />
              <p className="text-sm font-medium text-brand-800">Related knowledge articles</p>
            </div>
            <ul className="space-y-1">
              {suggestions.map((s) => (
                <li key={s.id}>
                  <a href={`/knowledge?id=${s.id}`} className="text-sm text-brand-700 hover:underline">{s.title}</a>
                </li>
              ))}
            </ul>
          </div>
        )}

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={isSubmitting} className="btn-primary">
            {isSubmitting && <Loader2 size={16} className="animate-spin" />}
            Submit request
          </button>
          <button type="button" onClick={() => navigate('/requests')} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
