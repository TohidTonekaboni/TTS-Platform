import { textDirection } from '../../utils/bidi';
import { MixedText } from '../../components/common/MixedText';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Dialog from '@mui/material/Dialog';
import DialogActions from '@mui/material/DialogActions';
import DialogContent from '@mui/material/DialogContent';
import DialogContentText from '@mui/material/DialogContentText';
import DialogTitle from '@mui/material/DialogTitle';
import { useExperimentActions } from '../../hooks/queries';
import type { ExperimentSummary } from '../../types/domain';
import { plural } from '../../utils/format';

interface Props {
  experiment: ExperimentSummary;
  onClose: () => void;
  onDeleted?: () => void;
}

export function DeleteExperimentDialog({ experiment, onClose, onDeleted }: Props) {
  const { remove } = useExperimentActions();
  return (
    <Dialog open onClose={onClose} fullWidth maxWidth="xs">
      <DialogTitle>Delete experiment?</DialogTitle>
      <DialogContent>
        {remove.isError && <Alert severity="error" className="mb-3">Delete failed. Try again.</Alert>}
        <p dir={textDirection(experiment.name)} className="mb-2 font-semibold"><MixedText text={experiment.name} /></p>
        <DialogContentText>
          This permanently removes the experiment and {plural(experiment.audioCount, 'generated audio file')}. This cannot be undone.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button onClick={onClose} color="inherit" autoFocus>Cancel</Button>
        <Button
          color="error" variant="contained" loading={remove.isPending}
          onClick={() =>
            remove.mutate(experiment.id, {
              onSuccess: () => {
                onClose();
                onDeleted?.();
              },
            })
          }
        >
          Delete experiment
        </Button>
      </DialogActions>
    </Dialog>
  );
}
