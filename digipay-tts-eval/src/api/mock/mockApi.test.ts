import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { createMockApi } from './mockApi';

async function flush<T>(promise: Promise<T>): Promise<T> {
  await vi.advanceTimersByTimeAsync(1);
  return promise;
}

describe('mock API', () => {
  beforeEach(() => vi.useFakeTimers());
  afterEach(() => vi.useRealTimers());

  it('moves jobs to completion, fails Kavir once, then succeeds on retry', async () => {
    const api = createMockApi({ latencyMs: 0, jobMs: 100 });
    const { id, draft } = await flush(api.createExperiment({ name: 'T' }));
    const kavir = { modelId: 'kavir', language: 'fa-IR', params: {} };
    await flush(api.createRun(id, { inputText: 'سلام', selections: [...draft.selections, kavir] }));
    expect((await flush(api.getExperiment(id))).status).toBe('processing');

    await vi.advanceTimersByTimeAsync(2000);
    const done = await flush(api.getExperiment(id));
    expect(done.audioCount).toBe(2);
    expect(done.status).toBe('failed');

    await flush(api.retryJob(id, done.runs[0].jobs[2].id));
    await vi.advanceTimersByTimeAsync(2000);
    expect((await flush(api.getExperiment(id))).status).toBe('completed');
  });

  it('deletes an experiment together with its audio', async () => {
    const api = createMockApi({ latencyMs: 0 });
    const audioId = 'exp-otp-run1-sepid';
    expect((await flush(api.getAudio(audioId))).type).toBe('audio/wav');
    await flush(api.deleteExperiment('exp-otp'));
    const missing = expect(api.getAudio(audioId)).rejects.toThrow('Audio not found');
    await vi.advanceTimersByTimeAsync(1);
    await missing;
  });
});
