import { Send } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function AnswerEditor({
  value,
  onChange,
  onSubmit,
  submitting = false,
  disabled = false,
}) {
  function handleSubmit(e) {
    e.preventDefault();
    if (!value.trim() || submitting || disabled) return;
    onSubmit(value.trim());
  }

  return (
    <form onSubmit={handleSubmit} className="rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex items-center justify-between">
        <label htmlFor="interview-answer" className="text-sm font-semibold text-slate-900">
          Your Answer
        </label>
        <span className="text-xs text-slate-400">{value.length} chars</span>
      </div>

      <textarea
        id="interview-answer"
        rows={6}
        value={value}
        onChange={(e) => onChange(e.target.value)}
        disabled={disabled || submitting}
        placeholder="Explain your approach clearly, including architecture, trade-offs, and concrete examples..."
        className="mt-3 w-full rounded-xl border border-slate-300 px-4 py-3 text-sm text-slate-900 outline-none focus:border-indigo-500 focus:ring-2 focus:ring-indigo-200 disabled:bg-slate-50"
      />

      <div className="mt-4 flex justify-end">
        <Button
          type="submit"
          loading={submitting}
          disabled={disabled || value.trim().length < 2}
        >
          <Send className="h-4 w-4" />
          <span>Submit Answer</span>
        </Button>
      </div>
    </form>
  );
}
