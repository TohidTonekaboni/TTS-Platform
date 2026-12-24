import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Typography from '@mui/material/Typography';
import type { ReactNode } from 'react';

export function EmptyState({ title, description, action }: { title: string; description: string; action?: ReactNode }) {
  return (
    <Paper variant="outlined" sx={{ borderStyle: 'dashed' }} className="flex flex-col items-center gap-3 px-6 py-16 text-center">
      <Typography variant="h2">{title}</Typography>
      <Typography color="text.secondary" className="max-w-md">{description}</Typography>
      {action}
    </Paper>
  );
}

export function ErrorState({ message, onRetry }: { message: string; onRetry: () => void }) {
  return (
    <Alert severity="error" action={<Button color="inherit" onClick={onRetry}>Try again</Button>}>
      {message}
    </Alert>
  );
}
