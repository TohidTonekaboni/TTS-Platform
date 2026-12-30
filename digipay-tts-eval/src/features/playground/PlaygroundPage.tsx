import { textDirection } from '../../utils/bidi';
import { MixedText } from '../../components/common/MixedText';
import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Paper from '@mui/material/Paper';
import Skeleton from '@mui/material/Skeleton';
import Tab from '@mui/material/Tab';
import Tabs from '@mui/material/Tabs';
import Typography from '@mui/material/Typography';
import { ArrowLeft, Copy, Trash2 } from 'lucide-react';
import { useState } from 'react';
import { Link, useNavigate, useParams, useSearchParams } from 'react-router-dom';
import { usesLiveSpeech } from '../../api';
import { EmptyState, ErrorState } from '../../components/common/States';
import { StatusChip } from '../../components/common/StatusChip';
import { useExperiment, useExperimentActions, useModels, useRunActions } from '../../hooks/queries';
import { defaultSelection } from '../../utils/selection';
import type { Experiment, ModelSelection, TtsModel } from '../../types/domain';
import { formatDate, formatDateTime, plural } from '../../utils/format';
import { DeleteExperimentDialog } from '../experiments/DeleteExperimentDialog';
import { MetricsTable } from './MetricsTable';
import { ModelConfigPanel } from './ModelConfigPanel';
import { ResultCard } from './ResultCard';
import { TextInputPanel } from './TextInputPanel';
import { useDraft } from './useDraft';

export function PlaygroundPage() {
  const { experimentId = '' } = useParams();
  const experiment = useExperiment(experimentId);
  const models = useModels();

  if (experiment.isError || models.isError) {
    return (
      <div className="flex flex-col items-start gap-4">
        <BackLink />
        <ErrorState message="This experiment could not be loaded. It may have been deleted."
          onRetry={() => { void experiment.refetch(); void models.refetch(); }} />
      </div>
    );
  }
  if (!experiment.data || !models.data) {
    return (
      <div role="status" aria-label="Loading experiment" className="flex flex-col gap-4">
        <Skeleton variant="rounded" width={320} height={32} />
        <div className="grid gap-5 lg:grid-cols-[380px_1fr]">
          <Skeleton variant="rounded" height={480} />
          <Skeleton variant="rounded" height={480} />
        </div>
      </div>
    );
  }
  // key resets local editing state when moving between experiments.
  return <Playground key={experimentId} experiment={experiment.data} models={models.data} />;
}

function BackLink() {
  return (
    <Button component={Link} to="/experiments" startIcon={<ArrowLeft size={16} />} sx={{ alignSelf: 'flex-start', px: 0 }}>
      Back to experiments
    </Button>
  );
}

function Playground({ experiment, models }: { experiment: Experiment; models: TtsModel[] }) {
  const navigate = useNavigate();
  const [params, setParams] = useSearchParams();
  const [confirmDelete, setConfirmDelete] = useState(false);
  const { duplicate } = useExperimentActions();
  const { createRun, retry } = useRunActions(experiment.id);
  const { draft, update, saveFailed } = useDraft(experiment.id, experiment.draft);

  const runIndex = experiment.runs.findIndex((r) => r.id === params.get('run'));
  const run = runIndex >= 0 ? experiment.runs[runIndex] : experiment.runs.at(-1);
  const hasText = Boolean(draft.text.trim());
  const canGenerate = hasText && draft.selections.length > 0;

  const selections = usesLiveSpeech
    ? models.map(model => draft.selections.find(s => s.modelId === model.id) ?? defaultSelection(model))
    : draft.selections;
  const busyModels = new Set(experiment.runs.flatMap(r => r.jobs)
    .filter(j => j.status === 'processing' || j.status === 'queued').map(j => j.modelId));
  if (createRun.isPending) createRun.variables.selections.forEach(s => busyModels.add(s.modelId));

  function generate(selected: ModelSelection[]) {
    createRun.mutate(
      { inputText: draft.text, selections: selected },
      { onSuccess: () => setParams({}, { replace: true }) },
    );
  }

  return (
    <div className="flex flex-col gap-5">
      <header className="flex flex-col gap-2">
        <BackLink />
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div className="min-w-0">
            <Typography variant="h1" dir={textDirection(experiment.name)}><MixedText text={experiment.name} /></Typography>
            <Typography color="text.secondary" dir={textDirection(experiment.description ?? '')}><MixedText text={experiment.description ?? ''} /></Typography>
            <div className="mt-2 flex flex-wrap items-center gap-3 text-[13px] text-gray-500">
              <StatusChip status={experiment.status} />
              <span>Created {formatDate(experiment.createdAt)}</span>
              <span>{plural(experiment.audioCount, 'audio file')}</span>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <Button variant="outlined" color="inherit" startIcon={<Copy size={16} />} loading={duplicate.isPending}
              onClick={() => duplicate.mutate(experiment.id, { onSuccess: (e) => navigate(`/experiments/${e.id}`) })}>
              Duplicate setup
            </Button>
            <Button variant="outlined" color="inherit" disabled>Export results · Soon</Button>
            <Button variant="outlined" color="error" startIcon={<Trash2 size={16} />} onClick={() => setConfirmDelete(true)}>
              Delete
            </Button>
          </div>
        </div>
      </header>

      {saveFailed && <Alert severity="warning">Your latest text and settings could not be saved.</Alert>}

      <div className="grid items-start gap-5 lg:grid-cols-[380px_minmax(0,1fr)]">
        <div className="flex flex-col gap-4">
          <TextInputPanel text={draft.text} onChange={(text) => update({ text })} />
          <ModelConfigPanel models={models} selections={selections} hasText={hasText}
            busyModels={busyModels} onGenerate={selection => generate([selection])}
            onChange={(selections) => update({ selections })} />
          {createRun.isError && <Alert severity="error">Generation could not be started. Try again.</Alert>}
          {!usesLiveSpeech && <Button variant="contained" size="large" disabled={!canGenerate} loading={createRun.isPending} onClick={() => generate(selections)}>
            Generate Speech{draft.selections.length > 0 && ` · ${plural(draft.selections.length, 'model')}`}
          </Button>}
          <Typography variant="caption" color="text.secondary" align="center">
            {!hasText ? 'Enter some text to continue.' : !selections.length ? 'Select at least one model.' : usesLiveSpeech
              ? 'Gemini and ElevenLabs are billable. Chatterbox, OmniVoice and Piper LCA run locally. Keep this tab open. Results are saved in this browser.'
              : 'Each run is saved in this experiment.'}
          </Typography>
        </div>

        <section aria-label="Comparison" className="flex min-w-0 flex-col gap-3.5">
          <Typography variant="h2">Generated voices</Typography>
          {!run ? (
            <EmptyState title="No audio yet" description={usesLiveSpeech ? "Enter text and generate speech from any model. Use the same text to compare results." : "Enter text, select one or more models, then choose Generate Speech."} />
          ) : (
            <>
              <Tabs value={run.id} variant="scrollable" onChange={(_e, id) => setParams({ run: id }, { replace: true })}>
                {experiment.runs.map((r, i) => <Tab key={r.id} value={r.id} label={`Run ${i + 1}`} />).reverse()}
              </Tabs>
              <Paper variant="outlined" className="px-4 py-3">
                <div className="flex flex-wrap justify-between gap-2 text-xs text-gray-500">
                  <span>Same input for every model in this run · {formatDateTime(run.createdAt)}</span>
                  {run.inputText !== draft.text && <span className="text-amber-800">The input text has changed since this run.</span>}
                </div>
                <p dir={textDirection(run.inputText)} className="user-text mt-2 mb-0"><MixedText text={run.inputText} /></p>
              </Paper>
              <div className="grid gap-3.5 [grid-template-columns:repeat(auto-fill,minmax(min(320px,100%),1fr))]">
                {run.jobs.map((job) => (
                  <ResultCard key={job.id} job={job} onRetry={() => retry.mutate(job.id)}
                    retrying={retry.isPending && retry.variables === job.id} />
                ))}
              </div>
              {retry.isError && <Alert severity="error">Retry failed. Try again.</Alert>}
              <MetricsTable jobs={run.jobs} />
            </>
          )}
        </section>
      </div>

      {confirmDelete && (
        <DeleteExperimentDialog experiment={experiment} onClose={() => setConfirmDelete(false)}
          onDeleted={() => navigate('/experiments', { replace: true })} />
      )}
    </div>
  );
}
