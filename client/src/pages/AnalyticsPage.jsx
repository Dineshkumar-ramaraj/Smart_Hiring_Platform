import { useCallback, useEffect, useState } from 'react';
import { BarChart3, RefreshCw } from 'lucide-react';
import { analyticsApi } from '../api/analyticsApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import EmptyState from '../components/common/EmptyState.jsx';
import PerformanceCharts from '../components/dashboard/PerformanceCharts.jsx';
import SkillInsightsPanel from '../components/dashboard/SkillInsightsPanel.jsx';

export default function AnalyticsPage() {
  const [performance, setPerformance] = useState(null);
  const [skills, setSkills] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const loadAnalytics = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const [perfRes, skillsRes] = await Promise.all([
        analyticsApi.getPerformance(),
        analyticsApi.getSkills(),
      ]);
      setPerformance(perfRes.data);
      setSkills(skillsRes.data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load analytics data.'));
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadAnalytics();
  }, [loadAnalytics]);

  if (loading) {
    return <LoadingSpinner label="Loading detailed analytics..." />;
  }

  if (error) {
    return (
      <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
        <p className="text-sm font-semibold text-rose-800">{error}</p>
        <Button variant="secondary" className="mt-4" onClick={loadAnalytics}>
          <RefreshCw className="h-4 w-4" />
          <span>Retry</span>
        </Button>
      </div>
    );
  }

  const difficultyRows = performance?.difficultyBreakdown || [];
  const missingConcepts = skills?.missingConcepts || [];

  return (
    <div className="space-y-6">
      <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
        <h1 className="text-2xl font-bold text-slate-900">Performance Analytics</h1>
        <p className="mt-1 text-sm text-slate-600">
          Deep breakdown of score trends, difficulty levels, and recurring concept gaps.
        </p>
      </section>

      <PerformanceCharts
        scoreTrend={performance?.scoreTrend || []}
        skillPerformance={performance?.categoryBreakdown || []}
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Performance by Difficulty
          </h2>
          {difficultyRows.length === 0 ? (
            <EmptyState
              icon={BarChart3}
              title="No difficulty data yet"
              description="Complete interviews at Beginner, Intermediate, or Advanced levels to compare performance."
            />
          ) : (
            <div className="space-y-3">
              {difficultyRows.map((row) => (
                <div
                  key={row.difficulty}
                  className="flex items-center justify-between rounded-xl border border-slate-200 px-4 py-3 text-sm"
                >
                  <div>
                    <p className="font-semibold text-slate-900">{row.difficulty}</p>
                    <p className="text-xs text-slate-500">
                      {row.completedCount} completed interview(s)
                    </p>
                  </div>
                  <span className="text-base font-bold text-indigo-600">{row.averageScore}%</span>
                </div>
              ))}
            </div>
          )}
        </section>

        <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
          <h2 className="mb-4 text-base font-semibold text-slate-900">
            Frequent Missing Concepts
          </h2>
          {missingConcepts.length === 0 ? (
            <EmptyState
              title="No missing concepts recorded"
              description="Evaluated interview answers will surface key concepts you should reinforce."
            />
          ) : (
            <ul className="space-y-2.5">
              {missingConcepts.map((item) => (
                <li
                  key={item.concept}
                  className="flex items-center justify-between rounded-lg bg-slate-50 px-3.5 py-2.5 text-sm"
                >
                  <span className="font-medium text-slate-800">{item.concept}</span>
                  <span className="rounded-full bg-amber-100 px-2.5 py-0.5 text-xs font-semibold text-amber-800">
                    {item.occurrences}x
                  </span>
                </li>
              ))}
            </ul>
          )}
        </section>
      </div>

      <SkillInsightsPanel
        strongAreas={skills?.strongAreas || []}
        weakAreas={skills?.weakAreas || []}
        learningRecommendations={skills?.learningRecommendations || []}
      />
    </div>
  );
}
