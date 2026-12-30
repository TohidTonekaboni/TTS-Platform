import { textDirection } from '../../utils/bidi';
import Button from '@mui/material/Button';
import Skeleton from '@mui/material/Skeleton';
import TextField from '@mui/material/TextField';
import ToggleButton from '@mui/material/ToggleButton';
import ToggleButtonGroup from '@mui/material/ToggleButtonGroup';
import Typography from '@mui/material/Typography';
import { DatePicker } from '@mui/x-date-pickers/DatePicker';
import type { Dayjs } from 'dayjs';
import dayjs from 'dayjs';
import { Plus } from 'lucide-react';
import { useState } from 'react';
import { EmptyState, ErrorState } from '../../components/common/States';
import { useExperiments } from '../../hooks/queries';
import type { ExperimentStatus, ExperimentSummary } from '../../types/domain';
import { plural } from '../../utils/format';
import { DeleteExperimentDialog } from './DeleteExperimentDialog';
import { ExperimentTable } from './ExperimentTable';
import { NewExperimentDialog } from './NewExperimentDialog';

const FILTERS: (ExperimentStatus | 'all')[] = ['all', 'completed', 'processing', 'failed', 'draft'];

export function DashboardPage() {
  const { data, isPending, isError, refetch } = useExperiments();
  const [query, setQuery] = useState('');
  const [status, setStatus] = useState<ExperimentStatus | 'all'>('all');
  const [from, setFrom] = useState<Dayjs | null>(null);
  const [to, setTo] = useState<Dayjs | null>(null);
  const [creating, setCreating] = useState(false);
  const [deleting, setDeleting] = useState<ExperimentSummary | null>(null);

  const rows = (data ?? []).filter((e) => {
    const created = dayjs(e.createdAt);
    return (
      e.name.toLocaleLowerCase().includes(query.trim().toLocaleLowerCase()) &&
      (status === 'all' || e.status === status) &&
      (!from?.isValid() || !created.isBefore(from, 'day')) &&
      (!to?.isValid() || !created.isAfter(to, 'day'))
    );
  });

  const newButton = (
    <Button variant="contained" size="large" startIcon={<Plus size={18} />} onClick={() => setCreating(true)}>
      New Experiment
    </Button>
  );

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-wrap items-end justify-between gap-4">
        <div>
          <Typography variant="h1">Experiments</Typography>
          <Typography color="text.secondary" className="max-w-xl">
            Generate speech from the same text with several TTS models, listen side by side, and keep every result for later evaluation.
          </Typography>
        </div>
        {newButton}
      </header>

      {isPending ? (
        <div role="status" aria-label="Loading experiments">
          {[0, 1, 2, 3].map((i) => <Skeleton key={i} height={56} />)}
        </div>
      ) : isError ? (
        <ErrorState message="Experiments could not be loaded." onRetry={() => void refetch()} />
      ) : data.length === 0 ? (
        <EmptyState
          title="No experiments yet"
          description="An experiment keeps one input text, the models you compare on it, and all of the generated audio together."
          action={newButton}
        />
      ) : (
        <>
          <div className="flex flex-wrap items-center gap-3">
            <TextField
              size="small" type="search" label="Search by name" value={query} className="w-72"
              onChange={(e) => setQuery(e.target.value)} slotProps={{ htmlInput: { dir: textDirection(query) } }}
            />
            <ToggleButtonGroup size="small" exclusive value={status} onChange={(_e, v) => v && setStatus(v)} aria-label="Filter by status">
              {FILTERS.map((f) => <ToggleButton key={f} value={f} sx={{ textTransform: 'capitalize', px: 1.5 }}>{f}</ToggleButton>)}
            </ToggleButtonGroup>
            <DatePicker label="Created from" value={from} onChange={setFrom} maxDate={to ?? undefined} className="w-48"
              slotProps={{ textField: { size: 'small' }, field: { clearable: true } }} />
            <DatePicker label="Created to" value={to} onChange={setTo} minDate={from ?? undefined} className="w-48"
              slotProps={{ textField: { size: 'small' }, field: { clearable: true } }} />
            <Typography variant="caption" color="text.secondary" className="ml-auto">{plural(rows.length, 'experiment')}</Typography>
          </div>
          <ExperimentTable experiments={rows} onDelete={setDeleting} />
        </>
      )}

      {creating && <NewExperimentDialog onClose={() => setCreating(false)} />}
      {deleting && <DeleteExperimentDialog experiment={deleting} onClose={() => setDeleting(null)} />}
    </div>
  );
}
