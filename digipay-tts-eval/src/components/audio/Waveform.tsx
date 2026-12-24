interface Props {
  peaks: number[];
  /** 0..1 */
  progress: number;
}

export function Waveform({ peaks, progress }: Props) {
  return (
    <div className="flex h-10 items-center gap-0.5" aria-hidden>
      {peaks.map((peak, i) => (
        <span
          key={i}
          className={`min-w-0 flex-1 rounded-sm ${i / peaks.length < progress ? 'bg-blue-700' : 'bg-slate-300'}`}
          style={{ height: `${Math.round(peak * 100)}%` }}
        />
      ))}
    </div>
  );
}
