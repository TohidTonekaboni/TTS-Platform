export interface Dataset {
  id: string;
  name: string;
  created_at: string;
  sample_count: number;
  ready_count: number;
  generating_count: number;
  duration_seconds: number;
  recorded_voices: string[];
  deleting: boolean;
}

export interface Sample {
  id: string;
  text: string;
  normalized_text: string | null;
  created_at: string;
  model: string;
  voice: string;
  status: 'generating' | 'ready' | 'failed';
  duration: number | null;
  sample_rate: number | null;
  size_bytes: number | null;
  error: string | null;
}

export const base = '/tts/datasets';

export async function request<T>(path: string, method = 'GET', body?: object): Promise<T> {
  const response = await fetch(path, {
    method,
    headers: body && { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  const result = response.status === 204 ? undefined : await response.json().catch(() => null);
  if (!response.ok || result === null) {
    throw new Error(typeof result?.detail === 'string' ? result.detail : 'Dataset request failed. Check the server and retry.');
  }
  return result;
}

export const datasets = {
  list: () => request<Dataset[]>(base),
  create: (name: string) => request<Dataset>(base, 'POST', { name }),
  remove: (id: string) => request<void>(base + '/' + id, 'DELETE'),
  removeSample: (id: string, sampleId: string) => request<void>(`${base}/${id}/samples/${sampleId}`, 'DELETE'),
  detail: (id: string) => request<Dataset & { samples: Sample[]; voices: string[] }>(base + '/' + id),
  add: (id: string, text: string, request_id: string) =>
    request<Sample>(base + `/${id}/samples`, 'POST', { text, request_id }),
};
