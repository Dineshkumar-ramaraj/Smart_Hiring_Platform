import {
  Bar,
  BarChart,
  CartesianGrid,
  PolarAngleAxis,
  PolarGrid,
  PolarRadiusAxis,
  Radar,
  RadarChart,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from 'recharts';
import EmptyState from '../common/EmptyState.jsx';

export default function CategoryCharts({ categoryScores = {}, questions = [] }) {
  const radarData = [
    { metric: 'Technical', score: Math.round(categoryScores.technical ?? 0) },
    { metric: 'Communication', score: Math.round(categoryScores.communication ?? 0) },
    { metric: 'Problem Solving', score: Math.round(categoryScores.problem_solving ?? 0) },
    { metric: 'Coding', score: Math.round(categoryScores.coding ?? 0) },
  ];

  const questionData = (questions || []).map((q) => ({
    label: `Q${q.order}`,
    score: Math.round(q.answer?.evaluation?.overallScore ?? 0),
  }));

  return (
    <div className="grid gap-6 lg:grid-cols-2">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Competency Radar</h2>
        <p className="mb-4 text-xs text-slate-500">Performance across evaluation dimensions</p>

        <div className="h-64 w-full">
          <ResponsiveContainer width="100%" height="100%">
            <RadarChart data={radarData}>
              <PolarGrid stroke="#e2e8f0" />
              <PolarAngleAxis dataKey="metric" tick={{ fontSize: 12, fill: '#475569' }} />
              <PolarRadiusAxis angle={30} domain={[0, 100]} tick={{ fontSize: 10 }} />
              <Radar
                name="Score"
                dataKey="score"
                stroke="#4f46e5"
                fill="#4f46e5"
                fillOpacity={0.25}
              />
              <Tooltip />
            </RadarChart>
          </ResponsiveContainer>
        </div>
      </section>

      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h2 className="text-base font-semibold text-slate-900">Question-Wise Scores</h2>
        <p className="mb-4 text-xs text-slate-500">Score distribution per interview prompt</p>

        {questionData.length === 0 ? (
          <EmptyState
            title="No question scores available"
            description="Individual question scores appear once questions have been evaluated."
          />
        ) : (
          <div className="h-64 w-full">
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={questionData} margin={{ top: 10, right: 12, left: -16, bottom: 0 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#e2e8f0" />
                <XAxis dataKey="label" tick={{ fontSize: 12, fill: '#64748b' }} />
                <YAxis domain={[0, 100]} tick={{ fontSize: 12, fill: '#64748b' }} />
                <Tooltip />
                <Bar dataKey="score" fill="#7c3aed" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          </div>
        )}
      </section>
    </div>
  );
}
