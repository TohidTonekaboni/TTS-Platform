import type {
  Draft, Experiment, ExperimentStatus, ExperimentSummary, GenerationJob, ModelSelection, Run,
} from '../../types/domain';
import { defaultSelection } from '../../utils/selection';
import type { TtsApi } from '../types';
import { hash, mockPeaks, mockWav } from './audio';
import { MOCK_MODELS, type MockModel } from './models';
import { seedDb } from './seed';

export interface StoredJob extends ModelSelection {
  id: string;
  startAt: number;
  readyAt: number;
  attempt: number;
}
export interface StoredRun {
  id: string;
  createdAt: string;
  inputText: string;
  jobs: StoredJob[];
}
export interface StoredExperiment {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  draft: Draft;
  runs: StoredRun[];
}

const KEY = 'digipay-tts-mock-v1';

const findModel = (id: string): MockModel => {
  const model = MOCK_MODELS.find((m) => m.id === id);
  if (!model) throw new Error(`Unknown model: ${id}`);
  return model;
};

function durationOf(text: string, job: StoredJob): number {
  const speed = Number(job.params.speed ?? 1);
  return Math.round((Math.min(30, Math.max(2, text.length / 14)) / speed) * 10) / 10;
}

/** Job state is derived from timestamps, so it survives reloads without timers. */
function toJob(stored: StoredJob, text: string, now: number): GenerationJob {
  const { startAt, readyAt, attempt, ...selection } = stored;
  const model = findModel(stored.modelId);
  const base = { ...selection, modelName: model.name, modelVersion: model.version };

  if (now < startAt) return { ...base, status: 'queued' };
  if (now < readyAt) return { ...base, status: 'processing' };
  if (model.id === 'kavir' && attempt === 1) {
    return { ...base, status: 'failed', error: 'Inference worker timed out (mock 504). No audio was saved.' };
  }
  const durationSec = durationOf(text, stored);
  return {
    ...base,
    status: 'completed',
    audio: {
      id: stored.id,
      durationSec,
      sampleRate: model.sampleRate,
      peaks: mockPeaks(hash(stored.id), durationSec),
      metrics: [
        { key: 'latency', label: 'Latency', value: Number((durationSec * model.rtf + model.ttfaMs / 1000).toFixed(2)), unit: 's' },
        { key: 'ttfa', label: 'TTFA', value: model.ttfaMs, unit: 'ms' },
        { key: 'rtf', label: 'RTF', value: model.rtf },
      ],
    },
  };
}

function toExperiment(e: StoredExperiment, now: number): Experiment {
  const runs: Run[] = e.runs.map((r) => ({
    id: r.id,
    createdAt: r.createdAt,
    inputText: r.inputText,
    jobs: r.jobs.map((j) => toJob(j, r.inputText, now)),
  }));
  const jobs = runs.flatMap((r) => r.jobs);
  const status: ExperimentStatus = !jobs.length
    ? 'draft'
    : jobs.some((j) => j.status === 'queued' || j.status === 'processing')
      ? 'processing'
      : jobs.some((j) => j.status === 'failed')
        ? 'failed'
        : 'completed';
  return {
    id: e.id,
    name: e.name,
    description: e.description,
    createdAt: e.createdAt,
    draft: e.draft,
    runs,
    status,
    modelCount: new Set(jobs.map((j) => j.modelId)).size,
    audioCount: jobs.filter((j) => j.status === 'completed').length,
  };
}

export function createMockApi({ latencyMs = 250, jobMs = 1200 } = {}): TtsApi {
  let memory: StoredExperiment[] | null = null;

  const load = (): StoredExperiment[] => {
    if (memory) return memory;
    try {
      const saved = globalThis.localStorage?.getItem(KEY);
      if (saved) return (memory = JSON.parse(saved) as StoredExperiment[]);
    } catch {
      // Storage blocked or corrupt: fall back to seed data.
    }
    return (memory = seedDb());
  };
  const save = (db: StoredExperiment[]) => {
    memory = db;
    try {
      globalThis.localStorage?.setItem(KEY, JSON.stringify(db));
    } catch {
      // Keep working from memory.
    }
  };
  const reply = <T>(value: () => T): Promise<T> =>
    new Promise((resolve, reject) =>
      setTimeout(() => {
        try {
          resolve(value());
        } catch (error) {
          reject(error);
        }
      }, latencyMs),
    );
  const find = (id: string) => {
    const experiment = load().find((e) => e.id === id);
    if (!experiment) throw new Error('Experiment not found');
    return experiment;
  };
  const update = (id: string, change: (e: StoredExperiment) => StoredExperiment) => {
    find(id);
    save(load().map((e) => (e.id === id ? change(e) : e)));
  };
  const schedule = (job: StoredJob, index: number): StoredJob => {
    const startAt = Date.now() + (jobMs / 4) * index;
    return { ...job, startAt, readyAt: startAt + jobMs + jobMs * 3 * findModel(job.modelId).rtf };
  };
  const insert = (experiment: StoredExperiment) => {
    save([experiment, ...load()]);
    return toExperiment(experiment, Date.now());
  };
  const newId = (prefix: string) => `${prefix}-${crypto.randomUUID().slice(0, 8)}`;

  return {
    listModels: () => reply(() => MOCK_MODELS.map(({ rtf: _r, ttfaMs: _t, sampleRate: _s, ...model }) => model)),
    listExperiments: () =>
      reply((): ExperimentSummary[] =>
        load().map((e) => {
          const { runs: _runs, draft: _draft, ...summary } = toExperiment(e, Date.now());
          return summary;
        }),
      ),
    getExperiment: (id) => reply(() => toExperiment(find(id), Date.now())),
    createExperiment: ({ name, description }) =>
      reply(() =>
        insert({
          id: newId('exp'),
          name,
          description: description ?? '',
          createdAt: new Date().toISOString(),
          draft: { text: '', selections: MOCK_MODELS.slice(0, 2).map(defaultSelection) },
          runs: [],
        }),
      ),
    duplicateExperiment: (id) =>
      reply(() => {
        const source = find(id);
        return insert({
          ...source,
          id: newId('exp'),
          name: `${source.name} (copy)`,
          createdAt: new Date().toISOString(),
          draft: structuredClone(source.draft),
          runs: [],
        });
      }),
    deleteExperiment: (id) => reply(() => save(load().filter((e) => e.id !== id))),
    saveDraft: (id, draft) => reply(() => update(id, (e) => ({ ...e, draft }))),
    createRun: (id, { inputText, selections }) =>
      reply(() => {
        if (!inputText.trim() || !selections.length) throw new Error('Text and at least one model are required');
        const runId = newId('run');
        const jobs = selections.map((s, i) =>
          schedule({ ...s, id: `${runId}-${s.modelId}`, attempt: 1, startAt: 0, readyAt: 0 }, i),
        );
        update(id, (e) => ({
          ...e,
          runs: [...e.runs, { id: runId, createdAt: new Date().toISOString(), inputText, jobs }],
        }));
      }),
    retryJob: (id, jobId) =>
      reply(() =>
        update(id, (e) => ({
          ...e,
          runs: e.runs.map((r) => ({
            ...r,
            jobs: r.jobs.map((j) => (j.id === jobId ? schedule({ ...j, attempt: j.attempt + 1 }, 0) : j)),
          })),
        })),
      ),
    getAudio: (audioId) =>
      reply(() => {
        for (const experiment of load()) {
          for (const run of experiment.runs) {
            const job = run.jobs.find((j) => j.id === audioId);
            if (job) return mockWav(hash(job.id), durationOf(run.inputText, job));
          }
        }
        throw new Error('Audio not found');
      }),
    subscribe: (_id, onChange) => {
      const timer = setInterval(onChange, 700);
      return () => clearInterval(timer);
    },
  };
}
