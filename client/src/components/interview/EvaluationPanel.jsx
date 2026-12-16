import { AlertTriangle, CheckCircle2, Lightbulb, Pause, Play, Square, Volume2 } from 'lucide-react';
import Button from '../common/Button.jsx';

export default function EvaluationPanel({
  evaluation,
  hasMoreQuestions,
  onNextQuestion,
  onFinishInterview,
  finishing = false,
  speechSynthesis = null,
}) {
  if (!evaluation) return null;

  const score = Math.round(evaluation.overallScore ?? 0);
  const scoreBadgeClass =
    score >= 75
      ? 'bg-emerald-50 text-emerald-700 border-emerald-200'
      : score >= 55
        ? 'bg-amber-50 text-amber-800 border-amber-200'
        : 'bg-rose-50 text-rose-700 border-rose-200';

  const dimensions = Object.entries(evaluation.dimensionScores || {});

  function buildFeedbackSpeechText() {
    const strengthsText = (evaluation.strengths || []).slice(0, 2).join('. ');
    const improvementsText = (evaluation.suggestions || evaluation.weaknesses || [])
      .slice(0, 2)
      .join('. ');
    return `Your score is ${score} out of 100. Strengths: ${strengthsText || 'None noted'}. Suggestions: ${improvementsText || 'Keep practicing'}.`;
  }

  return (
    <section className="space-y-5 rounded-2xl border border-slate-200 bg-white p-6 shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 pb-4">
        <div>
          <h2 className="text-lg font-bold text-slate-900">AI Answer Evaluation</h2>
          <p className="text-xs text-slate-500">
            Structured feedback based on expected concepts and your response
          </p>
        </div>

        <div className="flex items-center gap-3">
          {speechSynthesis?.supported && (
            <div className="flex items-center gap-1.5">
              {!speechSynthesis.speaking ? (
                <Button
                  variant="secondary"
                  onClick={() => speechSynthesis.speak(buildFeedbackSpeechText())}
                >
                  <Volume2 className="h-4 w-4 text-indigo-600" />
                  <span>Listen to Feedback</span>
                </Button>
              ) : (
                <>
                  {speechSynthesis.paused ? (
                    <Button variant="secondary" onClick={speechSynthesis.resume}>
                      <Play className="h-4 w-4 text-indigo-600" />
                      <span>Resume</span>
                    </Button>
                  ) : (
                    <Button variant="secondary" onClick={speechSynthesis.pause}>
                      <Pause className="h-4 w-4 text-indigo-600" />
                      <span>Pause</span>
                    </Button>
                  )}
                  <Button variant="secondary" onClick={speechSynthesis.stop}>
                    <Square className="h-4 w-4 text-rose-600" />
                    <span>Stop</span>
                  </Button>
                </>
              )}
            </div>
          )}

          <span className={`rounded-xl border px-4 py-2 text-lg font-bold ${scoreBadgeClass}`}>
            {score} / 100
          </span>
        </div>
      </div>

      {dimensions.length > 0 && (
        <div className="grid gap-3 sm:grid-cols-3">
          {dimensions.map(([key, val]) => (
            <div key={key} className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5">
              <p className="text-xs capitalize text-slate-500">{key.replace(/_/g, ' ')}</p>
              <p className="mt-1 text-base font-bold text-slate-900">{Math.round(val)}%</p>
            </div>
          ))}
        </div>
      )}

      <div className="grid gap-4 sm:grid-cols-2">
        <div className="rounded-xl bg-emerald-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-emerald-800">
            <CheckCircle2 className="h-4 w-4" />
            <span>Strengths</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-emerald-950">
            {(evaluation.strengths || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
          </ul>
        </div>

        <div className="rounded-xl bg-amber-50/70 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-amber-800">
            <AlertTriangle className="h-4 w-4" />
            <span>Areas to Improve</span>
          </div>
          <ul className="mt-2 list-disc space-y-1 pl-4 text-sm text-amber-950">
            {(evaluation.weaknesses || []).map((item) => (
              <li key={item}>{item}</li>
            ))}
            {(evaluation.missingConcepts || []).map((concept) => (
              <li key={`miss-${concept}`}>Missing concept: {concept}</li>
            ))}
          </ul>
        </div>
      </div>

      {evaluation.improvedAnswer && (
        <div className="rounded-xl border border-indigo-200 bg-indigo-50/50 p-4">
          <div className="flex items-center gap-1.5 text-xs font-semibold uppercase text-indigo-800">
            <Lightbulb className="h-4 w-4" />
            <span>Improved Sample Answer</span>
          </div>
          <p className="mt-2 text-sm leading-relaxed text-slate-800">{evaluation.improvedAnswer}</p>
        </div>
      )}

      <div className="flex justify-end gap-3 pt-2">
        {hasMoreQuestions ? (
          <Button onClick={onNextQuestion}>Next Question</Button>
        ) : (
          <Button onClick={onFinishInterview} loading={finishing}>
            Complete Interview
          </Button>
        )}
      </div>
    </section>
  );
}
