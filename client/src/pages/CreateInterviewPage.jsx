import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { resumeApi } from '../api/resumeApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';
import InterviewConfigForm from '../components/interview/InterviewConfigForm.jsx';

export default function CreateInterviewPage() {
  const navigate = useNavigate();
  const [resumes, setResumes] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [createdInterviewId, setCreatedInterviewId] = useState(null);

  useEffect(() => {
    resumeApi
      .list(1, 20)
      .then((res) => setResumes(res.data?.items || []))
      .catch(() => setResumes([]));
  }, []);

  async function handleCreate(payload) {
    setSubmitting(true);
    let interviewId = createdInterviewId;
    try {
      if (!interviewId) {
        const createRes = await interviewApi.create(payload);
        interviewId = createRes.data?.interview?.id || null;
        setCreatedInterviewId(interviewId);
      }
      if (!interviewId) {
        throw new Error('Interview could not be created');
      }
      await interviewApi.start(interviewId);
      toast.success('Interview ready — enter the lobby!');
      navigate(`/interviews/${interviewId}/lobby`);
    } catch (error) {
      toast.error(getFriendlyErrorMessage(error, 'Failed to configure interview'));
      if (interviewId) {
        navigate(`/interviews/${interviewId}/lobby`);
      }
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3, borderRadius: 3 }}>
        <Typography variant="h5" fontWeight={700}>
          Configure AI Mock Interview
        </Typography>
        <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
          Tailor your interview type, difficulty, technologies, and optional resume context.
        </Typography>
      </Paper>

      <Paper variant="outlined" sx={{ p: { xs: 3, md: 4 }, borderRadius: 3 }}>
        <InterviewConfigForm resumes={resumes} onSubmit={handleCreate} submitting={submitting} />
      </Paper>
    </Stack>
  );
}
