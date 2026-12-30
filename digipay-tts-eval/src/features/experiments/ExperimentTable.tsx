import { textDirection } from '../../utils/bidi';
import { MixedText } from '../../components/common/MixedText';
import Button from '@mui/material/Button';
import IconButton from '@mui/material/IconButton';
import Paper from '@mui/material/Paper';
import Table from '@mui/material/Table';
import TableBody from '@mui/material/TableBody';
import TableCell from '@mui/material/TableCell';
import TableContainer from '@mui/material/TableContainer';
import TableHead from '@mui/material/TableHead';
import TableRow from '@mui/material/TableRow';
import { Trash2 } from 'lucide-react';
import { Link } from 'react-router-dom';
import { StatusChip } from '../../components/common/StatusChip';
import type { ExperimentSummary } from '../../types/domain';
import { formatDate } from '../../utils/format';

interface Props {
  experiments: ExperimentSummary[];
  onDelete: (experiment: ExperimentSummary) => void;
}

export function ExperimentTable({ experiments, onDelete }: Props) {
  return (
    <TableContainer component={Paper} variant="outlined">
      <Table aria-label="Experiments" sx={{ minWidth: 760 }}>
        <TableHead sx={{ bgcolor: '#F9FAFB' }}>
          <TableRow>
            <TableCell>Name</TableCell>
            <TableCell>Created</TableCell>
            <TableCell align="right">Models</TableCell>
            <TableCell align="right">Audio files</TableCell>
            <TableCell>Status</TableCell>
            <TableCell align="right">Actions</TableCell>
          </TableRow>
        </TableHead>
        <TableBody>
          {experiments.length === 0 && (
            <TableRow>
              <TableCell colSpan={6} align="center" sx={{ py: 6, color: 'text.secondary' }}>
                No experiments match these filters.
              </TableCell>
            </TableRow>
          )}
          {experiments.map((e) => (
            <TableRow key={e.id} hover>
              <TableCell sx={{ maxWidth: 420 }}>
                <Link to={`/experiments/${e.id}`} dir={textDirection(e.name)} className="block truncate font-semibold hover:text-blue-700"><MixedText text={e.name} /></Link>
                <div dir={textDirection(e.description ?? '')} className="truncate text-start text-xs text-gray-500"><MixedText text={e.description ?? ''} /></div>
              </TableCell>
              <TableCell>{formatDate(e.createdAt)}</TableCell>
              <TableCell align="right">{e.modelCount}</TableCell>
              <TableCell align="right">{e.audioCount}</TableCell>
              <TableCell><StatusChip status={e.status} /></TableCell>
              <TableCell align="right" sx={{ whiteSpace: 'nowrap' }}>
                <Button component={Link} to={`/experiments/${e.id}`} size="small" variant="outlined" color="inherit">Open</Button>
                <IconButton aria-label={`Delete ${e.name}`} color="error" onClick={() => onDelete(e)}>
                  <Trash2 size={17} />
                </IconButton>
              </TableCell>
            </TableRow>
          ))}
        </TableBody>
      </Table>
    </TableContainer>
  );
}
