import { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { Award, CheckCircle2, RefreshCw } from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import InterviewFocusLayout from '../layouts/InterviewFocusLayout.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import QuestionCard from '../components/interview/QuestionCard.jsx';
import VoiceControls from '../components/interview/VoiceControls.jsx';
import AnswerEditor from '../components/interview/AnswerEditor.jsx';
import EvaluationPanel from '../components/interview/EvaluationPanel.jsx';

export default function LiveInterviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const streamAbortRef = useRef(null);

  const speechSynthesis = useSpeechSynthesis();
  const speechRecognition = useSpeechRecognition();
  const speechSynthesisRef = useRef(speechSynthesis);
  const speechRecognitionRef = useRef(speechRecognition);
  speechSynthesisRef.current = speechSynthesis;
  speechRecognitionRef.current = speechRecognition;

  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [streaming, setStreaming] = useState(false);
  const [streamedText, setStreamedText] = useState('');
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [usedVoiceInput, setUsedVoiceInput] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [latestEvaluation, setLatestEvaluation] = useState(null);
  const [finishing, setFinishing] = useState(false);
  const [remainingSeconds, setRemainingSeconds] = useState(null);

  const requestNextQuestion = useCallback(async (interviewId, interviewMode = 'TEXT') => {
    streamAbortRef.current?.abort();
    speechSynthesisRef.current.stop();
    speechRecognitionRef.current.stopListening();

    const controller = new AbortController();
    streamAbortRef.current = controller;

    setStreaming(true);
    setStreamedText('');
    setLatestEvaluation(null);
    setAnswerText('');
    setUsedVoiceInput(false);

    try {
      await interviewApi.streamNextQuestion(interviewId, {
        signal: controller.signal,
        onToken: (token) => {
          setStreamedText((prev) => prev + token);
        },
        onComplete: (result) => {
          setActiveQuestion(result.question);
          const fullQuestionText = result.question?.question || '';
          setStreamedText(fullQuestionText);
          setStreaming(false);
          if (
            interviewMode === 'VOICE' &&
            speechSynthesisRef.current.supported &&
            fullQuestionText
          ) {
            speechSynthesisRef.current.speak(fullQuestionText);
          }
        },
        onError: (msg) => {
          setStreaming(false);
          toast.error(msg);
        },
      });
    } catch (err) {
      if (err.name !== 'AbortError') {
        setStreaming(false);
        toast.error(getFriendlyErrorMessage(err, 'Unable to stream next question'));
      }
    }
  }, []);

  const loadInterview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await interviewApi.getById(id);
      const data = res.data?.interview;
      setInterview(data);

      if (data.status === 'COMPLETED') {
        setLoading(false);
        return;
      }

      const unanswered = data.questions?.find((q) => !q.answer);
      if (unanswered) {
        setActiveQuestion(unanswered);
        setStreamedText(unanswered.question);
      } else if ((data.questions?.length || 0) < data.totalQuestions) {
        await requestNextQuestion(data.id, data.interviewMode);
      } else {
        const lastQuestion = data.questions[data.questions.length - 1];
        setActiveQuestion(lastQuestion);
        setStreamedText(lastQuestion?.question || '');
        setLatestEvaluation(lastQuestion?.answer?.evaluation || null);
      }
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load interview session'));
    } finally {
      setLoading(false);
    }
  }, [id, requestNextQuestion]);

  useEffect(() => {
    loadInterview();
    return () => streamAbortRef.current?.abort();
  }, [loadInterview]);

  useEffect(() => {
    if (!interview || interview.status === 'COMPLETED') {
      setRemainingSeconds(null);
      return undefined;
    }

    const durationMinutes = Number(interview.duration || 30);
    const startMs = interview.startedAt
      ? new Date(interview.startedAt).getTime()
      : Date.now();
    const endMs = startMs + durationMinutes * 60 * 1000;

    const updateTimer = () => {
      const secs = Math.max(0, Math.floor((endMs - Date.now()) / 1000));
      setRemainingSeconds(secs);
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);
    return () => clearInterval(intervalId);
  }, [interview]);

  function handleTranscriptFinalized(transcriptChunk) {
    setUsedVoiceInput(true);
    setAnswerText((prev) => (prev.trim() ? `${prev.trim()} ${transcriptChunk}` : transcriptChunk));
  }

  async function handleAnswerSubmit(cleanAnswer) {
    if (!activeQuestion) return;
    speechRecognition.stopListening();
    speechSynthesis.stop();

    setSubmittingAnswer(true);
    try {
      const res = await interviewApi.submitAnswer(id, {
        questionId: activeQuestion.id,
        answerText: cleanAnswer,
        answerMode: usedVoiceInput ? 'VOICE' : 'TEXT',
      });
      const evaluation = res.data?.evaluation;
      setLatestEvaluation(evaluation);
      setInterview((prev) => {
        if (!prev) return prev;
        const exists = prev.questions?.some((q) => q.id === activeQuestion.id);
        const updatedQuestions = exists
          ? prev.questions.map((q) =>
              q.id === activeQuestion.id
                ? { ...q, answer: { ...res.data.answer, evaluation } }
                : q
            )
          : [
              ...(prev.questions || []),
              { ...activeQuestion, answer: { ...res.data.answer, evaluation } },
            ];
        return { ...prev, questions: updatedQuestions };
      });
      toast.success('Answer evaluated!');
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Unable to submit answer'));
    } finally {
      setSubmittingAnswer(false);
    }
  }

  async function handleFinishInterview() {
    speechSynthesis.stop();
    speechRecognition.stopListening();
    setFinishing(true);
    try {
      const res = await interviewApi.finish(id);
      setInterview((prev) => ({ ...prev, ...res.data?.interview }));
      toast.success('Interview completed!');
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Failed to finalize interview'));
    } finally {
      setFinishing(false);
    }
  }

  async function handleSaveAndExit() {
    streamAbortRef.current?.abort();
    speechSynthesis.stop();
    speechRecognition.stopListening();
    if (interview && interview.status !== 'COMPLETED') {
      try {
        await interviewApi.pause(id);
      } catch {
        // Non-blocking exit
      }
    }
    navigate('/interviews');
  }

  if (loading) {
    return (
      <InterviewFocusLayout title="Loading Interview..." onSaveAndExit={() => navigate('/interviews')}>
        <LoadingSpinner label="Preparing your interview environment..." />
      </InterviewFocusLayout>
    );
  }

  if (error) {
    return (
      <InterviewFocusLayout title="Interview Unavailable" onSaveAndExit={() => navigate('/interviews')}>
        <div className="rounded-2xl border border-rose-200 bg-rose-50 p-8 text-center">
          <p className="text-sm font-semibold text-rose-800">{error}</p>
          <Button variant="secondary" className="mt-4" onClick={loadInterview}>
            <RefreshCw className="h-4 w-4" />
            <span>Retry</span>
          </Button>
        </div>
      </InterviewFocusLayout>
    );
  }

  const answeredCount = interview?.questions?.filter((q) => q.answer).length || 0;
  const totalQuestions = interview?.totalQuestions || 5;
  const currentNumber = activeQuestion?.order || Math.min(answeredCount + 1, totalQuestions);
  const hasMoreQuestions = currentNumber < totalQuestions;
  const formattedTimer =
    remainingSeconds !== null
      ? `${String(Math.floor(remainingSeconds / 60)).padStart(2, '0')}:${String(
          remainingSeconds % 60
        ).padStart(2, '0')}`
      : null;

  return (
    <InterviewFocusLayout
      title={interview?.title}
      progressText={`${interview?.jobRole} · ${answeredCount} of ${totalQuestions} answered`}
      timerText={formattedTimer}
      onSaveAndExit={handleSaveAndExit}
    >
      {interview?.status === 'COMPLETED' ? (
        <section className="space-y-6 rounded-2xl border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl bg-emerald-50 text-emerald-600">
            <Award className="h-7 w-7" />
          </div>
          <div>
            <h1 className="text-2xl font-bold text-slate-900">Interview Completed</h1>
            <p className="mt-1 text-sm text-slate-600">
              Final Overall Score:{' '}
              <span className="font-bold text-indigo-600">{interview.overallScore ?? 0}%</span>
            </p>
          </div>

          <div className="space-y-3 text-left">
            {(interview.questions || []).map((q) => (
              <div key={q.id} className="rounded-xl border border-slate-200 p-4">
                <div className="flex items-center justify-between gap-2">
                  <p className="text-sm font-semibold text-slate-900">
                    Q{q.order}: {q.question}
                  </p>
                  <span className="inline-flex items-center gap-1 rounded-full bg-indigo-50 px-2.5 py-0.5 text-xs font-semibold text-indigo-700">
                    <CheckCircle2 className="h-3.5 w-3.5" />
                    {Math.round(q.answer?.evaluation?.overallScore ?? 0)}%
                  </span>
                </div>
                {q.answer?.answerText && (
                  <p className="mt-2 text-xs text-slate-600">Your answer: {q.answer.answerText}</p>
                )}
              </div>
            ))}
          </div>

          <div className="flex justify-center gap-3">
            <Link
              to={`/interviews/${id}/report`}
              className="rounded-lg bg-indigo-600 px-4 py-2 text-sm font-semibold text-white hover:bg-indigo-700"
            >
              View Performance Report
            </Link>
            <Link
              to="/interviews"
              className="rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50"
            >
              All Interviews
            </Link>
          </div>
        </section>
      ) : (
        <div className="space-y-6">
          <QuestionCard
            questionNumber={currentNumber}
            totalQuestions={totalQuestions}
            questionText={streamedText}
            category={activeQuestion?.category}
            difficulty={activeQuestion?.difficulty || interview?.difficulty}
            isFollowUp={activeQuestion?.isFollowUp}
            streaming={streaming}
          />

          {!latestEvaluation ? (
            <>
              <VoiceControls
                questionText={streamedText}
                speechSynthesis={speechSynthesis}
                speechRecognition={speechRecognition}
                onTranscriptFinalized={handleTranscriptFinalized}
                disabled={streaming || !activeQuestion}
              />

              <AnswerEditor
                value={answerText}
                onChange={setAnswerText}
                onSubmit={handleAnswerSubmit}
                submitting={submittingAnswer}
                disabled={streaming || !activeQuestion}
              />
            </>
          ) : (
            <EvaluationPanel
              evaluation={latestEvaluation}
              hasMoreQuestions={hasMoreQuestions}
              onNextQuestion={() => requestNextQuestion(id, interview?.interviewMode)}
              onFinishInterview={handleFinishInterview}
              finishing={finishing}
              speechSynthesis={speechSynthesis}
            />
          )}
        </div>
      )}
    </InterviewFocusLayout>
  );
}
