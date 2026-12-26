export type JobStatus = 'queued' | 'processing' | 'completed' | 'failed';
export type ExperimentStatus = 'draft' | 'processing' | 'completed' | 'failed';

/** Describes one model setting. The UI renders controls from this schema. */
export type ParamSpec =
  | { key: string; label: string; type: 'slider'; min: number; max: number; step: number; default: number; unit?: string }
  | { key: string; label: string; type: 'switch'; default: boolean }
  | { key: string; label: string; type: 'select'; options: string[]; default: string };

export type ParamValue = number | boolean | string;

export interface TtsModel {
  id: string;
  name: string;
  version: string;
  description: string;
  /** Empty when the model has a single fixed voice. */
  voices: string[];
  languages: string[];
  params: ParamSpec[];
}

export interface ModelSelection {
  modelId: string;
  voice?: string;
  language: string;
  params: Record<string, ParamValue>;
}

export interface Metric {
  key: string;
  label: string;
  value: number;
  unit?: string;
}

export interface AudioResult {
  id: string;
  format?: 'mp3' | 'wav';
  durationSec: number;
  sampleRate: number;
  /** Normalised 0..1 amplitudes for the waveform. */
  peaks: number[];
  metrics: Metric[];
}

export interface GenerationJob extends ModelSelection {
  id: string;
  modelName: string;
  modelVersion: string;
  status: JobStatus;
  error?: string;
  audio?: AudioResult;
}

/** One execution. The input text is frozen so all jobs compare like for like. */
export interface Run {
  id: string;
  createdAt: string;
  inputText: string;
  jobs: GenerationJob[];
}

export interface Draft {
  text: string;
  selections: ModelSelection[];
}

export interface ExperimentSummary {
  id: string;
  name: string;
  description: string;
  createdAt: string;
  modelCount: number;
  audioCount: number;
  status: ExperimentStatus;
}

export interface Experiment extends ExperimentSummary {
  runs: Run[];
  draft: Draft;
}
