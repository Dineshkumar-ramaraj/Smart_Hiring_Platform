import { useCallback, useEffect, useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Code2, Search, Sparkles } from 'lucide-react';
import toast from 'react-hot-toast';
import { codingApi } from '../api/codingApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import Button from '../components/common/Button.jsx';

const DIFFICULTY_BADGE = {
  BEGINNER: 'bg-emerald-50 text-emerald-700',
  INTERMEDIATE: 'bg-amber-50 text-amber-800',
  ADVANCED: 'bg-rose-50 text-rose-700',
};

export default function CodingProblemsPage() {
  const navigate = useNavigate();
  const [problems, setProblems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState('');
  const [difficulty, setDifficulty] = useState('');

  const [genTopic, setGenTopic] = useState('');
  const [genDifficulty, setGenDifficulty] = useState('INTERMEDIATE');
  const [generating, setGenerating] = useState(false);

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

  async function handleGenerateProblem(e) {
    e.preventDefault();
    if (!genTopic.trim()) {
      toast.error('Enter a topic to generate a challenge');
      return;
    }
    setGenerating(true);
    try {
      const res = await codingApi.generateProblem({
        topic: genTopic.trim(),
        difficulty: genDifficulty,
      });
      const created = res.data?.problem;
      toast.success('AI coding challenge generated!');
      if (created?.id) {
        navigate(`/coding/${created.id}`);
      } else {
        await loadProblems();
      }
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Unable to generate coding challenge'));
    } finally {
      setGenerating(false);
    }
  }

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

        <form
          onSubmit={handleGenerateProblem}
          className="mt-5 flex flex-wrap items-center gap-3 rounded-xl border border-indigo-100 bg-indigo-50/50 p-4"
        >
          <div className="flex items-center gap-2 text-xs font-semibold text-indigo-800">
            <Sparkles className="h-4 w-4" />
            <span>Generate Custom AI Challenge:</span>
          </div>
          <input
            type="text"
            value={genTopic}
            onChange={(e) => setGenTopic(e.target.value)}
            placeholder="Topic (e.g. Sliding Window, Graphs, Binary Search)"
            className="min-w-[240px] flex-1 rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
          />
          <select
            aria-label="Generated challenge difficulty"
            value={genDifficulty}
            onChange={(e) => setGenDifficulty(e.target.value)}
            className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm text-slate-900 outline-none focus:border-indigo-500"
          >
            <option value="BEGINNER">Beginner</option>
            <option value="INTERMEDIATE">Intermediate</option>
            <option value="ADVANCED">Advanced</option>
          </select>
          <Button type="submit" loading={generating}>
            <Sparkles className="h-4 w-4" />
            <span>Generate Problem</span>
          </Button>
        </form>
      </section>

      {loading ? (
        <LoadingSpinner label="Loading coding problems..." />
      ) : problems.length === 0 ? (
        <EmptyState
          icon={Code2}
          title="No coding problems match your filter"
          description="Clear your search or generate a fresh AI challenge above."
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
