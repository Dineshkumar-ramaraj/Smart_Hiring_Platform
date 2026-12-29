import { forwardRef } from 'react';
import TextField from '@mui/material/TextField';

const FormInput = forwardRef(function FormInput(
  { label, error, id, helperText, type = 'text', sx = {}, ...props },
  ref
) {
  return (
    <TextField
      inputRef={ref}
      id={id}
      label={label}
      type={type}
      fullWidth
      error={Boolean(error)}
      helperText={error || helperText || undefined}
      slotProps={type === 'date' ? { inputLabel: { shrink: true } } : undefined}
      sx={sx}
      {...props}
    />
  );
});

export default FormInput;
