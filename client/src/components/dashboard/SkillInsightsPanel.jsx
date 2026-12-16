import { AlertTriangle, BookOpen, CheckCircle2 } from 'lucide-react';
import EmptyState from '../common/EmptyState.jsx';

export default function SkillInsightsPanel({
  strongAreas = [],
  weakAreas = [],
  learningRecommendations = [],
}) {
  return (
    <div className="grid gap-6 lg:grid-cols-3">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <CheckCircle2 className="h-4 w-4 text-emerald-600" />
          <h2 className="text-base font-semibold text-slate-900">Strong Areas</h2>
        </div>

        {strongAreas.length === 0 ? (
          <EmptyState
            title="No strong areas identified yet"
            description="Topics scoring 75% or above will appear here."
          />
        ) : (
          <ul className="space-y-2.5">
            {strongAreas.map((area) => (
              <li
                key={area.name}
                className="flex items-center justify-between rounded-lg bg-emerald-50/70 px-3.5 py-2 text-sm"
              >
                <span className="font-medium text-emerald-950">{area.name}</span>
                <span className="font-semibold text-emerald-700">{area.score}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-600" />
          <h2 className="text-base font-semibold text-slate-900">Weak Areas</h2>
        </div>

        {weakAreas.length === 0 ? (
          <EmptyState
            title="No weak areas flagged yet"
            description="Topics scoring below 70% will be highlighted for targeted practice."
          />
        ) : (
          <ul className="space-y-2.5">
            {weakAreas.map((area) => (
              <li
                key={area.name}
                className="flex items-center justify-between rounded-lg bg-amber-50/70 px-3.5 py-2 text-sm"
              >
                <span className="font-medium text-amber-950">{area.name}</span>
                <span className="font-semibold text-amber-700">{area.score}%</span>
              </li>
            ))}
          </ul>
        )}
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <div className="mb-3 flex items-center gap-2">
          <BookOpen className="h-4 w-4 text-indigo-600" />
          <h2 className="text-base font-semibold text-slate-900">Learning Recommendations</h2>
        </div>

        {learningRecommendations.length === 0 ? (
          <EmptyState
            title="No recommendations yet"
            description="Analyze a resume or finish an interview report to receive tailored study topics."
          />
        ) : (
          <ul className="space-y-2">
            {learningRecommendations.map((topic) => (
              <li
                key={topic}
                className="rounded-lg border border-slate-200 bg-slate-50 px-3.5 py-2 text-sm text-slate-700"
              >
                {topic}
              </li>
            ))}
          </ul>
        )}
      </section>
    </div>
  );
}
