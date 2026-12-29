import Box from '@mui/material/Box';
import IconButton from '@mui/material/IconButton';
import Stack from '@mui/material/Stack';
import Tooltip from '@mui/material/Tooltip';
import {
  Maximize2,
  MessageSquare,
  Mic,
  MicOff,
  Minimize2,
  PhoneOff,
  Settings,
  Video,
  VideoOff,
} from 'lucide-react';

export default function StudioCallDock({
  micEnabled = true,
  cameraEnabled = true,
  listening = false,
  chatOpen = false,
  isFullscreen = false,
  onToggleMic,
  onToggleCamera,
  onToggleChat,
  onOpenSettings,
  onToggleFullscreen,
  onEndCall,
}) {
  const iconBtnStyle = (active, danger = false) => ({
    width: 44,
    height: 44,
    borderRadius: 2.5,
    border: '1px solid',
    borderColor: danger ? 'error.main' : active ? 'primary.main' : 'divider',
    bgcolor: danger
      ? 'error.main'
      : active
        ? 'rgba(37, 99, 235, 0.18)'
        : 'rgba(255, 255, 255, 0.05)',
    color: danger ? '#fff' : active ? 'primary.light' : 'text.primary',
    '&:hover': {
      bgcolor: danger
        ? 'error.dark'
        : active
          ? 'rgba(37, 99, 235, 0.28)'
          : 'rgba(255, 255, 255, 0.12)',
    },
  });

  return (
    <Box
      sx={{
        py: 1.5,
        px: 2,
        borderTop: 1,
        borderColor: 'divider',
        bgcolor: 'background.paper',
        display: 'flex',
        justifyContent: 'center',
        alignItems: 'center',
      }}
    >
      <Stack direction="row" spacing={1.5} alignItems="center">
        <Tooltip title={micEnabled ? (listening ? 'Listening — click to mute' : 'Mute mic') : 'Unmute mic'}>
          <IconButton onClick={onToggleMic} aria-label="Toggle microphone" sx={iconBtnStyle(listening && micEnabled, !micEnabled)}>
            {micEnabled ? <Mic size={19} /> : <MicOff size={19} />}
          </IconButton>
        </Tooltip>

        <Tooltip title={cameraEnabled ? 'Turn off camera' : 'Turn on camera'}>
          <IconButton onClick={onToggleCamera} aria-label="Toggle camera" sx={iconBtnStyle(false, !cameraEnabled)}>
            {cameraEnabled ? <Video size={19} /> : <VideoOff size={19} />}
          </IconButton>
        </Tooltip>

        <Tooltip title={chatOpen ? 'Hide transcript & notes' : 'Show transcript & notes'}>
          <IconButton onClick={onToggleChat} aria-label="Toggle transcript" sx={iconBtnStyle(chatOpen)}>
            <MessageSquare size={19} />
          </IconButton>
        </Tooltip>

        <Tooltip title={isFullscreen ? 'Exit fullscreen' : 'Enter fullscreen'}>
          <IconButton onClick={onToggleFullscreen} aria-label="Toggle fullscreen" sx={iconBtnStyle(isFullscreen)}>
            {isFullscreen ? <Minimize2 size={19} /> : <Maximize2 size={19} />}
          </IconButton>
        </Tooltip>

        <Tooltip title="Audio & video settings">
          <IconButton onClick={onOpenSettings} aria-label="Device settings" sx={iconBtnStyle(false)}>
            <Settings size={19} />
          </IconButton>
        </Tooltip>

        <Tooltip title="End interview">
          <IconButton onClick={onEndCall} aria-label="End interview" sx={iconBtnStyle(false, true)}>
            <PhoneOff size={19} />
          </IconButton>
        </Tooltip>
      </Stack>
    </Box>
  );
}
