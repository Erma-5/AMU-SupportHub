import { useForm } from 'react-hook-form';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { useQuery } from '@tanstack/react-query';
import { apiClient } from '../../api/client';

export default function NewAssetPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const { data: locations } = useQuery({
    queryKey: ['locations'],
    queryFn: () => apiClient.get('/locations').then((r) => r.data),
  });

  const { register, handleSubmit, formState: { errors, isSubmitting } } = useForm({
    defaultValues: {
      assetTag: '', name: '', description: '', locationId: '',
      manufacturer: '', model: '', serialNumber: '', status: 'ACTIVE',
    },
  });

  const onSubmit = async (values: any) => {
    setError('');
    try {
      const res = await apiClient.post('/assets', {
        ...values,
        locationId: values.locationId || undefined,
      });
      navigate(`/assets/${res.data.id}`);
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to register asset.');
    }
  };

  return (
    <div className="max-w-2xl mx-auto">
      <div className="mb-6">
        <h1>Register Asset</h1>
        <p className="text-sm text-gray-500 mt-1">Add a new asset to the campus registry.</p>
      </div>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} className="card p-6 space-y-5">
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="form-label">Asset Tag *</label>
            <input type="text" className="form-input" placeholder="e.g. LAB-PC-001"
              {...register('assetTag', { required: 'Asset tag is required' })} />
            {errors.assetTag && <p className="form-error">{errors.assetTag.message as string}</p>}
          </div>

          <div>
            <label className="form-label">Name *</label>
            <input type="text" className="form-input" placeholder="e.g. Dell Laptop"
              {...register('name', { required: 'Name is required' })} />
            {errors.name && <p className="form-error">{errors.name.message as string}</p>}
          </div>
        </div>

        <div>
          <label className="form-label">Description</label>
          <textarea rows={3} className="form-input resize-none" placeholder="Optional description…"
            {...register('description')} />
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="form-label">Manufacturer</label>
            <input type="text" className="form-input" placeholder="e.g. Dell"
              {...register('manufacturer')} />
          </div>

          <div>
            <label className="form-label">Model</label>
            <input type="text" className="form-input" placeholder="e.g. Inspiron 15"
              {...register('model')} />
          </div>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2">
          <div>
            <label className="form-label">Serial Number</label>
            <input type="text" className="form-input" placeholder="e.g. SN123456"
              {...register('serialNumber')} />
          </div>

          <div>
            <label className="form-label">Status</label>
            <select className="form-input" {...register('status')}>
              <option value="ACTIVE">Active</option>
              <option value="UNDER_MAINTENANCE">Under Maintenance</option>
              <option value="RETIRED">Retired</option>
              <option value="DISPOSED">Disposed</option>
            </select>
          </div>
        </div>

        <div>
          <label className="form-label">Location</label>
          <select className="form-input" {...register('locationId')}>
            <option value="">Select a location…</option>
            {locations?.map((l: any) => (
              <option key={l.id} value={l.id}>
                {[l.campus, l.building, l.room].filter(Boolean).join(' — ')}
              </option>
            ))}
          </select>
        </div>

        <div className="flex gap-3 pt-2">
          <button type="submit" disabled={isSubmitting} className="btn-primary flex items-center gap-2">
            {isSubmitting && <Loader2 size={16} className="animate-spin" />}
            Register asset
          </button>
          <button type="button" onClick={() => navigate('/assets')} className="btn-secondary">
            Cancel
          </button>
        </div>
      </form>
    </div>
  );
}
