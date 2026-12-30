import { textDirection } from '../../utils/bidi';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import TextField from '@mui/material/TextField';
import Typography from '@mui/material/Typography';
import { PERSIAN_SAMPLE } from '../../utils/sample';

export const MAX_CHARS = 2000;

export function TextInputPanel({ text, onChange }: { text: string; onChange: (text: string) => void }) {
  return (
    <Paper variant="outlined" component="section" aria-label="Text input" className="flex flex-col gap-2.5 p-4">
      <div className="flex items-center justify-between">
        <Typography variant="h2">Input text</Typography>
        <Typography variant="caption" color="text.secondary">{text.length} / {MAX_CHARS}</Typography>
      </div>
      <TextField
        multiline minRows={6} maxRows={14} fullWidth value={text} placeholder="Enter Persian or English text…"
        onChange={(e) => onChange(e.target.value)}
        slotProps={{ htmlInput: { dir: textDirection(text), maxLength: MAX_CHARS, 'aria-label': 'Text to synthesize', style: { lineHeight: 1.9 } } }}
      />
      <div className="flex flex-wrap gap-2">
        <Button size="small" variant="outlined" color="inherit" onClick={() => onChange(PERSIAN_SAMPLE)}>Use Persian sample</Button>
        <Button size="small" color="inherit" disabled={!text} onClick={() => onChange('')}>Clear</Button>
      </div>
    </Paper>
  );
}
