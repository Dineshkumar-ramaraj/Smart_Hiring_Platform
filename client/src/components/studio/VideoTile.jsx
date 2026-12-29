import { useEffect, useRef } from 'react';
import Avatar from '@mui/material/Avatar';
import Box from '@mui/material/Box';
import Typography from '@mui/material/Typography';
import { MicOff, VideoOff } from 'lucide-react';

export default function VideoTile({
  stream = null,
  label = 'You',
  subLabel = null,
  cameraEnabled = true,
  micEnabled = true,
  isSpeaking = false,
  isAI = false,
  avatarText = 'AI',
  mirror = true,
  height = '100%',
  minHeight = 180,
  sx = {},
}) {
  const videoRef = useRef(null);

  useEffect(() => {
    const el = videoRef.current;
    if (!el) return;
    if (stream && cameraEnabled) {
      if (el.srcObject !== stream) {
        el.srcObject = stream;
      }
      el.play?.().catch(() => {});
    } else {
      el.srcObject = null;
    }
  }, [stream, cameraEnabled]);

  const showVideo = Boolean(!isAI && stream && cameraEnabled);

  return (
    <Box
      sx={{
        position: 'relative',
        width: '100%',
        height,
        minHeight,
        borderRadius: 3,
        overflow: 'hidden',
        bgcolor: isAI ? '#161b26' : '#0f1218',
        border: '1.5px solid',
        borderColor: isSpeaking ? 'primary.light' : 'divider',
        boxShadow: isSpeaking ? '0 0 0 3px rgba(59, 130, 246, 0.25)' : 'none',
        transition: 'border-color 200ms ease, box-shadow 200ms ease',
        display: 'flex',
        alignItems: 'center',
        justifyContent: 'center',
        ...sx,
      }}
    >
      {showVideo ? (
        <Box
          component="video"
          ref={videoRef}
          autoPlay
          playsInline
          muted
          sx={{
            width: '100%',
            height: '100%',
            objectFit: 'cover',
            transform: mirror ? 'scaleX(-1)' : 'none',
          }}
        />
      ) : (
        <Box
          sx={{
            display: 'flex',
            flexDirection: 'column',
            alignItems: 'center',
            gap: 1.25,
            p: 2,
          }}
        >
          <Box
            sx={{
              position: 'relative',
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
            }}
          >
            {isSpeaking && (
              <Box
                sx={{
                  position: 'absolute',
                  inset: -8,
                  borderRadius: '50%',
                  border: '2px solid',
                  borderColor: 'primary.light',
                  animation: 'pulseRing 1.4s ease-out infinite',
                  '@keyframes pulseRing': {
                    '0%': { transform: 'scale(0.92)', opacity: 0.9 },
                    '100%': { transform: 'scale(1.22)', opacity: 0 },
                  },
                }}
              />
            )}
            <Avatar
              sx={{
                width: isAI ? 76 : 64,
                height: isAI ? 76 : 64,
                bgcolor: isAI ? 'primary.main' : 'warning.main',
                color: isAI ? '#fff' : '#0f172a',
                fontSize: isAI ? '1.35rem' : '1.2rem',
                fontWeight: 700,
              }}
            >
              {avatarText}
            </Avatar>
          </Box>
          {!isAI && !cameraEnabled && (
            <Box
              sx={{
                display: 'inline-flex',
                alignItems: 'center',
                gap: 0.5,
                color: 'text.secondary',
                fontSize: '0.72rem',
              }}
            >
              <VideoOff size={13} />
              <span>Camera off</span>
            </Box>
          )}
          {isAI && isSpeaking && (
            <Box sx={{ display: 'flex', alignItems: 'center', gap: 0.4, height: 14 }}>
              {[0, 1, 2, 3].map((i) => (
                <Box
                  key={i}
                  sx={{
                    width: 3,
                    borderRadius: 1,
                    bgcolor: 'primary.light',
                    animation: `eqBar 0.7s ease-in-out ${i * 0.12}s infinite alternate`,
                    '@keyframes eqBar': {
                      from: { height: 4 },
                      to: { height: 14 },
                    },
                  }}
                />
              ))}
            </Box>
          )}
        </Box>
      )}

      <Box
        sx={{
          position: 'absolute',
          bottom: 10,
          left: 10,
          right: 10,
          display: 'flex',
          alignItems: 'center',
          justifyContent: 'space-between',
          pointerEvents: 'none',
        }}
      >
        <Box
          sx={{
            px: 1.25,
            py: 0.4,
            borderRadius: 1.5,
            bgcolor: 'rgba(11, 13, 18, 0.72)',
            backdropFilter: 'blur(6px)',
            maxWidth: '80%',
          }}
        >
          <Typography variant="caption" fontWeight={600} sx={{ color: '#f1f5f9' }} noWrap display="block">
            {label}
          </Typography>
          {subLabel && (
            <Typography variant="caption" sx={{ color: '#94a3b8', fontSize: '0.66rem' }} noWrap display="block">
              {subLabel}
            </Typography>
          )}
        </Box>

        {!isAI && !micEnabled && (
          <Box
            sx={{
              display: 'flex',
              alignItems: 'center',
              justifyContent: 'center',
              width: 26,
              height: 26,
              borderRadius: '50%',
              bgcolor: 'error.main',
              color: '#fff',
            }}
          >
            <MicOff size={13} />
          </Box>
        )}
      </Box>
    </Box>
  );
}
