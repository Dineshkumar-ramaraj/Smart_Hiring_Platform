import { Award, Code2, Cpu, MessageSquare, Puzzle } from 'lucide-react';
import StatCard from '../dashboard/StatCard.jsx';

export default function ScoreSummaryCards({ overallScore = 0, categoryScores = {} }) {
  return (
    <section className="grid gap-4 sm:grid-cols-2 lg:grid-cols-5">
      <StatCard
        title="Overall Score"
        value={`${Math.round(overallScore)}%`}
        subtitle="Final interview rating"
        icon={Award}
        accent="indigo"
      />
      <StatCard
        title="Technical"
        value={`${Math.round(categoryScores.technical ?? 0)}%`}
        subtitle="Conceptual depth"
        icon={Cpu}
        accent="violet"
      />
      <StatCard
        title="Communication"
        value={`${Math.round(categoryScores.communication ?? 0)}%`}
        subtitle="Clarity & structure"
        icon={MessageSquare}
        accent="emerald"
      />
      <StatCard
        title="Problem Solving"
        value={`${Math.round(categoryScores.problem_solving ?? 0)}%`}
        subtitle="Trade-offs & reasoning"
        icon={Puzzle}
        accent="amber"
      />
      <StatCard
        title="Coding"
        value={`${Math.round(categoryScores.coding ?? 0)}%`}
        subtitle="Implementation score"
        icon={Code2}
        accent="indigo"
      />
    </section>
  );
}
