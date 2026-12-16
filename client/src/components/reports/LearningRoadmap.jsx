import { BookOpen, Compass, Target } from 'lucide-react';

const PRIORITY_STYLE = {
  HIGH: 'bg-rose-50 text-rose-700 border-rose-200',
  MEDIUM: 'bg-amber-50 text-amber-800 border-amber-200',
  LOW: 'bg-slate-100 text-slate-700 border-slate-200',
};

export default function LearningRoadmap({
  recommendations = [],
  recommendedTopics = [],
  learningRoadmap = [],
}) {
  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="flex items-center gap-2">
          <Target className="h-5 w-5 text-indigo-600" />
          <h2 className="text-lg font-bold text-slate-900">Recommended Topics &amp; Actions</h2>
        </div>

        {recommendedTopics.length > 0 && (
          <div className="mt-4 flex flex-wrap gap-2">
            {recommendedTopics.map((topic) => (
              <span
                key={topic}
                className="rounded-full border border-indigo-200 bg-indigo-50 px-3 py-1 text-xs font-semibold text-indigo-700"
              >
                {topic}
              </span>
            ))}
          </div>
        )}

        {recommendations.length > 0 && (
          <div className="mt-4 grid gap-3 sm:grid-cols-2">
            {recommendations.map((rec, idx) => (
              <div key={`${rec.title}-${idx}`} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">{rec.title}</p>
                  {rec.priority && (
                    <span
                      className={`rounded-full border px-2 py-0.5 text-[10px] font-bold ${
                        PRIORITY_STYLE[rec.priority] || PRIORITY_STYLE.MEDIUM
                      }`}
                    >
                      {rec.priority}
                    </span>
                  )}
                </div>
                {rec.description && (
                  <p className="mt-1.5 text-xs leading-relaxed text-slate-600">
                    {rec.description}
                  </p>
                )}
              </div>
            ))}
          </div>
        )}
      </section>

      {learningRoadmap.length > 0 && (
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <div className="flex items-center gap-2">
            <Compass className="h-5 w-5 text-violet-600" />
            <h2 className="text-lg font-bold text-slate-900">Personalized Learning Roadmap</h2>
          </div>

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {learningRoadmap.map((step, idx) => (
              <div
                key={`${step.phase}-${idx}`}
                className="rounded-xl border border-slate-200 bg-slate-50/70 p-4"
              >
                <div className="flex items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-slate-900">{step.phase}</h3>
                  <span className="rounded-md bg-violet-100 px-2 py-0.5 text-xs font-semibold text-violet-700">
                    {step.timeframe}
                  </span>
                </div>

                {(step.focus_areas || []).length > 0 && (
                  <div className="mt-2 flex flex-wrap gap-1.5">
                    {step.focus_areas.map((area) => (
                      <span
                        key={area}
                        className="rounded bg-white px-2 py-0.5 text-[11px] font-medium text-slate-700 ring-1 ring-slate-200"
                      >
                        {area}
                      </span>
                    ))}
                  </div>
                )}

                {(step.action_items || []).length > 0 && (
                  <ul className="mt-3 list-disc space-y-1 pl-4 text-xs text-slate-700">
                    {step.action_items.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                )}
              </div>
            ))}
          </div>
        </section>
      )}
    </div>
  );
}
