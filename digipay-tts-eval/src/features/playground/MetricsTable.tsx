import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import type { GenerationJob } from '../../types/domain';

// Columns shown even before the backend reports them.
const RESERVED = [{ key: 'mos', label: 'MOS' }, { key: 'cer', label: 'ASR CER' }];

export function MetricsTable({ jobs }: { jobs: GenerationJob[] }) {
  const columns = new Map<string, string>();
  jobs.forEach((j) => j.audio?.metrics.forEach((m) => columns.set(m.key, m.unit ? `${m.label} (${m.unit})` : m.label)));
  RESERVED.forEach((r) => columns.has(r.key) || columns.set(r.key, r.label));

  return (
    <TableContainer component={Paper} variant="outlined">
      <Table size="small" aria-label="Metric comparison">
        <TableHead sx={{ bgcolor: '#F9FAFB' }}>
          <TableRow>
            <TableCell>Run comparison</TableCell>
            {[...columns].map(([key, label]) => <TableCell key={key} align="right">{label}</TableCell>)}
          </TableRow>
        </TableHead>
        <TableBody>
          {jobs.map((job) => (
            <TableRow key={job.id}>
              <TableCell>{job.modelName}</TableCell>
              {[...columns.keys()].map((key) => (
                <TableCell key={key} align="right">{job.audio?.metrics.find((m) => m.key === key)?.value ?? '—'}</TableCell>
              ))}
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
