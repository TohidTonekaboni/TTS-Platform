import type { Experiment, ExperimentSummary, TtsModel } from '../types/domain';
import type { TtsApi } from './types';

export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
  ) {
    super(message);
  }
}

export function createHttpApi(baseUrl: string, pollMs = 2000): TtsApi {
  const root = baseUrl.replace(/\/$/, '');

  async function send(path: string, method = 'GET', body?: unknown): Promise<Response> {
    const response = await fetch(root + path, {
      method,
      credentials: 'include',
      headers: body ? { 'Content-Type': 'application/json' } : undefined,
      body: body ? JSON.stringify(body) : undefined,
    });
    if (!response.ok) throw new ApiError(`${method} ${path} failed (${response.status})`, response.status);
    return response;
  }
  const json = async <T>(path: string, method?: string, body?: unknown) =>
    (await send(path, method, body)).json() as Promise<T>;
  const id = encodeURIComponent;

  return {
    listModels: () => json<TtsModel[]>('/models'),
    listExperiments: () => json<ExperimentSummary[]>('/experiments'),
    getExperiment: (e) => json<Experiment>(`/experiments/${id(e)}`),
    createExperiment: (input) => json<Experiment>('/experiments', 'POST', input),
    duplicateExperiment: (e) => json<Experiment>(`/experiments/${id(e)}/duplicate`, 'POST'),
    deleteExperiment: async (e) => void (await send(`/experiments/${id(e)}`, 'DELETE')),
    saveDraft: async (e, draft) => void (await send(`/experiments/${id(e)}/draft`, 'PUT', draft)),
    createRun: async (e, input) => void (await send(`/experiments/${id(e)}/runs`, 'POST', input)),
    retryJob: async (_e, job) => void (await send(`/jobs/${id(job)}/retry`, 'POST')),
    getAudio: async (audioId) => (await send(`/audio/${id(audioId)}`)).blob(),
    // Polling for now. Swap for EventSource or WebSocket here.
    subscribe: (_experimentId, onChange) => {
      const timer = window.setInterval(onChange, pollMs);
      return () => window.clearInterval(timer);
    },
  };
}
