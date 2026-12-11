import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { Link, useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authApi } from '../../api/auth.api';
import { useAuthStore } from '../../store/auth.store';

const schema = z.object({
  universityId: z.string().min(3, 'University ID is required'),
  password: z.string().min(8, 'Password must be at least 8 characters'),
});

type FormValues = z.infer<typeof schema>;

export default function LoginPage() {
  const navigate = useNavigate();
  const setAuth = useAuthStore((s) => s.setAuth);
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setError('');
    try {
      const data = await authApi.login(values.universityId, values.password);
      setAuth(data.user, data.accessToken, data.refreshToken);
      navigate('/dashboard');
    } catch (err: any) {
      setError(err.response?.data?.message || 'Login failed. Please check your credentials.');
    }
  };

  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900 mb-1">Sign in to SupportHub</h2>
      <p className="text-sm text-gray-500 mb-6">Use your university ID and password</p>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700" role="alert">
          {error}
        </div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-4">
          <label htmlFor="universityId" className="form-label">University ID</label>
          <input
            id="universityId"
            type="text"
            autoComplete="username"
            placeholder="e.g. AMU/2022/001"
            className="form-input"
            {...register('universityId')}
          />
          {errors.universityId && <p className="form-error">{errors.universityId.message}</p>}
        </div>

        <div className="mb-6">
          <label htmlFor="password" className="form-label">Password</label>
          <input
            id="password"
            type="password"
            autoComplete="current-password"
            className="form-input"
            {...register('password')}
          />
          {errors.password && <p className="form-error">{errors.password.message}</p>}
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full justify-center">
          {isSubmitting ? <Loader2 size={16} className="animate-spin" /> : null}
          Sign in
        </button>
      </form>

      <p className="text-center text-sm text-gray-500 mt-6">
        Contact the Registrar's office if you need an account.
      </p>
    </>
  );
}
