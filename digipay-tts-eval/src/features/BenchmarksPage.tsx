import { textDirection } from '../utils/bidi';
import { MixedText } from '../components/common/MixedText';
import { Alert, Button, LinearProgress, MenuItem, Paper, TextField, Typography } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { base, datasets, request } from '../api/datasets';

interface Run {
  id: string;
  dataset_id: string;
  name: string;
  engine: string;
  created_at: string;
  total: number;
  finished: number;
  failed: number;
  latency: number | null;
  rtf: number | null;
}

interface Measurement {
  sample_id: string;
  text: string;
  latency: number | null;
  duration: number | null;
  reference_duration: number;
  error: string | null;
}

const url = '/tts/benchmarks';
const engines = [
  ['piper-lca', 'Piper LCA · Mana'],
  ['chatterbox-female', 'Chatterbox · Female'],
  ['chatterbox-male', 'Chatterbox · Male'],
];
const format = (value: number | null) => value?.toFixed(3) ?? '—';

function Results({ run }: { run: Run }) {
  const results = useQuery({
    queryKey: ['measurements', run.id, run.finished],
    queryFn: () => request<Measurement[]>(url + '/' + run.id),
  });
  if (results.error) return <Alert severity="error">{results.error.message}</Alert>;
  if (!results.data) return <LinearProgress />;
  return (
    <div className="grid grid-cols-1 gap-3">
      {results.data.map(row => (
        <Paper variant="outlined" key={row.sample_id} className="grid gap-2 p-4">
          <p className="user-text" dir={textDirection(row.text)}><MixedText text={row.text} /></p>
          <Typography variant="body2">
            {row.error || (row.duration ? `Processing ${format(row.latency)} s · Output ${format(row.duration)} s · RTF ${format((row.latency ?? 0) / row.duration)}` : 'Pending')}
          </Typography>
          <Typography variant="caption">Dataset reference · {format(row.reference_duration)} s</Typography>
          <audio controls preload="none" className="w-full"
            src={`${base}/${run.dataset_id}/samples/${row.sample_id}/audio`} />
        </Paper>
      ))}
    </div>
  );
}

export function BenchmarksPage() {
  const [dataset, setDataset] = useState('');
  const [engine, setEngine] = useState('piper-lca');
  const [selected, setSelected] = useState('');
  const [token, setToken] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const list = useQuery({ queryKey: ['datasets'], queryFn: datasets.list, staleTime: 0 });
  const runs = useQuery({
    queryKey: ['benchmarks'], queryFn: () => request<Run[]>(url), staleTime: 0,
    refetchInterval: query => query.state.data?.some(r => r.finished < r.total) ? 2500 : false,
  });
  const start = useMutation({
    mutationFn: () => request<Run>(url, 'POST', { dataset_id: dataset, engine, id: token }),
    onSuccess: async run => {
      setSelected(run.id);
      setToken(crypto.randomUUID());
      await client.invalidateQueries({ queryKey: ['benchmarks'] });
    },
  });
  const current = runs.data?.find(run => run.id === selected);
  const error = start.error || list.error || runs.error;
  return (
    <section className="mx-auto grid max-w-5xl grid-cols-1 gap-4">
      <Typography variant="h5">Evaluation</Typography>
      <Typography color="text.secondary">
        Synthesize each ready sample once. Real-time factor (RTF) compares processing time with audio duration.
        Below 1 is faster than real time. Timings include model loading and contention.
      </Typography>
      <div className="flex flex-wrap gap-3">
        <TextField select size="small" label="Dataset" className="min-w-48 flex-1" value={dataset}
          onChange={event => { setDataset(event.target.value); setToken(crypto.randomUUID()); }}>
          {list.data?.filter(d => !d.deleting).map(d => (
            <MenuItem key={d.id} value={d.id} disabled={!d.sample_count}><MixedText text={d.name} /></MenuItem>
          ))}
        </TextField>
        <TextField select size="small" label="Local model" className="min-w-56" value={engine}
          onChange={event => { setEngine(event.target.value); setToken(crypto.randomUUID()); }}>
          {engines.map(([id, name]) => <MenuItem key={id} value={id}>{name}</MenuItem>)}
        </TextField>
        <Button variant="contained" disabled={!dataset || start.isPending} onClick={() => start.mutate()}>Run evaluation</Button>
      </div>
      {(list.isPending || runs.isPending || start.isPending) && <LinearProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {!list.isPending && !list.data?.some(d => d.sample_count && !d.deleting) &&
        <Alert severity="info">Generate a sample in Datasets to get started.</Alert>}
      <Typography variant="h6">Run comparison</Typography>
      {runs.data?.length === 0 && <Typography>No runs yet.</Typography>}
      {runs.data?.map(run => (
        <Paper key={run.id} variant="outlined" className="grid grid-cols-1 gap-2 p-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="min-w-0">
              <strong className="wrap-anywhere"><MixedText text={run.name} /></strong> · {run.engine}
              <Typography variant="body2">{new Date(run.created_at).toLocaleString()} · {run.finished}/{run.total} finished · {run.failed} failed</Typography>
            </div>
            <Typography>Mean {format(run.latency)} s · RTF {format(run.rtf)}</Typography>
            <Button onClick={() => setSelected(run.id === selected ? '' : run.id)}>
              {run.id === selected ? 'Hide results' : 'View results'}
            </Button>
          </div>
          {run.finished < run.total && <LinearProgress variant="determinate" value={100 * run.finished / run.total} />}
          {current?.id === run.id && <Results run={run} />}
        </Paper>
      ))}
    </section>
  );
}
