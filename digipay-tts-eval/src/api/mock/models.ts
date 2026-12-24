import type { ParamSpec, TtsModel } from '../../types/domain';

// Fictional models for the mock backend. The real list comes from GET /models.
const speed: ParamSpec = { key: 'speed', label: 'Speed', type: 'slider', min: 0.5, max: 1.5, step: 0.05, default: 1, unit: '×' };

export interface MockModel extends TtsModel {
  rtf: number;
  ttfaMs: number;
  sampleRate: number;
}

export const MOCK_MODELS: MockModel[] = [
  {
    id: 'nava', name: 'Nava TTS', version: 'v2.1', description: 'Multi-speaker, Persian and English',
    voices: ['Sara', 'Arman', 'Neda'], languages: ['fa-IR', 'en-US'],
    params: [speed, { key: 'variability', label: 'Variability', type: 'slider', min: 0, max: 1, step: 0.05, default: 0.4 }],
    rtf: 0.21, ttfaMs: 180, sampleRate: 24000,
  },
  {
    id: 'sepid', name: 'Sepid Neural', version: 'v1.4', description: 'Persian-focused',
    voices: ['Mina', 'Kian'], languages: ['fa-IR'],
    params: [speed, { key: 'normalize', label: 'Text normalization', type: 'switch', default: true }],
    rtf: 0.12, ttfaMs: 120, sampleRate: 22050,
  },
  {
    id: 'aria', name: 'Aria Stream', version: 'v0.9', description: 'Streaming, single voice',
    voices: [], languages: ['fa-IR', 'en-US'],
    params: [speed, { key: 'chunk', label: 'Chunk size', type: 'select', options: ['small', 'medium', 'large'], default: 'medium' }],
    rtf: 0.08, ttfaMs: 90, sampleRate: 16000,
  },
  {
    id: 'kavir', name: 'Kavir XL', version: 'v3.0', description: 'High fidelity, slower (fails on first try in the mock)',
    voices: ['Leila', 'Reza'], languages: ['fa-IR', 'en-US'],
    params: [speed], rtf: 0.64, ttfaMs: 540, sampleRate: 48000,
  },
];
