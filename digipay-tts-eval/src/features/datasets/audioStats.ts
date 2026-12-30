import type { Dataset } from '../../api/datasets';

export type AudioStats = Pick<Dataset, 'duration_seconds' | 'ready_count' | 'recorded_voices'>;

export function audioTotals(datasets: Dataset[]): AudioStats {
  const active = datasets.filter(dataset => !dataset.deleting);
  return {
    duration_seconds: active.reduce((sum, d) => sum + d.duration_seconds, 0),
    ready_count: active.reduce((sum, d) => sum + d.ready_count, 0),
    recorded_voices: [...new Set(active.flatMap(d => d.recorded_voices))],
  };
}

export function durationLabel(seconds: number) {
  const total = Math.round(seconds);
  const hours = Math.floor(total / 3600);
  const minutes = Math.floor(total / 60) % 60;
  if (seconds > 0 && total === 0) return '<1s';
  return [hours && hours + 'h', (hours || minutes) && minutes + 'm', total % 60 + 's']
    .filter(Boolean).join(' ');
}
