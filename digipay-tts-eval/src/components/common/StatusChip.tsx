import Chip from '@mui/material/Chip';
import type { ExperimentStatus, JobStatus } from '../../types/domain';

const STYLES: Record<ExperimentStatus | JobStatus, [label: string, bg: string, fg: string]> = {
  draft: ['Draft', '#F2F4F7', '#475467'],
  queued: ['Queued', '#F2F4F7', '#344054'],
  processing: ['Processing', '#EEF3FE', '#1D4ED8'],
  completed: ['Completed', '#ECFDF3', '#05603A'],
  failed: ['Failed', '#FEF3F2', '#B42318'],
};

export function StatusChip({ status }: { status: ExperimentStatus | JobStatus }) {
  const [label, bgcolor, color] = STYLES[status];
  return <Chip size="small" label={label} sx={{ bgcolor, color, fontWeight: 600 }} />;
}
