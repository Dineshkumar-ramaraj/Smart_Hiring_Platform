import { useCallback, useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { Code2, Search } from 'lucide-react';
import toast from 'react-hot-toast';
import { codingApi } from '../api/codingApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';

const DIFFICULTY_BADGE = {
  BEGINNER: 'bg-emerald-50 text-emerald-700',
  INTERMEDIATE: 'bg-amber-50 text-amber-800',
  ADVANCED: 'bg-rose-50 text-rose-700',
};

export default function CodingProblemsPage() {
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const loadProblems = useCallback(async () => {
    setLoading(true);
    try {
      const res = await codingApi.listProblems({
        search: search || undefined,
        difficulty: difficulty || undefined,
      });
      setProblems(res.data?.items || []);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to load coding problems'));
    } finally {
      setLoading(false);
    }
  }, [search, difficulty]);

  useEffect(() => {
    loadProblems();
  }, [loadProblems]);

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex flex-wrap items-center justify-between gap-4">
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Coding Practice</h1>
            <p className="mt-1 text-sm text-slate-600">
              Solve algorithmic problems with live Judge0 execution and AI code reviews.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <div className="relative">
              <Search className="pointer-events-none absolute top-2.5 left-3 h-4 w-4 text-slate-400" />
              <input
                type="text"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Search problems..."
                className="rounded-lg border border-slate-300 py-2 pr-3 pl-9 text-sm text-slate-900 outline-none focus:border-indigo-500"
              />
            </div>

            <select
              aria-label="Filter by difficulty"
              value={difficulty}
              onChange={(e) => setDifficulty(e.target.value)}
              className="rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm text-slate-900 outline-none focus:border-indigo-500"
            >
              <option value="">All Difficulties</option>
              <option value="BEGINNER">Beginner</option>
              <option value="INTERMEDIATE">Intermediate</option>
              <option value="ADVANCED">Advanced</option>
            </select>
          </div>
        </div>
      </section>

      {loading ? (
        <LoadingSpinner label="Loading coding problems..." />
      ) : problems.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No coding problems match your filter"
          description="Clear your search or difficulty filter to explore available coding challenges."
        />
      ) : (
        <section className="grid gap-4 sm:grid-cols-2">
          {problems.map((problem) => (
            <div
              key={problem.id}
              className="flex flex-col justify-between rounded-2xl border border-slate-200 bg-white p-5 shadow-sm"
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
                    {problem.category}
                  </span>
                  <span
                    className={`rounded-full px-2.5 py-0.5 text-xs font-semibold ${
                      DIFFICULTY_BADGE[problem.difficulty] || 'bg-slate-100 text-slate-700'
                    }`}
                  >
                    {problem.difficulty}
                  </span>
                </div>
                <h2 className="mt-2 text-lg font-bold text-slate-900">{problem.title}</h2>
                <p className="mt-1 text-xs text-slate-500">
                  Languages: {(problem.supportedLanguages || []).join(', ')}
                </p>
              </div>

              <div className="mt-4 flex justify-end">
                <Link
                  to={`/coding/${problem.id}`}
                  className="inline-flex items-center gap-2 rounded-lg bg-indigo-600 px-4 py-2 text-xs font-semibold text-white hover:bg-indigo-700"
                >
                  <Code2 className="h-3.5 w-3.5" />
                  <span>Solve Challenge</span>
                </Link>
              </div>
            </div>
          ))}
        </section>
      )}
    </div>
  );
}
