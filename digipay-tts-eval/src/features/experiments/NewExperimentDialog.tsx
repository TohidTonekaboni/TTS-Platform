import { textDirection } from '../../utils/bidi';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogTitle from '@mui/material/DialogTitle';
import TextField from '@mui/material/TextField';
import { useState, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import { useExperimentActions } from '../../hooks/queries';

export function NewExperimentDialog({ onClose }: { onClose: () => void }) {
  const navigate = useNavigate();
  const { create } = useExperimentActions();
  const [name, setName] = useState('');
  const [description, setDescription] = useState('');
  const [submitted, setSubmitted] = useState(false);
  const missing = submitted && !name.trim();

  function submit(event: FormEvent) {
    event.preventDefault();
    setSubmitted(true);
    if (!name.trim() || create.isPending) return;
    create.mutate(
      { name: name.trim(), description: description.trim() },
      { onSuccess: (experiment) => navigate(`/experiments/${experiment.id}`) },
    );
  }

  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <form onSubmit={submit} noValidate>
        <DialogTitle>New experiment</DialogTitle>
        <DialogContent className="flex flex-col gap-4">
          {create.isError && <Alert severity="error">The experiment could not be created. Try again.</Alert>}
          <TextField
            autoFocus required margin="dense" label="Name" value={name} error={missing}
            helperText={missing ? 'Enter a name for the experiment.' : ' '}
            onChange={(e) => setName(e.target.value)}
            slotProps={{ htmlInput: { dir: textDirection(name), maxLength: 120 } }}
          />
          <TextField
            label="Description (optional)" multiline rows={3} value={description}
            onChange={(e) => setDescription(e.target.value)}
            slotProps={{ htmlInput: { dir: textDirection(description), maxLength: 500 } }}
          />
        </DialogContent>
        <DialogActions>
          <Button onClick={onClose} color="inherit">Cancel</Button>
          <Button type="submit" variant="contained" loading={create.isPending}>Create experiment</Button>
        </DialogActions>
      </form>
    </Dialog>
  );
}
