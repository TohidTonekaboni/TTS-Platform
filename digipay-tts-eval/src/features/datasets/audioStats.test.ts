import { expect, test } from 'vitest';
import { audioTotals, durationLabel } from './audioStats';

test('totals count shared voices once and skip datasets pending deletion', () => {
  const dataset = {
    id: 'a', name: 'A', created_at: '', sample_count: 4, ready_count: 2,
    generating_count: 1, duration_seconds: 30.3, recorded_voices: ['Kore'], deleting: false,
  };
  const totals = audioTotals([
    dataset,
    { ...dataset, id: 'b', recorded_voices: ['Kore', 'Zephyr'] },
    { ...dataset, id: 'c', deleting: true, recorded_voices: ['Charon'] },
  ]);
  expect(totals.ready_count).toBe(4);
  expect(totals.recorded_voices).toEqual(['Kore', 'Zephyr']);
  expect(durationLabel(totals.duration_seconds)).toBe('1m 1s');
});

test('audio duration supports empty, short and multi-hour datasets', () => {
  expect(durationLabel(0)).toBe('0s');
  expect(durationLabel(0.25)).toBe('<1s');
  expect(durationLabel(7209)).toBe('2h 0m 9s');
});
