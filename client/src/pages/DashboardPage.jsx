import { Link } from 'react-router-dom';
import { Award, CheckCircle2, Settings, User } from 'lucide-react';
import { useAuth } from '../hooks/useAuth.js';

export default function DashboardPage() {
  const { user } = useAuth();

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <p className="text-xs font-semibold uppercase tracking-wider text-indigo-600">
              Authenticated Workspace
            </p>
            <h1 className="mt-1 text-2xl font-bold text-slate-900">
              Welcome, {user?.name || 'Candidate'}
            </h1>
            <p className="mt-1 text-sm text-slate-600">
              Experience Level:{' '}
              <span className="font-semibold text-slate-800">
                {user?.profile?.experienceLevel || 'INTERMEDIATE'}
              </span>{' '}
              · AI Credits:{' '}
              <span className="font-semibold text-indigo-600">
                {user?.subscription?.aiCreditsRemaining ?? 0}
              </span>
            </p>
          </div>

          <div className="flex gap-3">
            <Link
              to="/profile"
              className="inline-flex items-center gap-2 rounded-lg border border-slate-300 bg-white px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              <User className="h-4 w-4" />
              <span>Edit Profile</span>
            </Link>
            <Link
              to="/settings"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-medium text-white hover:bg-indigo-700"
            >
              <Settings className="h-4 w-4" />
              <span>Account Settings</span>
            </Link>
          </div>
        </div>
      </section>

      <section className="rounded-2xl border border-dashed border-slate-300 bg-white p-10 text-center">
        <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-indigo-50 text-indigo-600">
          <Award className="h-6 w-6" />
        </div>
        <h2 className="mt-4 text-lg font-semibold text-slate-900">
          No interviews completed yet
        </h2>
        <p className="mx-auto mt-2 max-w-md text-sm text-slate-600">
          Live interview analytics, score trends, and skill diagnostics will appear here once
          Phase 3 (Dashboard Analytics) and Phase 5 (AI Mock Interviews) are connected.
        </p>
        <div className="mt-5 inline-flex items-center gap-2 rounded-full bg-emerald-50 px-3.5 py-1.5 text-xs font-medium text-emerald-700">
          <CheckCircle2 className="h-4 w-4" />
          <span>Session authenticated via httpOnly JWT cookie</span>
        </div>
      </section>
    </div>
  );
}
