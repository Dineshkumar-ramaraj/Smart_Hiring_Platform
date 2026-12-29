import Editor from '@monaco-editor/react';
import Box from '@mui/material/Box';
import FormControl from '@mui/material/FormControl';
import MenuItem from '@mui/material/MenuItem';
import Paper from '@mui/material/Paper';
import Select from '@mui/material/Select';
import Stack from '@mui/material/Stack';
import Typography from '@mui/material/Typography';
import { Play, RotateCcw, Send } from 'lucide-react';
import { useColorMode } from '../../theme/ThemeContext.jsx';
import Button from '../common/Button.jsx';

const LANGUAGE_LABELS = {
  python: 'Python',
  javascript: 'JavaScript (Node.js)',
  java: 'Java',
  cpp: 'C++',
  typescript: 'TypeScript',
  go: 'Go',
};

export default function CodeEditorPane({
  languages = ['python', 'javascript', 'java', 'cpp'],
  language,
  onLanguageChange,
  code,
  onCodeChange,
  onResetCode,
  onRun,
  onSubmit,
  running = false,
  submitting = false,
}) {
  const { mode } = useColorMode();

  return (
    <Paper variant="outlined" sx={{ borderRadius: 3, overflow: 'hidden' }}>
      <Stack
        direction="row"
        flexWrap="wrap"
        alignItems="center"
        justifyContent="space-between"
        gap={1.5}
        sx={{ px: 2, py: 1.5, borderBottom: 1, borderColor: 'divider', bgcolor: 'background.default' }}
      >
        <Stack direction="row" spacing={1.5} alignItems="center">
          <Typography variant="caption" fontWeight={600} color="text.secondary">
            Language
          </Typography>
          <FormControl size="small" sx={{ minWidth: 165 }}>
            <Select
              id="code-language"
              inputProps={{ 'aria-label': 'Language' }}
              value={language}
              onChange={(e) => onLanguageChange(e.target.value)}
            >
              {languages.map((lang) => (
                <MenuItem key={lang} value={lang}>
                  {LANGUAGE_LABELS[lang] || lang}
                </MenuItem>
              ))}
            </Select>
          </FormControl>

          <Button variant="ghost" size="small" onClick={onResetCode}>
            <RotateCcw size={14} />
            <span>Reset</span>
          </Button>
        </Stack>

        <Stack direction="row" spacing={1}>
          <Button variant="secondary" size="small" loading={running} disabled={submitting} onClick={onRun}>
            <Play size={14} />
            <span>Run Sample</span>
          </Button>
          <Button size="small" loading={submitting} disabled={running} onClick={onSubmit}>
            <Send size={14} />
            <span>Submit Solution</span>
          </Button>
        </Stack>
      </Stack>

      <Box sx={{ height: 420, width: '100%' }}>
        <Editor
          height="100%"
          language={language}
          value={code}
          theme={mode === 'dark' ? 'vs-dark' : 'vs-light'}
          onChange={(val) => onCodeChange(val ?? '')}
          options={{
            minimap: { enabled: false },
            fontSize: 13,
            scrollBeyondLastLine: false,
            automaticLayout: true,
            tabSize: 2,
          }}
        />
      </Box>
    </Paper>
  );
}
