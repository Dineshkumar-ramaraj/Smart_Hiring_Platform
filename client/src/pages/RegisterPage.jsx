import { Link, useNavigate } from 'react-router-dom';
import { useForm } from 'react-hook-form';
import { zodResolver } from '@hookform/resolvers/zod';
import toast from 'react-hot-toast';
import { registerSchema } from '../schemas/authSchemas.js';
import { useAuth } from '../hooks/useAuth.js';
import { applyServerValidationErrors, getFriendlyErrorMessage } from '../utils/errorMessage.js';
import FormInput from '../components/common/FormInput.jsx';
import Button from '../components/common/Button.jsx';

export default function RegisterPage() {
  const { register: registerUser } = useAuth();
  const navigate = useNavigate();

  const {
    register,
    handleSubmit,
    setError,
    formState: { errors, isSubmitting },
  } = useForm({
    resolver: zodResolver(registerSchema),
    mode: 'onBlur',
    defaultValues: {
      name: '',
      email: '',
      password: '',
      confirmPassword: '',
    },
  });

  async function onSubmit(values) {
    try {
      await registerUser(values);
      toast.success('Account created successfully!');
      navigate('/dashboard', { replace: true });
    } catch (error) {
      applyServerValidationErrors(error, setError);
      const message = getFriendlyErrorMessage(
        error,
        'Unable to create your account right now. Please try again in a moment.'
      );
      setError('root', { message });
      toast.error(message);
    }
  }

  return (
    <div className="mx-auto flex min-h-[calc(100vh-140px)] max-w-md items-center px-6 py-12">
      <div className="w-full rounded-2xl border border-slate-200 bg-white p-8 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Create your account</h1>
        <p className="mt-1.5 text-sm text-slate-600">
          Start practicing personalized technical and coding interviews.
        </p>

        <form onSubmit={handleSubmit(onSubmit)} className="mt-6 space-y-4" noValidate>
          {errors.root?.message && (
            <div className="rounded-lg border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-medium text-rose-700">
              {errors.root.message}
            </div>
          )}

          <FormInput
            id="register-name"
            label="Full name"
            type="text"
            autoComplete="name"
            placeholder="Ada Lovelace"
            error={errors.name?.message}
            {...register('name')}
          />

          <FormInput
            id="register-email"
            label="Email address"
            type="email"
            autoComplete="email"
            placeholder="ada@example.com"
            error={errors.email?.message}
            {...register('email')}
          />

          <FormInput
            id="register-password"
            label="Password"
            type="password"
            autoComplete="new-password"
            placeholder="Min 8 chars, upper, lower & digit"
            error={errors.password?.message}
            {...register('password')}
          />

          <FormInput
            id="register-confirm-password"
            label="Confirm password"
            type="password"
            autoComplete="new-password"
            placeholder="Re-enter your password"
            error={errors.confirmPassword?.message}
            {...register('confirmPassword')}
          />

          <Button type="submit" loading={isSubmitting} className="w-full">
            Create Account
          </Button>
        </form>

        <p className="mt-6 text-center text-sm text-slate-600">
          Already have an account?{' '}
          <Link to="/login" className="font-semibold text-indigo-600 hover:text-indigo-700">
            Sign in
          </Link>
        </p>
      </div>
    </div>
  );
}
