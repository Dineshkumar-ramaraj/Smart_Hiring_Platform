import { ClipboardList } from 'lucide-react';
import EmptyState from '../common/EmptyState.jsx';

const STATUS_BADGE = {
  COMPLETED: 'bg-emerald-50 text-emerald-700',
  IN_PROGRESS: 'bg-indigo-50 text-indigo-700',
  INTERRUPTED: 'bg-amber-50 text-amber-700',
  DRAFT: 'bg-slate-100 text-slate-700',
};

export default function RecentInterviewsTable({ interviews = [] }) {
  return (
    <section className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="mb-4 flex items-center justify-between">
        <div>
          <h2 className="text-base font-semibold text-slate-900">Recent Interviews</h2>
          <p className="text-xs text-slate-500">Your latest practice sessions and scores</p>
        </div>
      </div>

      {interviews.length === 0 ? (
        <EmptyState
          icon={ClipboardList}
          title="No interviews started yet"
          description="Once you start a technical, HR, or coding mock interview, your recent sessions will be listed here."
        />
      ) : (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs uppercase text-slate-500">
                <th className="pb-3 font-semibold">Interview</th>
                <th className="pb-3 font-semibold">Role</th>
                <th className="pb-3 font-semibold">Difficulty</th>
                <th className="pb-3 font-semibold">Status</th>
                <th className="pb-3 text-right font-semibold">Score</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {interviews.map((item) => (
                <tr key={item.id} className="hover:bg-slate-50/70">
                  <td className="py-3 font-medium text-slate-900">{item.title}</td>
                  <td className="py-3 text-slate-600">{item.jobRole}</td>
                  <td className="py-3 text-slate-600">{item.difficulty}</td>
                  <td className="py-3">
                    <span
                      className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${
                        STATUS_BADGE[item.status] || 'bg-slate-100 text-slate-700'
                      }`}
                    >
                      {item.status}
                    </span>
                  </td>
                  <td className="py-3 text-right font-semibold text-slate-900">
                    {item.overallScore !== null && item.overallScore !== undefined
                      ? `${item.overallScore}%`
                      : '—'}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </section>
  );
}
