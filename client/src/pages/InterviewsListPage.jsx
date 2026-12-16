import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { MessageSquare, Play, Plus } from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700',
  INTERRUPTED: 'bg-amber-50 text-amber-700',
  DRAFT: 'bg-slate-100 text-slate-700',
};

export default function InterviewsListPage() {
  const [interviews, setInterviews] = useState([]);
  const [loading, setLoading] = useState(true);

  const loadInterviews = useCallback(async () => {
    setLoading(true);
    try {
      const res = await interviewApi.list({ limit: 20 });
      setInterviews(res.data?.items || []);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load interviews'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadInterviews();
  }, [loadInterviews]);

  return (
    <div className="space-y-6">
      <section className="flex flex-wrap items-center justify-between gap-4 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div>
          <h1 className="text-2xl font-bold text-slate-900">AI Mock Interviews</h1>
          <p className="mt-1 text-sm text-slate-600">
            Configure technical, HR, system design, or resume-tailored mock interviews.
          </p>
        </div>

        <Link
          to="/interviews/create"
          className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2.5 text-sm font-semibold text-white hover:bg-indigo-700"
        >
          <Plus className="h-4 w-4" />
          <span>New Interview</span>
        </Link>
      </section>

      {loading ? (
        <LoadingSpinner label="Loading your interviews..." />
      ) : interviews.length === 0 ? (
        <EmptyState
          icon={MessageSquare}
          title="No interviews configured yet"
          description="Create a personalized AI mock interview tailored to your target job role and stack."
          action={
            <Link
              to="/interviews/create"
              className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              <Plus className="h-4 w-4" />
              <span>Start First Interview</span>
            </Link>
          }
        />
      ) : (
        <section className="divide-y divide-slate-200 rounded-2xl border border-slate-200 bg-white shadow-sm">
          {interviews.map((item) => (
            <div
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-4 px-6 py-4"
            >
              <div>
                <div className="flex items-center gap-2.5">
                  <h2 className="text-base font-semibold text-slate-900">{item.title}</h2>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-medium ${
                      STATUS_BADGE[item.status] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {item.status}
                  </span>
                </div>
                <p className="mt-1 text-xs text-slate-500">
                  {item.jobRole} · {item.interviewType} · {item.difficulty} ·{' '}
                  {item.currentQuestionOrder}/{item.totalQuestions} questions
                </p>
              </div>

              <div className="flex items-center gap-3">
                {item.overallScore !== null && item.overallScore !== undefined && (
                  <span className="text-sm font-bold text-indigo-600">
                    {item.overallScore}%
                  </span>
                )}
                {item.status === 'COMPLETED' && (
                  <Link
                    to={`/interviews/${item.id}/report`}
                    className="inline-flex items-center gap-1.5 rounded-lg bg-indigo-600 px-3.5 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                  >
                    <span>Report</span>
                  </Link>
                )}
                <Link
                  to={`/interviews/${item.id}`}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3.5 py-2 text-xs font-semibold text-slate-700 hover:bg-slate-50"
                >
                  <Play className="h-3.5 w-3.5 text-indigo-600" />
                  <span>{item.status === 'COMPLETED' ? 'Review' : 'Continue'}</span>
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
