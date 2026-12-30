import { useCallback, useContext, useEffect, useRef, useState } from 'react';
import { Link, useLocation, useNavigate, useParams } from 'react-router-dom';
import Editor from '@monaco-editor/react';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';
import Chip from '@mui/material/Chip';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import Divider from '@mui/material/Divider';
import Drawer from '@mui/material/Drawer';
import FormControl from '@mui/material/FormControl';
import IconButton from '@mui/material/IconButton';
import InputLabel from '@mui/material/InputLabel';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Tooltip from '@mui/material/Tooltip';
import Typography from '@mui/material/Typography';
import {
  AlertCircle,
  Award,
  CheckCircle2,
  Code2,
  Flag,
  Info,
  MessageSquare,
  RefreshCw,
  ShieldAlert,
  X,
} from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import { AuthContext } from '../context/AuthContext.jsx';
import { useSpeechSynthesis } from '../hooks/useSpeechSynthesis.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import { takeRetainedMediaStream, useMediaDevices } from '../hooks/useMediaDevices.js';
import { useNetworkPing } from '../hooks/useNetworkPing.js';
import { useProctoring } from '../hooks/useProctoring.js';
import { useColorMode } from '../theme/ThemeContext.jsx';
import InterviewFocusLayout from '../layouts/InterviewFocusLayout.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import QuestionCard from '../components/interview/QuestionCard.jsx';
import VoiceControls from '../components/interview/VoiceControls.jsx';
import AnswerEditor from '../components/interview/AnswerEditor.jsx';
import VideoTile from '../components/studio/VideoTile.jsx';
import StudioCallDock from '../components/studio/StudioCallDock.jsx';
import SystemDesignWhiteboard from '../components/studio/SystemDesignWhiteboard.jsx';

const CODE_TEMPLATES = {
  javascript: `function solve(input) {\n  // Your solution logic will go here\n\n  return "";\n}\n`,
  python: `def solve(input_data):\n    # Your solution logic will go here\n    pass\n`,
  java: `import java.util.*;\n\npublic class Main {\n    public static void main(String[] args) {\n        // Your solution logic will go here\n    }\n}\n`,
  cpp: `#include <iostream>\nusing namespace std;\n\nint main() {\n    // Your solution logic will go here\n    return 0;\n}\n`,
};

function pickAiPersona(interview) {
  const isHr = /hr|behavioral/i.test(interview?.interviewType || '');
  if (isHr) {
    return {
      name: 'Priya Nair',
      role: 'AI Behavioral Interviewer',
      initials: 'PN',
    };
  }
  return {
    name: 'Rohan Kulkarni',
    role: 'AI Technical Interviewer',
    initials: 'RK',
  };
}

export default function LiveInterviewPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const location = useLocation();
  const auth = useContext(AuthContext);
  const user = auth?.user || null;
  const { mode } = useColorMode();

  const streamAbortRef = useRef(null);
  const streamSeqRef = useRef(0);
  const mountedRef = useRef(true);
  const restorePermissionsRef = useRef(false);
  const violationTerminationRef = useRef(false);
  const mediaCleanupTimerRef = useRef(null);

  const speechSynthesis = useSpeechSynthesis();
  const speechRecognition = useSpeechRecognition();
  const speechSynthesisRef = useRef(speechSynthesis);
  const speechRecognitionRef = useRef(speechRecognition);
  speechSynthesisRef.current = speechSynthesis;
  speechRecognitionRef.current = speechRecognition;

  const media = useMediaDevices({ preserveOnUnmount: true });
  const pingInfo = useNetworkPing(15000, true);

  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  const [streaming, setStreaming] = useState(false);
  const [streamError, setStreamError] = useState(null);
  const [streamedText, setStreamedText] = useState('');
  const [activeQuestion, setActiveQuestion] = useState(null);
  const [answerText, setAnswerText] = useState('');
  const [usedVoiceInput, setUsedVoiceInput] = useState(false);
  const [submittingAnswer, setSubmittingAnswer] = useState(false);
  const [evalError, setEvalError] = useState(null);
  const [lastSubmittedAnswer, setLastSubmittedAnswer] = useState('');
  const [reportPending, setReportPending] = useState(false);
  const [retryingReport, setRetryingReport] = useState(false);
  const [elapsedSeconds, setElapsedSeconds] = useState(0);
  const autoVoiceQuestionRef = useRef(null);
  const autoListenTimerRef = useRef(null);
  const autoSubmitTimerRef = useRef(null);
  const usedVoiceInputRef = useRef(false);

  // Studio UX states
  const [chatOpen, setChatOpen] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [centerTab, setCenterTab] = useState('answer'); // 'answer' | 'code'
  const [codeLang, setCodeLang] = useState('javascript');
  const [codeByLang, setCodeByLang] = useState(CODE_TEMPLATES);

  const proctoring = useProctoring({
    active: Boolean(interview && interview.status !== 'COMPLETED'),
    onViolation: ({ count }) => {
      if (count >= 4) {
        if (violationTerminationRef.current) return;
        violationTerminationRef.current = true;
        toast.error('Interview terminated after 4 tab switches.');
        handleFinishInterview();
        return;
      }
      toast.error(`Warning ${count} of 3: stay on the interview page. One more switch will end the interview.`);
    },
  });

  // Start camera/mic only if arriving from the lobby with user consent
  useEffect(() => {
    if (mediaCleanupTimerRef.current) {
      clearTimeout(mediaCleanupTimerRef.current);
      mediaCleanupTimerRef.current = null;
    }
    const lobbyState = location.state;
    if (lobbyState?.fromLobby && !restorePermissionsRef.current) {
      restorePermissionsRef.current = true;
      const restorePermissions = async () => {
        const retainedStream = takeRetainedMediaStream();
        if (retainedStream) {
          media.adoptStream(retainedStream);
          return;
        }
        await media.startMedia({
          videoId: lobbyState.preferredCameraId || undefined,
          audioId: lobbyState.preferredMicId || undefined,
          wantVideo: lobbyState.cameraEnabled !== false,
          wantAudio: lobbyState.micEnabled !== false,
        });
      };
      restorePermissions();
      if (lobbyState.isCoding) {
        setCenterTab('code');
      }
    }
    return () => {
      mediaCleanupTimerRef.current = setTimeout(() => {
        media.stopStream();
        mediaCleanupTimerRef.current = null;
      }, 0);
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const requestNextQuestion = useCallback(async (interviewId, interviewMode = 'TEXT') => {
    streamAbortRef.current?.abort();
    speechSynthesisRef.current.stop();
    speechRecognitionRef.current.stopListening();

    const seq = ++streamSeqRef.current;
    const controller = new AbortController();
    streamAbortRef.current = controller;

    setStreaming(true);
    setStreamError(null);
    setStreamedText('');
    setEvalError(null);
    setAnswerText('');
    setUsedVoiceInput(false);
    usedVoiceInputRef.current = false;

    try {
      await interviewApi.streamNextQuestion(interviewId, {
        signal: controller.signal,
        onToken: (token) => {
          if (streamSeqRef.current !== seq || !mountedRef.current) return;
          setStreamedText((prev) => prev + token);
        },
        onComplete: (result) => {
          if (streamSeqRef.current !== seq || !mountedRef.current) return;
          setActiveQuestion(result.question);
          const fullQuestionText = result.question?.question || '';
          setStreamedText(fullQuestionText);
          setStreaming(false);
          setStreamError(null);
        },
        onError: (msg) => {
          if (streamSeqRef.current !== seq || !mountedRef.current) return;
          setStreaming(false);
          setStreamError(msg || 'Unable to generate the next question right now.');
          toast.error(msg || 'Unable to generate the next question right now.');
        },
      });
    } catch (err) {
      if (err.name !== 'AbortError' && streamSeqRef.current === seq && mountedRef.current) {
        const message = getFriendlyErrorMessage(err, 'Unable to stream next question');
        setStreaming(false);
        setStreamError(message);
        toast.error(message);
      }
    }
  }, []);

  const loadInterview = useCallback(async () => {
    setLoading(true);
    setError(null);
    setStreamError(null);
    try {
      const res = await interviewApi.getById(id);
      if (!mountedRef.current) return;
      const data = res.data?.interview;
      setInterview(data);

      if (data.interviewMode === 'CODING') {
        setCenterTab('code');
      }

      if (data.status === 'COMPLETED') {
        setReportPending(!data.report);
        setLoading(false);
        return;
      }

      const unanswered = data.questions?.find((q) => !q.answer);
      const answeredWithoutEval = data.questions?.find((q) => q.answer && !q.answer.evaluation);

      if (unanswered) {
        setActiveQuestion(unanswered);
        setStreamedText(unanswered.question);
        setLoading(false);
      } else if (answeredWithoutEval) {
        setActiveQuestion(answeredWithoutEval);
        setStreamedText(answeredWithoutEval.question);
        setAnswerText(answeredWithoutEval.answer.answerText || '');
        setLastSubmittedAnswer(answeredWithoutEval.answer.answerText || '');
        setEvalError('Your answer was saved, but AI evaluation did not finish. Please retry evaluation.');
        setLoading(false);
      } else if ((data.questions?.length || 0) < data.totalQuestions) {
        setLoading(false);
        await requestNextQuestion(data.id, data.interviewMode);
      } else {
        try {
          const finishRes = await interviewApi.finish(data.id);
          const finished = finishRes.data?.interview;
          if (!mountedRef.current) return;
          setInterview((prev) => ({ ...prev, ...finished }));
          setReportPending(Boolean(finished?.reportPending) || !finished?.report);
          if (finished?.report) navigate(`/interviews/${data.id}/report`);
        } catch (finishError) {
          if (!mountedRef.current) return;
          setError(getFriendlyErrorMessage(finishError, 'Unable to finalize interview'));
        } finally {
          if (mountedRef.current) setLoading(false);
        }
      }
    } catch (err) {
      if (!mountedRef.current) return;
      setError(getFriendlyErrorMessage(err, 'Unable to load interview session'));
      setLoading(false);
    }
  }, [id, navigate, requestNextQuestion]);

  useEffect(() => {
    mountedRef.current = true;
    loadInterview();
    return () => {
      mountedRef.current = false;
      if (autoSubmitTimerRef.current) clearTimeout(autoSubmitTimerRef.current);
      streamAbortRef.current?.abort();
    };
  }, [loadInterview]);

  useEffect(() => {
    if (!interview || interview.status === 'COMPLETED') {
      setElapsedSeconds(0);
      return undefined;
    }

    const startMs = interview.startedAt
      ? new Date(interview.startedAt).getTime()
      : Date.now();

    const updateTimer = () => {
      setElapsedSeconds(Math.max(0, Math.floor((Date.now() - startMs) / 1000)));
    };

    updateTimer();
    const intervalId = setInterval(updateTimer, 1000);
    return () => clearInterval(intervalId);
  }, [interview]);

  useEffect(() => {
    if (!activeQuestion || streaming || interview?.status === 'COMPLETED') return undefined;
    const voiceMode = interview?.interviewMode === 'VOICE' || interview?.interviewMode === 'MIXED';
    if (!voiceMode) return undefined;

    const questionKey = activeQuestion.id || `${activeQuestion.order}-${streamedText}`;
    if (autoVoiceQuestionRef.current === questionKey) return undefined;
    autoVoiceQuestionRef.current = questionKey;

    const beginListening = () => {
      if (!mountedRef.current) return;
      if (autoListenTimerRef.current) clearTimeout(autoListenTimerRef.current);
      autoListenTimerRef.current = setTimeout(() => {
        if (
          mountedRef.current &&
          speechRecognitionRef.current.supported &&
          !speechRecognitionRef.current.listening
        ) {
          speechRecognitionRef.current.startListening(
            handleTranscriptFinalized,
            handleSpeechActivity
          );
        }
      }, 500);
    };

    if (speechSynthesisRef.current.supported && streamedText) {
      speechSynthesisRef.current.speak(streamedText, beginListening);
    } else {
      beginListening();
    }

    return () => {
      if (autoListenTimerRef.current) {
        clearTimeout(autoListenTimerRef.current);
        autoListenTimerRef.current = null;
      }
    };
  }, [activeQuestion, streaming, interview?.status, interview?.interviewMode, streamedText]);

  function handleTranscriptFinalized(transcriptChunk) {
    setUsedVoiceInput(true);
    usedVoiceInputRef.current = true;
    setAnswerText((prev) => {
      const nextAnswer = prev.trim()
        ? `${prev.trim()} ${transcriptChunk}`
        : transcriptChunk;

      if (autoSubmitTimerRef.current) {
        clearTimeout(autoSubmitTimerRef.current);
      }
      if (nextAnswer.trim().length >= 2 && !submittingAnswer) {
        autoSubmitTimerRef.current = setTimeout(() => {
          if (mountedRef.current) {
            handleAnswerSubmit(nextAnswer.trim());
          }
        }, 10000);
      }
      return nextAnswer;
    });
  }

  function handleSpeechActivity() {
    if (autoSubmitTimerRef.current) {
      clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }
  }

  async function handleAnswerSubmit(cleanAnswer) {
    if (!activeQuestion) return;
    if (autoSubmitTimerRef.current) {
      clearTimeout(autoSubmitTimerRef.current);
      autoSubmitTimerRef.current = null;
    }
    speechRecognition.stopListening();
    speechSynthesis.stop();

    setSubmittingAnswer(true);
    setEvalError(null);
    setLastSubmittedAnswer(cleanAnswer);
    try {
      const res = await interviewApi.submitAnswer(id, {
        questionId: activeQuestion.id,
        answerText: cleanAnswer,
        answerMode: usedVoiceInputRef.current ? 'VOICE' : 'TEXT',
      });
      const evaluation = res.data?.evaluation || null;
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

      if (evaluation) {
        toast.success('Answer saved.');
        if ((activeQuestion.order || 1) < (interview?.totalQuestions || 5)) {
          await requestNextQuestion(id, interview?.interviewMode);
        } else {
          const finished = await handleFinishInterview();
          if (finished?.report) navigate(`/interviews/${id}/report`);
        }
      } else {
        setEvalError(
          'Your answer was saved, but the AI evaluation is unavailable right now. Please retry.'
        );
      }
    } catch (err) {
      const message = getFriendlyErrorMessage(err, 'Unable to submit answer');
      setEvalError(message);
      toast.error(message);
    } finally {
      setSubmittingAnswer(false);
    }
  }

  async function handleSubmitCodeAnswer() {
    const code = codeByLang[codeLang] || '';
    const payloadText = `[Language: ${codeLang}]\n\`\`\`${codeLang}\n${code}\n\`\`\`\n\n${answerText.trim()}`.trim();
    await handleAnswerSubmit(payloadText);
  }

  async function handleFinishInterview() {
    speechSynthesis.stop();
    speechRecognition.stopListening();
    media.stopStream();
    proctoring.exitFullscreen();
    try {
      const res = await interviewApi.finish(id);
      const finished = res.data?.interview;
      setInterview((prev) => ({ ...prev, ...finished }));
      setReportPending(Boolean(finished?.reportPending) || !finished?.report);
      toast.success('Interview completed!');
      return finished;
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Failed to finalize interview'));
      return null;
    }
  }

  async function handleRetryReport() {
    setRetryingReport(true);
    try {
      const res = await interviewApi.retryReport(id);
      const report = res.data?.report || null;
      setInterview((prev) => ({ ...prev, report }));
      setReportPending(!report);
      if (report) {
        toast.success('Performance report generated!');
      }
    } catch (err) {
      toast.error(getFriendlyErrorMessage(err, 'Unable to generate report right now'));
    } finally {
      setRetryingReport(false);
    }
  }

  async function handleSaveAndExit() {
    streamAbortRef.current?.abort();
    speechSynthesis.stop();
    speechRecognition.stopListening();
    media.stopStream();
    proctoring.exitFullscreen();
    if (interview && interview.status !== 'COMPLETED') {
      try {
        await interviewApi.pause(id);
      } catch {
        // Non-blocking exit
      }
    }
    navigate('/interviews');
  }

  function handleDockToggleMic() {
    if (media.stream) {
      media.toggleMic();
    } else if (speechRecognition.supported) {
      if (speechRecognition.listening) speechRecognition.stopListening();
      else speechRecognition.startListening(
        handleTranscriptFinalized,
        handleSpeechActivity
      );
    }
  }

  function handleDockToggleCamera() {
    if (media.stream) {
      media.toggleCamera();
    } else {
      media.startMedia({
        videoId: media.selectedCameraId || undefined,
        audioId: media.selectedMicId || undefined,
        wantVideo: true,
        wantAudio: true,
      });
    }
  }

  const aiPersona = pickAiPersona(interview);
  const userInitial = (user?.name || 'Y').charAt(0).toUpperCase();
  const isSystemDesign = /system\s*design/i.test(
    `${interview?.interviewType || ''} ${interview?.jobRole || ''} ${interview?.title || ''}`
  );
  const durationMinutes = Number(interview?.duration || 30);
  const formattedTimer = `${Math.floor(elapsedSeconds / 60)}:${String(elapsedSeconds % 60).padStart(2, '0')} | ${durationMinutes}:00`;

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
        <Paper variant="outlined" sx={{ p: 4, textAlign: 'center', borderColor: 'error.main' }}>
          <Typography variant="body2" fontWeight={600} color="error.main">
            {error}
          </Typography>
          <Button variant="secondary" sx={{ mt: 2 }} onClick={loadInterview}>
            <RefreshCw size={15} />
            <span>Retry</span>
          </Button>
        </Paper>
      </InterviewFocusLayout>
    );
  }

  const answeredCount = interview?.questions?.filter((q) => q.answer).length || 0;
  const totalQuestions = interview?.totalQuestions || 5;
  const currentNumber = activeQuestion?.order || Math.min(answeredCount + 1, totalQuestions);
  const headerRight =
    interview?.status !== 'COMPLETED' ? (
      <Stack direction="row" spacing={1} alignItems="center">
        {proctoring.tabSwitches > 0 && (
          <Chip
            size="small"
            color="warning"
            variant="outlined"
            icon={<ShieldAlert size={13} />}
            label={`${proctoring.tabSwitches} tab switch${proctoring.tabSwitches > 1 ? 'es' : ''}`}
          />
        )}
        <Tooltip title="Report an issue">
          <IconButton
            size="small"
            aria-label="Report issue"
            onClick={() => toast('Issue flagged for session review')}
            sx={{ border: '1px solid', borderColor: 'divider', borderRadius: 2 }}
          >
            <Flag size={14} />
          </IconButton>
        </Tooltip>
      </Stack>
    ) : null;

  if (interview?.status === 'COMPLETED') {
    return (
      <InterviewFocusLayout
        title={interview?.title}
        progressText={`${interview?.jobRole} · Completed`}
        userInitial={userInitial}
        onSaveAndExit={() => navigate('/interviews')}
      >
        <Paper variant="outlined" sx={{ p: { xs: 3, md: 5 }, textAlign: 'center', borderRadius: 3 }}>
          <Box
            sx={{
              mx: 'auto',
              mb: 2,
              display: 'flex',
              height: 56,
              width: 56,
              alignItems: 'center',
              justifyContent: 'center',
              borderRadius: 3,
              bgcolor: 'rgba(16, 185, 129, 0.14)',
              color: 'success.main',
            }}
          >
            <Award size={28} />
          </Box>
          <Typography variant="h5" fontWeight={700}>
            Interview Completed
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Final Overall Score:{' '}
            <Box component="span" fontWeight={700} color="primary.light">
              {interview.overallScore ?? 0}%
            </Box>
          </Typography>

          {reportPending && (
            <Alert
              severity="warning"
              sx={{ mt: 3, maxWidth: 540, mx: 'auto', textAlign: 'left', alignItems: 'center' }}
              action={
                <Button variant="secondary" loading={retryingReport} onClick={handleRetryReport}>
                  <RefreshCw size={14} />
                  <span>Retry Report Generation</span>
                </Button>
              }
            >
              Your final AI performance report is still pending generation.
            </Alert>
          )}

          <Stack spacing={1.5} sx={{ mt: 3, textAlign: 'left' }}>
            {(interview.questions || []).map((q) => (
              <Paper key={q.id} variant="outlined" sx={{ p: 2, borderRadius: 2 }}>
                <Stack direction="row" justifyContent="space-between" alignItems="center" spacing={2}>
                  <Typography variant="body2" fontWeight={600}>
                    Q{q.order}: {q.question}
                  </Typography>
                  <Chip
                    size="small"
                    color="primary"
                    variant="outlined"
                    icon={<CheckCircle2 size={13} />}
                    label={`${Math.round(q.answer?.evaluation?.overallScore ?? 0)}%`}
                  />
                </Stack>
                {q.answer?.answerText && (
                  <Typography variant="caption" color="text.secondary" display="block" sx={{ mt: 1 }}>
                    Your answer: {q.answer.answerText}
                  </Typography>
                )}
              </Paper>
            ))}
          </Stack>

          <Stack direction="row" spacing={1.5} justifyContent="center" sx={{ mt: 4 }}>
            <Button component={Link} to={`/interviews/${id}/report`} variant="primary">
              View Performance Report
            </Button>
            <Button component={Link} to="/interviews" variant="secondary">
              All Interviews
            </Button>
          </Stack>
        </Paper>
      </InterviewFocusLayout>
    );
  }

  return (
    <InterviewFocusLayout
      title={interview?.title}
      progressText={`${interview?.jobRole} · ${answeredCount} of ${totalQuestions} answered`}
      timerText={formattedTimer}
      pingInfo={pingInfo}
      userInitial={userInitial}
      headerRight={headerRight}
      onSaveAndExit={handleSaveAndExit}
      fullBleed
    >
      {/* 3-Pane Studio Workspace matching Scaler Companion layout */}
      <Box
        sx={{
          flex: 1,
          display: 'grid',
          minWidth: 0,
          gridTemplateColumns: isSystemDesign
            ? { xs: '1fr', lg: 'minmax(0, 1fr) 340px' }
            : { xs: '1fr', lg: '340px 1fr 290px' },
          gap: 1.5,
          p: 1.5,
          minHeight: { lg: 'calc(100vh - 130px)' },
        }}
      >
        {/* LEFT PANE: Problem / Question Prompt */}
        {!isSystemDesign && <Paper
          variant="outlined"
          sx={{
            p: 2.5,
            borderRadius: 3,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            gap: 2,
            overflowY: 'auto',
            overflowX: 'hidden',
            maxHeight: { lg: 'calc(100vh - 154px)' },
          }}
        >
          <QuestionCard
            questionNumber={currentNumber}
            totalQuestions={totalQuestions}
            questionText={streamedText}
            category={activeQuestion?.category}
            difficulty={activeQuestion?.difficulty || interview?.difficulty}
            isFollowUp={activeQuestion?.isFollowUp}
            streaming={streaming}
          />

          {activeQuestion?.expectedConcepts?.length > 0 && (
            <Box>
              <Typography variant="caption" fontWeight={700} color="text.secondary" sx={{ textTransform: 'uppercase', letterSpacing: 0.5 }}>
                Key Focus Areas
              </Typography>
              <Stack direction="row" flexWrap="wrap" gap={0.75} sx={{ mt: 1, minWidth: 0, width: '100%' }}>
                {activeQuestion.expectedConcepts.map((c) => (
                  <Chip
                    key={c}
                    size="small"
                    variant="outlined"
                    label={c}
                    sx={{
                      maxWidth: '100%',
                      flex: '0 0 auto',
                      '& .MuiChip-label': { whiteSpace: 'nowrap', overflow: 'hidden', textOverflow: 'ellipsis' },
                    }}
                  />
                ))}
              </Stack>
            </Box>
          )}

          {streamError && (
            <Alert
              severity="error"
              icon={<AlertCircle size={16} />}
              action={
                <Button
                  variant="secondary"
                  onClick={() => requestNextQuestion(id, interview?.interviewMode)}
                >
                  <RefreshCw size={14} />
                  <span>Retry Question Generation</span>
                </Button>
              }
            >
              {streamError}
            </Alert>
          )}
        </Paper>}

        {/* CENTER PANE: Answer Studio / Shared Code Editor / Evaluation */}
        <Paper
          variant="outlined"
          sx={{
            borderRadius: 3,
            minWidth: 0,
            display: 'flex',
            flexDirection: 'column',
            overflow: 'hidden',
            minHeight: 420,
            maxHeight: { lg: 'calc(100vh - 154px)' },
          }}
        >
          {isSystemDesign ? (
            <>
              <SystemDesignWhiteboard
                questionText={streamedText}
                streaming={streaming}
                streamError={streamError}
                onRetry={() => requestNextQuestion(id, interview?.interviewMode)}
              />
              {evalError && (
                <Alert severity="warning" sx={{ m: 1.5 }}>
                  {evalError}
                </Alert>
              )}
              {interview?.interviewMode === 'TEXT' && (
                <Box sx={{ p: 1.5, maxHeight: 300, overflowY: 'auto', borderTop: 1, borderColor: 'divider' }}>
                  <AnswerEditor
                    value={answerText}
                    onChange={setAnswerText}
                    onSubmit={handleAnswerSubmit}
                    submitting={submittingAnswer}
                    disabled={streaming || !activeQuestion}
                  />
                </Box>
              )}
            </>
          ) : (
            <>
              <Stack
                direction="row"
                alignItems="center"
                justifyContent="space-between"
                sx={{ px: 2, borderBottom: 1, borderColor: 'divider' }}
              >
                <Tabs value={centerTab} onChange={(_e, val) => setCenterTab(val)}>
                  <Tab
                    value="answer"
                    icon={<MessageSquare size={14} />}
                    iconPosition="start"
                    label="Response Studio"
                    sx={{ minHeight: 44 }}
                  />
                  <Tab
                    value="code"
                    icon={<Code2 size={14} />}
                    iconPosition="start"
                    label="Code Editor"
                    sx={{ minHeight: 44 }}
                  />
                </Tabs>

                {centerTab === 'code' && (
                  <Select
                    size="small"
                    value={codeLang}
                    onChange={(e) => setCodeLang(e.target.value)}
                    aria-label="Editor language"
                    sx={{ minWidth: 130, my: 0.5 }}
                  >
                    <MenuItem value="javascript">JavaScript</MenuItem>
                    <MenuItem value="python">Python</MenuItem>
                    <MenuItem value="java">Java</MenuItem>
                    <MenuItem value="cpp">C++</MenuItem>
                  </Select>
                )}
              </Stack>

              <Box sx={{ flex: 1, overflowY: 'auto', p: centerTab === 'code' ? 0 : 2.5, display: 'flex', flexDirection: 'column', gap: 2 }}>
                {evalError && (
                  <Box sx={{ px: centerTab === 'code' ? 2 : 0, pt: centerTab === 'code' ? 2 : 0 }}>
                    <Alert
                      severity="warning"
                      action={
                        <Button
                          variant="secondary"
                          loading={submittingAnswer}
                          onClick={() => handleAnswerSubmit(lastSubmittedAnswer || answerText)}
                        >
                          <RefreshCw size={14} />
                          <span>Retry Evaluation</span>
                        </Button>
                      }
                    >
                      {evalError}
                    </Alert>
                  </Box>
                )}

                {centerTab === 'code' ? (
                  <Box sx={{ flex: 1, display: 'flex', flexDirection: 'column', minHeight: 360 }}>
                    <Box sx={{ flex: 1, minHeight: 320 }}>
                      <Editor
                        height="100%"
                        language={codeLang}
                        theme={mode === 'dark' ? 'vs-dark' : 'vs-light'}
                        value={codeByLang[codeLang] || ''}
                        onChange={(val) =>
                          setCodeByLang((prev) => ({ ...prev, [codeLang]: val ?? '' }))
                        }
                        options={{
                          minimap: { enabled: false },
                          fontSize: 13,
                          scrollBeyondLastLine: false,
                          automaticLayout: true,
                          tabSize: 2,
                        }}
                      />
                    </Box>
                    <Stack
                      direction={{ xs: 'column', sm: 'row' }}
                      justifyContent="space-between"
                      alignItems={{ sm: 'center' }}
                      spacing={1.5}
                      sx={{ px: 2, py: 1.25, borderTop: 1, borderColor: 'divider', bgcolor: 'background.default' }}
                    >
                      <Stack direction="row" spacing={1} alignItems="center" color="text.secondary">
                        <Info size={14} />
                        <Typography variant="caption">
                          The editor content is shared with {aiPersona.name} when you submit.
                        </Typography>
                      </Stack>
                      <Button
                        loading={submittingAnswer}
                        disabled={streaming || !activeQuestion}
                        onClick={handleSubmitCodeAnswer}
                      >
                        Submit Code for Review
                      </Button>
                    </Stack>
                  </Box>
                ) : (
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
                      autoSubmit={
                        interview?.interviewMode === 'VOICE' ||
                        interview?.interviewMode === 'MIXED'
                      }
                    />
                  </>
                )}
              </Box>
            </>
          )}
        </Paper>

        {/* RIGHT PANE: Split AI Interviewer & Candidate Video Tiles */}
        <Stack spacing={1.5} sx={{ minHeight: { lg: 'calc(100vh - 154px)' } }}>
          <VideoTile
            isAI
            label={aiPersona.name}
            subLabel={speechSynthesis.speaking ? 'Speaking...' : aiPersona.role}
            avatarText={aiPersona.initials}
            isSpeaking={speechSynthesis.speaking || streaming}
            height="100%"
            minHeight={185}
            sx={{ flex: 1 }}
          />
          <VideoTile
            stream={media.stream}
            label="You"
            subLabel={speechRecognition.listening ? 'Listening...' : user?.name || 'Candidate'}
            cameraEnabled={media.cameraEnabled}
            micEnabled={media.stream ? media.micEnabled : !speechRecognition.listening ? true : true}
            isSpeaking={media.micLevel > 15 || speechRecognition.listening}
            avatarText={userInitial}
            height="100%"
            minHeight={185}
            sx={{ flex: 1 }}
          />
        </Stack>
      </Box>

      {/* Bottom Floating Call Control Dock */}
      <StudioCallDock
        micEnabled={media.stream ? media.micEnabled : true}
        cameraEnabled={Boolean(media.stream && media.cameraEnabled)}
        listening={speechRecognition.listening}
        chatOpen={chatOpen}
        isFullscreen={proctoring.isFullscreen}
        onToggleMic={handleDockToggleMic}
        onToggleCamera={handleDockToggleCamera}
        onToggleChat={() => setChatOpen((prev) => !prev)}
        onOpenSettings={() => setSettingsOpen(true)}
        onToggleFullscreen={() =>
          proctoring.isFullscreen ? proctoring.exitFullscreen() : proctoring.enterFullscreen()
        }
        onEndCall={handleFinishInterview}
      />

      {/* Transcript & Notes Drawer */}
      <Drawer
        anchor="right"
        open={chatOpen}
        onClose={() => setChatOpen(false)}
        PaperProps={{ sx: { width: { xs: '100%', sm: 360 }, p: 2.5 } }}
      >
        <Stack direction="row" justifyContent="space-between" alignItems="center" sx={{ mb: 2 }}>
          <Typography variant="subtitle1" fontWeight={700}>
            Session Transcript
          </Typography>
          <IconButton size="small" onClick={() => setChatOpen(false)} aria-label="Close transcript">
            <X size={18} />
          </IconButton>
        </Stack>
        <Divider sx={{ mb: 2 }} />
        <Stack spacing={2} sx={{ overflowY: 'auto' }}>
          {(interview?.questions || []).length === 0 && !streamedText && (
            <Typography variant="body2" color="text.secondary">
              Questions and answers from this session will appear here.
            </Typography>
          )}
          {(interview?.questions || []).map((q) => (
            <Box key={q.id}>
              <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, mb: 1 }}>
                <Typography variant="caption" fontWeight={700} color="primary.light">
                  {aiPersona.name} · Q{q.order}
                </Typography>
                <Typography variant="body2" sx={{ mt: 0.5 }}>
                  {q.question}
                </Typography>
              </Paper>
              {q.answer?.answerText && (
                <Paper variant="outlined" sx={{ p: 1.5, borderRadius: 2, ml: 3, bgcolor: 'action.hover' }}>
                  <Typography variant="caption" fontWeight={700}>
                    You
                  </Typography>
                  <Typography variant="body2" sx={{ mt: 0.5, whiteSpace: 'pre-wrap' }}>
                    {q.answer.answerText}
                  </Typography>
                </Paper>
              )}
            </Box>
          ))}
        </Stack>
      </Drawer>

      {/* Device Settings Dialog */}
      <Dialog open={settingsOpen} onClose={() => setSettingsOpen(false)} maxWidth="xs" fullWidth>
        <DialogTitle>Audio &amp; Video Settings</DialogTitle>
        <DialogContent>
          <Stack spacing={2} sx={{ mt: 1 }}>
            <FormControl size="small" fullWidth>
              <InputLabel>Camera</InputLabel>
              <Select
                label="Camera"
                value={media.selectedCameraId || ''}
                onChange={(e) => {
                  media.setSelectedCameraId(e.target.value);
                  media.startMedia({
                    videoId: e.target.value,
                    audioId: media.selectedMicId || undefined,
                  });
                }}
              >
                {media.cameras.length === 0 && <MenuItem value="">Default Camera</MenuItem>}
                {media.cameras.map((d, idx) => (
                  <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Camera ${idx + 1}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <FormControl size="small" fullWidth>
              <InputLabel>Microphone</InputLabel>
              <Select
                label="Microphone"
                value={media.selectedMicId || ''}
                onChange={(e) => {
                  media.setSelectedMicId(e.target.value);
                  media.startMedia({
                    videoId: media.selectedCameraId || undefined,
                    audioId: e.target.value,
                  });
                }}
              >
                {media.microphones.length === 0 && <MenuItem value="">Default Microphone</MenuItem>}
                {media.microphones.map((d, idx) => (
                  <MenuItem key={d.deviceId || idx} value={d.deviceId}>
                    {d.label || `Microphone ${idx + 1}`}
                  </MenuItem>
                ))}
              </Select>
            </FormControl>

            <Button variant="secondary" onClick={() => media.testSpeakerChime()}>
              Test Speaker Sound
            </Button>
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button onClick={() => setSettingsOpen(false)}>Done</Button>
        </DialogActions>
      </Dialog>
    </InterviewFocusLayout>
  );
}
