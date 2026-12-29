import { useCallback, useEffect, useState } from 'react';
import { useNavigate, useParams } from 'react-router-dom';
import { interviewApi } from '../api/interviewApi.js';
import { retainMediaStream, useMediaDevices } from '../hooks/useMediaDevices.js';
import { useNetworkPing } from '../hooks/useNetworkPing.js';
import { useSpeechRecognition } from '../hooks/useSpeechRecognition.js';
import { useAuth } from '../hooks/useAuth.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import InterviewFocusLayout from '../layouts/InterviewFocusLayout.jsx';
import LoadingSpinner from '../components/common/LoadingSpinner.jsx';
import Button from '../components/common/Button.jsx';
import PreflightWizard from '../components/studio/PreflightWizard.jsx';
import StudioTransition from '../components/studio/StudioTransition.jsx';
import Alert from '@mui/material/Alert';
import Box from '@mui/material/Box';

function pickAiPersona(interview) {
  const isHr = /hr|behavioral/i.test(interview?.interviewType || '');
  if (isHr) {
    return {
      name: 'Priya Nair',
      role: 'AI People & Behavioral Interviewer',
      initials: 'PN',
    };
  }
  return {
    name: 'Rohan Kulkarni',
    role: 'AI Technical Interviewer',
    initials: 'RK',
  };
}

export default function InterviewLobbyPage() {
  const { id } = useParams();
  const navigate = useNavigate();
  const { user } = useAuth();
  const media = useMediaDevices({ preserveOnUnmount: true });
  const pingInfo = useNetworkPing(15000, true);
  const speechRecognition = useSpeechRecognition();

  const [interview, setInterview] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);
  const [transitionStage, setTransitionStage] = useState(null); // null | 'joining' | 'editor'

  const loadInterview = useCallback(async () => {
    setLoading(true);
    setError(null);
    try {
      const res = await interviewApi.getById(id);
      const data = res.data?.interview;
      if (data?.status === 'COMPLETED') {
        navigate(`/interviews/${id}`, { replace: true });
        return;
      }
      setInterview(data);
    } catch (err) {
      setError(getFriendlyErrorMessage(err, 'Unable to load interview details'));
    } finally {
      setLoading(false);
    }
  }, [id, navigate]);

  useEffect(() => {
    loadInterview();
  }, [loadInterview]);

  function handleJoin() {
    const isCoding = interview?.interviewMode === 'CODING';
    retainMediaStream(media.stream);
    setTransitionStage('joining');
    setTimeout(() => {
      setTransitionStage('editor');
      setTimeout(() => {
        navigate(`/interviews/${id}`, {
          state: {
            fromLobby: true,
            preferredCameraId: media.selectedCameraId,
            preferredMicId: media.selectedMicId,
            preferredSpeakerId: media.selectedSpeakerId,
            cameraEnabled: media.cameraEnabled,
            micEnabled: media.micEnabled,
            isCoding,
          },
        });
      }, 950);
    }, 1050);
  }

  const userInitial = (user?.name || 'Y').charAt(0).toUpperCase();

  if (transitionStage === 'joining') {
    return (
      <StudioTransition
        title="Taking you to the interview room"
        subtitle="Breathe in confidence, breathe out doubt — you’ve got this!"
      />
    );
  }

  if (transitionStage === 'editor') {
    return (
      <StudioTransition
        title={interview?.interviewMode === 'CODING' ? 'Sharing code editor' : 'Connecting to AI interviewer'}
        subtitle="Preparing your real-time studio workspace..."
      />
    );
  }

  return (
    <InterviewFocusLayout
      title={interview?.interviewType || 'AI Mock Interview'}
      progressText={interview?.title}
      pingInfo={pingInfo}
      userInitial={userInitial}
      fullBleed
    >
      {loading ? (
        <LoadingSpinner label="Loading interview lobby..." />
      ) : error ? (
        <Box sx={{ p: 4, maxWidth: 540, mx: 'auto', textAlign: 'center' }}>
          <Alert severity="error" sx={{ mb: 2 }}>
            {error}
          </Alert>
          <Button variant="secondary" onClick={loadInterview}>
            Retry
          </Button>
        </Box>
      ) : (
        <PreflightWizard
          interview={interview}
          aiPersona={pickAiPersona(interview)}
          media={media}
          pingInfo={pingInfo}
          speechSupported={speechRecognition.supported}
          speechRecognition={speechRecognition}
          onJoin={handleJoin}
          onExit={() => navigate('/interviews')}
        />
      )}
    </InterviewFocusLayout>
  );
}
