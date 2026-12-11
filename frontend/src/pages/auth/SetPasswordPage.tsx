import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import { z } from 'zod';
import { useNavigate } from 'react-router-dom';
import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { authApi } from '../../api/auth.api';

const schema = z
  .object({
    password: z
      .string()
      .min(8, 'Password must be at least 8 characters')
      .regex(/[A-Z]/, 'Must contain an uppercase letter')
      .regex(/[a-z]/, 'Must contain a lowercase letter')
      .regex(/\d/, 'Must contain a number'),
    confirmPassword: z.string(),
  })
  .refine((v) => v.password === v.confirmPassword, {
    message: 'Passwords do not match',
    path: ['confirmPassword'],
  });

type FormValues = z.infer<typeof schema>;

export default function SetPasswordPage() {
  const navigate = useNavigate();
  const [error, setError] = useState('');

  const {
    register,
    handleSubmit,
    formState: { errors, isSubmitting },
  } = useForm<FormValues>({ resolver: zodResolver(schema) });

  const onSubmit = async (values: FormValues) => {
    setError('');
    try {
      await authApi.setPassword(values.password, values.confirmPassword);
      navigate('/login', { state: { message: 'Account setup complete. You can now sign in.' } });
    } catch (err: any) {
      setError(err.response?.data?.message || 'Failed to set password.');
    }
  };

  return (
    <>
      <h2 className="text-xl font-semibold text-gray-900 mb-1">Set your password</h2>
      <p className="text-sm text-gray-500 mb-6">Choose a strong password to complete your account setup.</p>

      {error && (
        <div className="mb-4 rounded-lg bg-red-50 border border-red-200 px-4 py-3 text-sm text-red-700">{error}</div>
      )}

      <form onSubmit={handleSubmit(onSubmit)} noValidate>
        <div className="mb-4">
          <label htmlFor="password" className="form-label">Password</label>
          <input id="password" type="password" autoComplete="new-password" className="form-input" {...register('password')} />
          {errors.password && <p className="form-error">{errors.password.message}</p>}
        </div>

        <div className="mb-6">
          <label htmlFor="confirmPassword" className="form-label">Confirm password</label>
          <input id="confirmPassword" type="password" autoComplete="new-password" className="form-input" {...register('confirmPassword')} />
          {errors.confirmPassword && <p className="form-error">{errors.confirmPassword.message}</p>}
        </div>

        <button type="submit" disabled={isSubmitting} className="btn-primary w-full justify-center">
          {isSubmitting && <Loader2 size={16} className="animate-spin" />}
          Set password and continue
        </button>
      </form>
    </>
  );
}
