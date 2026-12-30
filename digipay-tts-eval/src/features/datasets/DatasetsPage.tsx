import { textDirection } from '../../utils/bidi';
import { MixedText } from '../../components/common/MixedText';
import { Alert, Button, Chip, LinearProgress, Pagination, Paper, TextField, Typography } from '@mui/material';
import { Dialog, DialogActions, DialogContent, DialogContentText, DialogTitle } from '@mui/material';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { base, datasets, type Dataset, type Sample } from '../../api/datasets';

import { audioTotals, durationLabel, type AudioStats } from './audioStats';

function AudioSummary({ stats }: { stats: AudioStats }) {
  return (
    <Paper variant="outlined" component="dl" aria-label="Audio summary"
      className="grid grid-cols-2 gap-4 p-4 sm:grid-cols-3">
      {[
        ['Total audio', durationLabel(stats.duration_seconds)],
        ['Recordings', stats.ready_count.toLocaleString()],
        ['Distinct voices', stats.recorded_voices.length],
      ].map(([label, value]) => (
        <div key={label} className="first:col-span-2 sm:first:col-span-1">
          <dt className="text-sm text-gray-600">{label}</dt>
          <dd className="mt-1 text-xl font-semibold tabular-nums">{value}</dd>
        </div>
      ))}
    </Paper>
  );
}

const PAGE_SIZE = 10;
const date = (value: string) => new Date(value).toLocaleString();

function DeleteDialog({ item, pending, error, onClose, onConfirm }: {
  item: Dataset | Sample;
  pending: boolean;
  error: Error | null;
  onClose: () => void;
  onConfirm: () => void;
}) {
  const kind = 'name' in item ? 'dataset' : 'sample';
  const label = 'name' in item ? item.name : item.text;
  return (
    <Dialog open fullWidth maxWidth="xs" onClose={pending ? undefined : onClose}
      aria-labelledby="delete-title" aria-describedby="delete-description">
      <DialogTitle id="delete-title">Delete {kind}?</DialogTitle>
      <DialogContent>
        {error && <Alert severity="error" className="mb-3">{error.message}</Alert>}
        <p dir={textDirection(label)} className="user-text mb-2 wrap-anywhere whitespace-pre-wrap font-semibold">
          <MixedText text={label} />
        </p>
        <DialogContentText id="delete-description">
          {kind === 'dataset'
            ? 'This permanently deletes the dataset, all its samples, audio files and evaluation results.'
            : 'This permanently deletes the sample, its audio file and its evaluation measurements.'}
          {' '}This cannot be undone.
        </DialogContentText>
      </DialogContent>
      <DialogActions>
        <Button autoFocus color="inherit" disabled={pending} onClick={onClose}>Cancel</Button>
        <Button color="error" variant="contained" loading={pending} onClick={onConfirm}>Delete {kind}</Button>
      </DialogActions>
    </Dialog>
  );
}

export function DatasetsPage() {
  const [deleting, setDeleting] = useState<Dataset | null>(null);
  const [name, setName] = useState('');
  const client = useQueryClient();
  const navigate = useNavigate();
  const list = useQuery({
    queryKey: ['datasets'], queryFn: datasets.list, staleTime: 0,
    refetchInterval: query => query.state.data?.some(d => d.generating_count > 0) ? 3000 : false,
  });
  const create = useMutation({
    mutationFn: datasets.create,
    onSuccess: (dataset) => navigate('/datasets/' + dataset.id),
  });
  const remove = useMutation({
    mutationFn: datasets.remove,
    onSettled: () => client.invalidateQueries({ queryKey: ['datasets'] }),
  });
  const error = list.error || create.error;
  return (
    <section className="mx-auto grid max-w-5xl gap-5">
      <Typography variant="h5">Datasets</Typography>
      {list.data && <AudioSummary stats={audioTotals(list.data)} />}
      <form className="flex flex-wrap gap-3" onSubmit={(event) => {
        event.preventDefault();
        if (name.trim() && !create.isPending) create.mutate(name.trim());
      }}>
        <TextField className="flex-1" label="Dataset name" size="small" value={name}
          slotProps={{ htmlInput: { dir: textDirection(name), maxLength: 120 } }} onChange={event => setName(event.target.value)} />
        <Button type="submit" variant="contained" disabled={!name.trim() || create.isPending}>Create dataset</Button>
      </form>
      {(list.isPending || create.isPending || remove.isPending) && <LinearProgress />}
      {error && <Alert severity="error">{error.message}</Alert>}
      {remove.isSuccess && <Alert severity="success">Dataset deleted.</Alert>}
      {list.data?.length === 0 && <Typography>Create a dataset to start collecting speech samples.</Typography>}
      {deleting && <DeleteDialog item={deleting} pending={remove.isPending} error={remove.error}
        onClose={() => setDeleting(null)}
        onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })} />}
      {list.data?.map(dataset => (
        <Paper variant="outlined" key={dataset.id} className="flex flex-wrap items-center justify-between gap-3 p-4">
          <div className="min-w-0">
            {dataset.deleting ? <MixedText text={dataset.name} /> : <Link className="font-semibold wrap-anywhere text-blue-700"
              to={'/datasets/' + dataset.id}><MixedText text={dataset.name} /></Link>}
            <Typography variant="body2" color="text.secondary">
              {dataset.sample_count} samples · Created {date(dataset.created_at)}
            </Typography>
          </div>
          <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm tabular-nums">
            <span className="font-semibold">{durationLabel(dataset.duration_seconds)}</span>
            <span>{dataset.ready_count} {dataset.ready_count === 1 ? 'recording' : 'recordings'}</span>
            <span>{dataset.recorded_voices.length} {dataset.recorded_voices.length === 1 ? 'voice' : 'voices'}</span>
          </div>
          <Button color="error" disabled={remove.isPending} onClick={() => { remove.reset(); setDeleting(dataset); }}>{dataset.deleting ? 'Retry deletion' : 'Delete'}</Button>
        </Paper>
      ))}
    </section>
  );
}

function SampleRow({ sample, id, onDelete }: { sample: Sample; id: string; onDelete?: () => void }) {
  const [failed, setFailed] = useState(false);
  return (
    <Paper variant="outlined" className="grid min-w-0 gap-3 p-4">
      <div className="flex flex-wrap items-center gap-3">
        <Chip size="small" label={sample.status} color={sample.status === 'ready' ? 'success' : sample.status === 'failed' ? 'error' : 'info'} />
        <Typography variant="caption">{date(sample.created_at)} · {sample.model} · {sample.voice}</Typography>
        <Button size="small" color="error" disabled={!onDelete || sample.status === 'generating'}
          onClick={onDelete}>Delete sample</Button>
      </div>
      <p dir={textDirection(sample.text)} className="user-text"><MixedText text={sample.text} /></p>
      {sample.error && <Alert severity="error">{sample.error}</Alert>}
      {sample.status === 'ready' && <>
        <audio controls preload="none" className="w-full" aria-label="Sample audio"
          src={`${base}/${id}/samples/${sample.id}/audio`} onError={() => setFailed(true)} />
        {failed && <Alert severity="error">Audio unavailable. Reload to retry.</Alert>}
        <Typography variant="caption">{sample.duration?.toFixed(2)} s · {sample.sample_rate} Hz · {sample.size_bytes} bytes</Typography>
      </>}
    </Paper>
  );
}

export function DatasetPage() {
  const { id = '' } = useParams();
  return <DatasetEditor key={id} id={id} />;
}

function DatasetEditor({ id }: { id: string }) {
  const [deleting, setDeleting] = useState<Sample | null>(null);
  const [page, setPage] = useState(1);
  const [text, setText] = useState('');
  const [token, setToken] = useState(() => crypto.randomUUID());
  const client = useQueryClient();
  const queryKey = ['datasets', id];
  const detail = useQuery({
    queryKey, queryFn: () => datasets.detail(id), staleTime: 0,
    refetchInterval: query => query.state.data?.samples.some(s => s.status === 'generating') ? 2000 : false,
  });
  const add = useMutation({
    mutationFn: () => datasets.add(id, text.trim(), token),
    onSuccess: async () => {
      setPage(1);
      setText('');
      setToken(crypto.randomUUID());
      await client.invalidateQueries({ queryKey: ['datasets'] });
    },
  });
  const remove = useMutation({
    mutationFn: (sampleId: string) => datasets.removeSample(id, sampleId),
    onSuccess: async () => {
      await Promise.all(['datasets', 'benchmarks', 'measurements'].map(key =>
        client.invalidateQueries({ queryKey: [key] })));
    },
  });
  const data = detail.data;
  const total = data?.samples.length ?? 0;
  const pages = Math.ceil(total / PAGE_SIZE);
  const currentPage = Math.min(page, Math.max(1, pages));
  const start = (currentPage - 1) * PAGE_SIZE;
  const end = Math.min(start + PAGE_SIZE, total);
  const latest = data?.samples.find(s => s.id === add.data?.id);
  return (
    <section className="mx-auto grid max-w-4xl grid-cols-1 gap-4">
      <Link to="/datasets" className="text-blue-700">← All datasets</Link>
      {detail.isPending && <LinearProgress />}
      {detail.error && <Alert severity="error" action={<Button onClick={() => detail.refetch()}>Retry</Button>}>{detail.error.message}</Alert>}
      {data && <>
        <Typography variant="h5" dir={textDirection(data.name)} className="wrap-anywhere"><MixedText text={data.name} /></Typography>
        <Typography color="text.secondary">{data.sample_count} samples · Created {date(data.created_at)}</Typography>
        <AudioSummary stats={data} />
        <TextField multiline minRows={3} label="Sample text" value={text} disabled={add.isPending}
          slotProps={{ htmlInput: { maxLength: 2000, dir: textDirection(text) } }}
          helperText={`Gemini · Iranian Persian · Text sent via OpenRouter · ${text.length}/2000`}
          onChange={event => { setText(event.target.value); setToken(crypto.randomUUID()); add.reset(); }} />
        <Typography variant="body2" color="text.secondary">
          Each sample gets one randomly selected Gemini voice from {data.voices.join(', ')}.
        </Typography>
        <Button className="justify-self-start" variant="contained" disabled={!text.trim() || add.isPending}
          onClick={() => add.mutate()}>Generate speech</Button>
        {add.error && <Alert severity="error">{add.error.message}</Alert>}
        {(add.isPending || data.samples.some(s => s.status === 'generating')) && <LinearProgress />}
        {latest?.status === 'ready' && <Alert severity="success">Sample saved. Audio is ready.</Alert>}
        {data.samples.length === 0 && <Typography>Enter text above to generate your first sample.</Typography>}
        {deleting && <DeleteDialog item={deleting} pending={remove.isPending} error={remove.error}
          onClose={() => setDeleting(null)}
          onConfirm={() => remove.mutate(deleting.id, { onSuccess: () => setDeleting(null) })} />}
        {remove.isSuccess && <Alert severity="success" onClose={() => remove.reset()}>Sample deleted.</Alert>}
        {total > 0 && (
          <div className="flex flex-wrap items-center justify-between gap-2">
            <Typography variant="body2" color="text.secondary">
              Samples {start + 1}–{end} of {total}
            </Typography>
            {pages > 1 && <Pagination aria-label="Sample pages" size="small" color="primary"
              count={pages} page={currentPage} onChange={(_, value) => setPage(value)} />}
          </div>
        )}
        {data.samples.slice(start, end).map(sample => <SampleRow key={sample.id} id={id} sample={sample}
          onDelete={remove.isPending ? undefined : () => { remove.reset(); setDeleting(sample); }} />)}
      </>}
    </section>
  );
}
