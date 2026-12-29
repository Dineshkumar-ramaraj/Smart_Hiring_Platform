import { useState } from 'react';
import { useNavigate } from 'react-router-dom';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Paper from '@mui/material/Paper';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import Grid from '@mui/material/Grid';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import { ArrowRight } from 'lucide-react';
import toast from 'react-hot-toast';
import { interviewApi } from '../api/interviewApi.js';
import { getFriendlyErrorMessage } from '../utils/errorMessage.js';

const INTERVIEW_PROFILES = [
  {
    name: 'Frontend Engineer',
    company: 'Frontend Development',
    round: 'Frontend Round',
    initials: 'FE',
    jobRole: 'Frontend Developer',
    interviewType: 'Frontend Developer',
    technologies: ['JavaScript', 'React', 'HTML', 'CSS'],
  },
  {
    name: 'Co-Founder',
    company: 'Leadership & Startup',
    round: 'Leadership Round',
    initials: 'CF',
    jobRole: 'Co-Founder',
    interviewType: 'Behavioral Interview',
    technologies: ['Leadership', 'Product Strategy', 'Communication'],
  },
  {
    name: 'System Design Expert',
    company: 'Distributed Systems',
    round: 'System Design',
    initials: 'SD',
    jobRole: 'System Design Engineer',
    interviewType: 'System Design',
    technologies: ['Distributed Systems', 'Databases', 'Scalability'],
  },
  {
    name: 'MERN Stack Developer',
    company: 'Full Stack Web',
    round: 'MERN Round',
    initials: 'MS',
    jobRole: 'MERN Stack Developer',
    interviewType: 'Full Stack Developer',
    technologies: ['MongoDB', 'Express.js', 'React', 'Node.js'],
  },
  {
    name: 'Backend Engineer',
    company: 'APIs & Databases',
    round: 'Backend Round',
    initials: 'BE',
    jobRole: 'Backend Developer',
    interviewType: 'Backend Developer',
    technologies: ['Node.js', 'PostgreSQL', 'REST APIs'],
  },
  {
    name: 'DevOps Engineer',
    company: 'Cloud & Infrastructure',
    round: 'DevOps Round',
    initials: 'DO',
    jobRole: 'DevOps Engineer',
    interviewType: 'Technical Interview',
    technologies: ['Docker', 'Kubernetes', 'CI/CD', 'Cloud'],
  },
  {
    name: 'AI/ML Engineer',
    company: 'Data & Artificial Intelligence',
    round: 'AI/ML Round',
    initials: 'AI',
    jobRole: 'AI/ML Developer',
    interviewType: 'AI/ML Developer',
    technologies: ['Python', 'Machine Learning', 'SQL'],
  },
  {
    name: 'DSA Engineer',
    company: 'Algorithms & Problem Solving',
    round: 'Coding Round',
    initials: 'DS',
    jobRole: 'Software Engineer',
    interviewType: 'Data Structures and Algorithms',
    technologies: ['Data Structures', 'Algorithms'],
  },
];

export default function CreateInterviewPage() {
  const navigate = useNavigate();
  const [submitting, setSubmitting] = useState(false);
  const [createdInterviewId, setCreatedInterviewId] = useState(null);
  const [selectedProfile, setSelectedProfile] = useState(null);

  async function handleStart(profile) {
    setSubmitting(true);
    let interviewId = createdInterviewId;
    const payload = {
      title: `${profile.round} - ${profile.name}`,
      jobRole: profile.jobRole,
      interviewType: profile.interviewType,
      experienceLevel: 'INTERMEDIATE',
      difficulty: 'INTERMEDIATE',
      duration: 30,
      totalQuestions: 5,
      technologies: profile.technologies,
      useResume: false,
      resumeId: null,
      interviewMode: 'VOICE',
    };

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
      toast.success('Interview ready');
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
    <Box>
      <Typography variant="h3" component="h1" fontWeight={800} textAlign="center" sx={{ mb: 1 }}>
        Choose AI Interview Profile
      </Typography>
      <Typography variant="h6" color="text.secondary" textAlign="center" sx={{ mb: 4 }}>
        Choose a role to start your interview practice.
      </Typography>

      <Grid container spacing={3} justifyContent="center">
        {INTERVIEW_PROFILES.map((profile) => (
          <Grid key={profile.name} size={{ xs: 12, sm: 6, md: 4, lg: 3 }}>
            <Paper
              variant="outlined"
              sx={{
                height: '100%',
                minHeight: 310,
                borderRadius: 3,
                overflow: 'hidden',
                display: 'flex',
                flexDirection: 'column',
                textAlign: 'center',
              }}
            >
              <Box
                sx={{
                  height: 176,
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center',
                  background: 'linear-gradient(135deg, #1e293b 0%, #0f172a 100%)',
                }}
              >
                <Avatar
                  sx={{
                    width: 112,
                    height: 112,
                    bgcolor: 'primary.main',
                    fontSize: 36,
                    fontWeight: 800,
                    border: '4px solid rgba(255,255,255,0.18)',
                  }}
                >
                  {profile.initials}
                </Avatar>
              </Box>

              <Box sx={{ p: 2, flex: 1, display: 'flex', flexDirection: 'column' }}>
                <Typography variant="subtitle1" fontWeight={800}>
                  {profile.name}
                </Typography>
                <Typography variant="body2" color="text.secondary" sx={{ mb: 1.5 }}>
                  {profile.company}
                </Typography>
                <Typography variant="caption" color="primary.main" fontWeight={700} sx={{ mb: 2 }}>
                  {profile.round}
                </Typography>
                <Button
                  variant="contained"
                  size="large"
                  endIcon={<ArrowRight size={18} />}
                  loading={submitting}
                  onClick={() => setSelectedProfile(profile)}
                  sx={{ mt: 'auto' }}
                >
                  Start Interview
                </Button>
              </Box>
            </Paper>
          </Grid>
        ))}
      </Grid>

      <Dialog
        open={Boolean(selectedProfile)}
        onClose={() => !submitting && setSelectedProfile(null)}
        maxWidth="xs"
        fullWidth
        slotProps={{ paper: { sx: { borderRadius: 3, p: 0.5 } } }}
      >
        <DialogContent sx={{ pt: 3 }}>
          <Typography variant="h6" fontWeight={800}>
            Welcome back, Dineshkumar!
          </Typography>
          <Typography variant="body2" color="text.secondary" sx={{ mt: 0.5 }}>
            Ready for your {selectedProfile?.round || 'AI'} interview?
          </Typography>
        </DialogContent>
        <DialogActions sx={{ px: 3, pb: 3, pt: 1 }}>
          <Button
            variant="contained"
            color="primary"
            fullWidth
            loading={submitting}
            onClick={() => selectedProfile && handleStart(selectedProfile)}
          >
            Start Interview
          </Button>
        </DialogActions>
      </Dialog>
    </Box>
  );
}
