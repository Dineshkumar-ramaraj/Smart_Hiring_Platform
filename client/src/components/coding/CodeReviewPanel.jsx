import { Bug, CheckCircle2, HelpCircle, Sparkles } from 'lucide-react';

export default function CodeReviewPanel({ review, reviewUnavailable = false }) {
  if (reviewUnavailable) {
    return (
      <section className="rounded-2xl border border-amber-200 bg-amber-50 p-5 text-sm text-amber-800">
        Your verified Judge0 submission was saved, but the AI Code Review service is temporarily unavailable.
      </section>
    );
  }

  if (!review) return null;

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div className="flex items-center gap-2">
          <Sparkles className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">AI Code Review</h2>
        </div>
        <span className="rounded-xl border border-indigo-200 bg-indigo-50 px-4 py-1.5 text-sm font-bold text-indigo-700">
          Quality Score: {Math.round(review.code_quality_score)} / 100
        </span>
      </div>

      <p className="text-sm leading-relaxed text-slate-700">{review.correctness_analysis}</p>

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Time Complexity</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{review.time_complexity}</p>
        </div>
        <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
          <p className="text-xs font-semibold uppercase text-slate-500">Space Complexity</p>
          <p className="mt-1 text-sm font-semibold text-slate-900">{review.space_complexity}</p>
        </div>
      </div>

      {(review.bugs || []).length > 0 && (
        <div className="rounded-xl bg-rose-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-rose-800">
            <Bug className="h-4 w-4" />
            <span>Identified Issues</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-rose-950">
            {review.bugs.map((bug) => (
              <li key={bug}>{bug}</li>
            ))}
          </ul>
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-indigo-700">
            <CheckCircle2 className="h-4 w-4" />
            <span>Optimizations &amp; Best Practices</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
            {[...(review.optimization_suggestions || []), ...(review.best_practices || [])].map(
              (item) => (
                <li key={item}>{item}</li>
              )
            )}
          </ul>
        </div>

        <div className="rounded-xl border border-slate-200 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-violet-700">
            <HelpCircle className="h-4 w-4" />
            <span>Follow-Up Questions</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-slate-700">
            {(review.follow_up_questions || []).map((q) => (
              <li key={q}>{q}</li>
            ))}
          </ul>
        </div>
      </div>

      {review.improved_approach && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/40 p-4">
          <p className="text-xs font-semibold uppercase text-indigo-800">Improved Approach</p>
          <p className="mt-1.5 text-sm leading-relaxed text-slate-800">
            {review.improved_approach}
          </p>
        </div>
      )}
    </section>
  );
}
