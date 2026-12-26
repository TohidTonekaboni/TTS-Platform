import Alert from '@mui/material/Alert';
import Button from '@mui/material/Button';
import Card from '@mui/material/Card';
import Skeleton from '@mui/material/Skeleton';
import { Download, RotateCcw } from 'lucide-react';
import { useState } from 'react';
import { api } from '../../api';
import { AudioPlayer } from '../../components/audio/AudioPlayer';
import { StatusChip } from '../../components/common/StatusChip';
import type { GenerationJob } from '../../types/domain';

interface Props {
  job: GenerationJob;
  onRetry: () => void;
  retrying: boolean;
}

export function ResultCard({ job, onRetry, retrying }: Props) {
  const [downloadError, setDownloadError] = useState(false);
  const { audio } = job;

  async function download(audioId: string) {
    setDownloadError(false);
    try {
      const url = URL.createObjectURL(await api.getAudio(audioId));
      const link = document.createElement('a');
      link.href = url;
      link.download = `${job.modelId}-${job.modelVersion}-${audioId}.${audio?.format ?? 'wav'}`;
      link.click();
      setTimeout(() => URL.revokeObjectURL(url), 1000);
    } catch {
      setDownloadError(true);
    }
  }

  const settings = [job.voice ? `Voice ${job.voice}` : 'Default voice', job.language,
    ...Object.entries(job.params).filter(([key, value]) => key !== 'ref_text' && value !== '').map(([k, v]) => `${k} ${v}`)].join(' · ');

  return (
    <Card component="article" aria-label={`${job.modelName} result`} className="flex flex-col gap-3 p-4"
      sx={{ borderColor: job.status === 'failed' ? '#FDA29B' : 'divider' }}>
      <div className="flex items-start justify-between gap-2">
        <div className="min-w-0">
          <h3 className="m-0 text-[15px] font-semibold">
            {job.modelName} <span className="text-xs font-normal text-gray-500">{job.modelVersion}</span>
          </h3>
          <div className="text-xs text-gray-500">{settings}</div>
        </div>
        <span role="status"><StatusChip status={job.status} /></span>
      </div>

      {(job.status === 'queued' || job.status === 'processing') && (
        <>
          <Skeleton variant="rounded" height={44} />
          <Skeleton />
        </>
      )}

      {job.status === 'failed' && (
        <>
          <Alert severity="error">{job.error ?? 'Generation failed.'}</Alert>
          <Button variant="outlined" color="inherit" startIcon={<RotateCcw size={16} />} loading={retrying} onClick={onRetry}>
            Retry generation
          </Button>
        </>
      )}

      {job.status === 'completed' && audio && (
        <>
          <AudioPlayer key={audio.id} label={job.modelName} durationSec={audio.durationSec} peaks={audio.peaks}
            loadAudio={() => api.getAudio(audio.id)} />
          <dl className="m-0 grid grid-cols-4 gap-2 border-t border-gray-100 pt-2">
            {[...audio.metrics.map((m) => [m.label, `${m.value}${m.unit ? ` ${m.unit}` : ''}`]),
              ['Rate', `${audio.sampleRate / 1000} kHz`]].map(([label, value]) => (
              <div key={label}>
                <dt className="text-[11px] text-gray-500">{label}</dt>
                <dd className="m-0 font-['IBM_Plex_Mono'] text-[13px]">{value}</dd>
              </div>
            ))}
          </dl>
          {downloadError && <Alert severity="error">Download failed. Try again.</Alert>}
          <Button variant="outlined" color="inherit" startIcon={<Download size={16} />} onClick={() => void download(audio.id)}>
            Download {(audio.format ?? 'wav').toUpperCase()}
          </Button>
        </>
      )}
    </Card>
  );
}
