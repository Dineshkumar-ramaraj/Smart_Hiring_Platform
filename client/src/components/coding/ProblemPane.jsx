const DIFFICULTY_BADGE = {
  BEGINNER: 'bg-emerald-50 text-emerald-700',
  INTERMEDIATE: 'bg-amber-50 text-amber-800',
  ADVANCED: 'bg-rose-50 text-rose-700',
};

export default function ProblemPane({ problem }) {
  if (!problem) return null;

  const samples = Array.isArray(problem.sampleTestCases) ? problem.sampleTestCases : [];

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-200 pb-4">
        <div>
          <span className="text-xs font-semibold uppercase tracking-wide text-indigo-600">
            {problem.category}
          </span>
          <h1 className="mt-1 text-xl font-bold text-slate-900">{problem.title}</h1>
        </div>
        <span
          className={`rounded-full px-3 py-1 text-xs font-semibold ${
            DIFFICULTY_BADGE[problem.difficulty] || 'bg-slate-100 text-slate-700'
          }`}
        >
          {problem.difficulty}
        </span>
      </div>

      <div className="whitespace-pre-line text-sm leading-relaxed text-slate-700">
        {problem.description}
      </div>

      {samples.length > 0 && (
        <div className="space-y-3">
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Sample Test Cases
          </h2>
          {samples.map((sample, idx) => (
            <div
              key={idx}
              className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-3.5 text-xs sm:grid-cols-2"
            >
              <div>
                <p className="font-semibold text-slate-600">Input</p>
                <pre className="mt-1 whitespace-pre-wrap font-mono text-slate-900">
                  {sample.input}
                </pre>
              </div>
              <div>
                <p className="font-semibold text-slate-600">Expected Output</p>
                <pre className="mt-1 whitespace-pre-wrap font-mono text-slate-900">
                  {sample.expectedOutput}
                </pre>
              </div>
            </div>
          ))}
        </div>
      )}

      {(problem.constraints || []).length > 0 && (
        <div>
          <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-500">
            Constraints
          </h2>
          <ul className="mt-2 list-disc space-y-1 pl-5 text-xs text-slate-600">
            {problem.constraints.map((c) => (
              <li key={c}>{c}</li>
            ))}
          </ul>
        </div>
      )}
    </section>
  );
}
