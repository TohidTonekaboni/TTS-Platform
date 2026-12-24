import { createHttpApi } from './httpApi';
import { createMockApi } from './mock/mockApi';
import type { TtsApi } from './types';

const baseUrl = import.meta.env.VITE_API_BASE_URL as string | undefined;

export const isMockApi = !baseUrl;
export const api: TtsApi = baseUrl ? createHttpApi(baseUrl) : createMockApi();
