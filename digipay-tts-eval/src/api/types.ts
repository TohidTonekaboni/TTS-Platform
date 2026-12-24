import type { Draft, Experiment, ExperimentSummary, ModelSelection, TtsModel } from '../types/domain';

export interface CreateExperimentInput {
  name: string;
  description?: string;
}

export interface CreateRunInput {
  inputText: string;
  selections: ModelSelection[];
}

/** The only surface the UI talks to. Implemented by the mock and HTTP backends. */
export interface TtsApi {
  listModels(): Promise<TtsModel[]>;
  listExperiments(): Promise<ExperimentSummary[]>;
  getExperiment(id: string): Promise<Experiment>;
  createExperiment(input: CreateExperimentInput): Promise<Experiment>;
  duplicateExperiment(id: string): Promise<Experiment>;
  deleteExperiment(id: string): Promise<void>;
  saveDraft(experimentId: string, draft: Draft): Promise<void>;
  createRun(experimentId: string, input: CreateRunInput): Promise<void>;
  retryJob(experimentId: string, jobId: string): Promise<void>;
  getAudio(audioId: string): Promise<Blob>;
  /**
   * Calls onChange whenever job statuses may have changed; returns unsubscribe.
   * Back it with polling, SSE or WebSocket without touching any component.
   */
  subscribe(experimentId: string, onChange: () => void): () => void;
}
