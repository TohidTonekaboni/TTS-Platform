import { createExperimentApi } from './experimentApi';
import { createHttpApi } from './httpApi';
import { createMockApi } from './mock/mockApi';
import type { TtsApi } from './types';

const baseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const isMockApi = import.meta.env.VITE_USE_MOCK === 'true';
export const usesLiveSpeech = !isMockApi && !baseUrl;
export const api: TtsApi = isMockApi ? createMockApi() : baseUrl ? createHttpApi(baseUrl) : createExperimentApi();
