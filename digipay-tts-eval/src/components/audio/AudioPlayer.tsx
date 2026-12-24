import CircularProgress from '@mui/material/CircularProgress';
import IconButton from '@mui/material/IconButton';
import { Pause, Play } from 'lucide-react';
import { useEffect, useRef, useState } from 'react';
import { formatClock } from '../../utils/format';
import { Waveform } from './Waveform';

// Only one player sounds at a time, which keeps A/B listening clean.
let active: HTMLAudioElement | null = null;

interface Props {
  label: string;
  durationSec: number;
  peaks: number[];
  /** Fetched on first play, so lists of results stay cheap. */
  loadAudio: () => Promise<Blob>;
}

export function AudioPlayer({ label, durationSec, peaks, loadAudio }: Props) {
  const audio = useRef<HTMLAudioElement | null>(null);
  const url = useRef<string | null>(null);
  const [playing, setPlaying] = useState(false);
  const [loading, setLoading] = useState(false);
  const [position, setPosition] = useState(0);
  const [error, setError] = useState(false);
  const mounted = useRef(true);

  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
      audio.current?.pause();
      if (url.current) URL.revokeObjectURL(url.current);
      audio.current = url.current = null;
    };
  }, []);

  async function ensureAudio() {
    if (audio.current) return audio.current;
    const blob = await loadAudio();
    if (!mounted.current) return null;
    url.current = URL.createObjectURL(blob);
    const element = new Audio(url.current);
    element.onplay = () => setPlaying(true);
    element.onpause = () => setPlaying(false);
    element.ontimeupdate = () => setPosition(element.currentTime);
    element.onended = () => {
      element.currentTime = 0;
      setPosition(0);
    };
    audio.current = element;
    return element;
  }

  async function toggle() {
    if (playing) return audio.current?.pause();
    setLoading(true);
    setError(false);
    try {
      const element = await ensureAudio();
      if (!element) return;
      if (active !== element) active?.pause();
      active = element;
      element.currentTime = position;
      await element.play();
    } catch {
      setError(true);
    } finally {
      setLoading(false);
    }
  }

  function seek(value: number) {
    setPosition(value);
    if (audio.current) audio.current.currentTime = value;
  }

  return (
    <div>
      <div className="flex items-center gap-3">
        <IconButton
          onClick={toggle}
          disabled={loading}
          aria-label={`${playing ? 'Pause' : 'Play'} ${label}`}
          sx={{ width: 44, height: 44, bgcolor: 'primary.main', color: 'white', '&:hover': { bgcolor: 'primary.dark' } }}
        >
          {loading ? <CircularProgress size={18} color="inherit" /> : playing ? <Pause size={18} /> : <Play size={18} />}
        </IconButton>
        <div className="min-w-0 flex-1">
          <div className="relative rounded focus-within:outline-2 focus-within:outline-blue-700">
            <Waveform peaks={peaks} progress={position / durationSec} />
            <input
              type="range"
              min={0}
              max={durationSec}
              step={0.1}
              value={position}
              onChange={(e) => seek(Number(e.target.value))}
              aria-label={`Seek ${label}`}
              className="absolute inset-0 h-full w-full cursor-pointer opacity-0"
            />
          </div>
          <div className="flex justify-between font-['IBM_Plex_Mono'] text-xs text-gray-500">
            <span>{formatClock(position)}</span>
            <span>{formatClock(durationSec)}</span>
          </div>
        </div>
      </div>
      {error && <p role="alert" className="mt-1 text-xs text-red-700">Could not load audio. Press play to retry.</p>}
    </div>
  );
}
