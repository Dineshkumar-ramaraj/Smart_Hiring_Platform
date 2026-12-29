import MuiButton from '@mui/material/Button';
import CircularProgress from '@mui/material/CircularProgress';

const VARIANT_MAP = {
  primary: { variant: 'contained', color: 'primary' },
  secondary: { variant: 'outlined', color: 'inherit' },
  danger: { variant: 'contained', color: 'error' },
  ghost: { variant: 'text', color: 'inherit' },
};

export default function Button({
  children,
  variant = 'primary',
  type = 'button',
  loading = false,
  disabled = false,
  className = '',
  sx = {},
  ...props
}) {
  const mapped = VARIANT_MAP[variant] || VARIANT_MAP.primary;

  return (
    <MuiButton
      type={type}
      variant={mapped.variant}
      color={mapped.color}
      disabled={disabled || loading}
      className={className}
      startIcon={
        loading ? <CircularProgress size={14} color="inherit" /> : props.startIcon
      }
      sx={{
        gap: 0.75,
        whiteSpace: 'nowrap',
        ...(variant === 'secondary'
          ? {
              borderColor: 'divider',
              color: 'text.primary',
              '&:hover': { bgcolor: 'action.hover', borderColor: 'text.secondary' },
            }
          : {}),
        ...sx,
      }}
      {...props}
    >
      {children}
    </MuiButton>
  );
}
