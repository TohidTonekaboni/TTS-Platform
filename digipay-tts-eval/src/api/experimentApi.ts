import type { Experiment, GenerationJob } from '../types/domain';
import { defaultSelection } from '../utils/selection';
import { models, synthesize } from './speech';
import type { TtsApi } from './types';

function openDatabase() {
  return new Promise<IDBDatabase>((resolve, reject) => {
    const request = indexedDB.open('digipay-tts', 1);
    request.onupgradeneeded = () => {
      request.result.createObjectStore('experiments', { keyPath: 'id' });
      request.result.createObjectStore('audio');
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function read<T>(request: IDBRequest<T>) {
  return new Promise<T>((resolve, reject) => {
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}

function summarize(e: Experiment) {
  const jobs = e.runs.flatMap(r => r.jobs);
  e.modelCount = new Set(jobs.map(j => j.modelId)).size;
  e.audioCount = jobs.filter(j => j.audio).length;
  e.status = !jobs.length ? 'draft' : jobs.some(j => j.status === 'processing') ? 'processing'
    : jobs.some(j => j.status === 'failed') ? 'failed' : 'completed';
  return e;
}

export function createExperimentApi(): TtsApi {
  const database = openDatabase();
  // Never automatically resubmit a potentially billed request after navigation.
  const active = new Set<string>();
  function display(e: Experiment) {
    for (const job of e.runs.flatMap(r => r.jobs)) {
      if (job.status === 'processing' && !active.has(job.id)) {
        job.status = 'failed';
        job.error = ['chatterbox', 'omnivoice', 'piper-lca'].includes(job.modelId)
          ? 'Local generation interrupted or running in another tab.'
          : 'Request interrupted or running in another tab. Check OpenRouter before retrying.';
      }
    }
    return summarize(e);
  }

  async function get(id: string) {
    const db = await database;
    const e: Experiment = await read(db.transaction('experiments').objectStore('experiments').get(id));
    if (!e) throw new Error('Experiment not found');
    return display(e);
  }

  // Read and write in one transaction so concurrent model completions preserve drafts and other jobs.
  async function update(id: string, change: (e: Experiment, audio: IDBObjectStore) => void, insert?: Experiment) {
    const db = await database;
    const tx = db.transaction(['experiments', 'audio'], 'readwrite');
    const store = tx.objectStore('experiments');
    const e: Experiment = insert ?? await read(store.get(id));
    if (!e) throw new Error('Experiment not found');
    change(e, tx.objectStore('audio'));
    store.put(summarize(e));
    await new Promise<void>((resolve, reject) => {
      tx.oncomplete = () => resolve();
      tx.onabort = () => reject(tx.error);
    });
  }

  async function generate(id: string, job: GenerationJob, text: string) {
    active.add(job.id);
    try {
      const result = await synthesize(job, text);
      await update(id, (e, audio) => {
        const current = e.runs.flatMap(r => r.jobs).find(j => j.id === job.id)!;
        audio.put(result.blob, job.id);
        current.audio = result.audio;
        current.status = 'completed';
      });
    } catch (error) {
      await update(id, e => {
        const current = e.runs.flatMap(r => r.jobs).find(j => j.id === job.id)!;
        current.status = 'failed';
        current.error = error instanceof Error ? error.message : 'Speech generation failed.';
      }).catch(() => { /* The experiment may have been deleted during generation. */ });
    } finally {
      active.delete(job.id);
    }
  }

  async function create(name: string, description: string, draft = { text: '', selections: models.map(defaultSelection) }) {
    const e: Experiment = { id: crypto.randomUUID(), name, description, draft, createdAt: new Date().toISOString(),
      runs: [], status: 'draft', modelCount: 0, audioCount: 0 };
    await update(e.id, () => {}, e);
    return e;
  }

  return {
    listModels: async () => models,
    listExperiments: async () => {
      const db = await database;
      const rows: Experiment[] = await read(db.transaction('experiments').objectStore('experiments').getAll());
      return rows.map(display).sort((a, b) => b.createdAt.localeCompare(a.createdAt));
    },
    getExperiment: get,
    createExperiment: ({ name, description }) => create(name, description ?? ''),
    duplicateExperiment: async id => {
      const e = await get(id);
      return create(e.name + ' (copy)', e.description, e.draft);
    },
    deleteExperiment: async id => {
      const db = await database;
      const tx = db.transaction(['experiments', 'audio'], 'readwrite');
      const store = tx.objectStore('experiments');
      const e: Experiment = await read(store.get(id));
      for (const job of e.runs.flatMap(r => r.jobs)) tx.objectStore('audio').delete(job.id);
      await read(store.delete(id));
    },
    saveDraft: (id, draft) => update(id, e => { e.draft = draft; }),
    createRun: async (id, { inputText, selections }) => {
      if (!inputText.trim() || !selections.length) throw new Error('Choose a model and enter text.');
      const jobs = selections.map((s): GenerationJob => {
        const model = models.find(m => m.id === s.modelId);
        if (!model) throw new Error('Unknown model');
        return { ...s, voice: s.voice?.trim() || model.voices[0], id: crypto.randomUUID(), modelName: model.name, modelVersion: model.version, status: 'processing' };
      });
      await update(id, e => {
        const latest = e.runs.at(-1);
        if (latest?.inputText === inputText && !latest.jobs.some(j => jobs.some(next => next.modelId === j.modelId))) {
          latest.jobs.push(...jobs);
          return;
        }
        e.runs.push({ id: crypto.randomUUID(), createdAt: new Date().toISOString(), inputText, jobs });
      });
      for (const job of jobs) void generate(id, job, inputText);
    },
    retryJob: async (id, jobId) => {
      const e = await get(id);
      const run = e.runs.find(r => r.jobs.some(j => j.id === jobId));
      const job = run?.jobs.find(j => j.id === jobId);
      if (!run || job?.status !== 'failed') throw new Error('Job unavailable');
      await update(id, current => {
        const target = current.runs.flatMap(r => r.jobs).find(j => j.id === jobId)!;
        if (target.audio || active.has(jobId)) throw new Error('Job already started');
        target.status = 'processing';
        delete target.error;
      });
      void generate(id, job, run.inputText);
    },
    getAudio: async id => {
      const db = await database;
      const blob = await read(db.transaction('audio').objectStore('audio').get(id));
      if (!blob) throw new Error('Audio unavailable');
      return blob;
    },
    subscribe: (_, refresh) => {
      const timer = window.setInterval(refresh, 1000);
      return () => window.clearInterval(timer);
    },
  };
}
