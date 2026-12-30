import type { AudioResult, GenerationJob, TtsModel } from '../types/domain';

export const models: TtsModel[] = [
  { id: 'gemini', name: 'Gemini', version: '3.8 Flash TTS', description: 'Google AI Studio',
    voices: ['Zephyr'], languages: ['Persian'], params: [] },
  { id: 'elevenlabs', name: 'ElevenLabs', version: 'Eleven v4', description: 'ElevenLabs',
    voices: ['george'], languages: ['Auto'], params: [] },
  { id: 'chatterbox', name: 'Chatterbox', version: 'Farsi', description: 'Local Persian speech',
    voices: ['female', 'male'], languages: ['Persian'], params: [] },
  { id: 'omnivoice', name: 'OmniVoice', version: '0.2.1', description: 'Local multilingual speech',
    voices: [], languages: ['Persian'], params: [
      { key: 'speed', label: 'Speed', type: 'slider', min: 0.5, max: 2, step: 0.05, default: 1 },
      { key: 'num_step', label: 'Steps', type: 'slider', min: 1, max: 100, step: 1, default: 32 },
    ] },
  { id: 'piper-lca', name: 'Piper LCA', version: 'Medium', description: 'Local Persian speech',
    voices: ['Mana'], languages: ['Persian'], params: [] },
];

export async function synthesize(job: GenerationJob, text: string) {
  const paths: Record<string, string> = { gemini: 'gemeni', elevenlabs: 'elevenlabs', chatterbox: 'chatter-box', omnivoice: 'omni-voice', 'piper-lca': 'piper-lca' };
  const path = paths[job.modelId];
  if (!path) throw new Error('Unsupported speech model.');
  const body = job.modelId === 'omnivoice'
    ? { text, language: job.language.trim() || 'Persian', speed: job.params.speed, num_step: job.params.num_step,
        ...(job.params.ref_audio
          ? { ref_audio: job.params.ref_audio, ref_text: job.params.ref_text || undefined }
          : { instruct: job.voice || undefined }) }
    : { text, voice: job.voice };
  const response = await fetch(`/tts/models/${path}/`, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
  if (!response.ok) {
    const body = await response.json().catch(() => null);
    throw new Error(typeof body?.detail === 'string' ? body.detail : `Speech request failed (${response.status}).`);
  }
  const blob = await response.blob();
  if (!blob.type.startsWith('audio/mpeg')) throw new Error('Expected MP3 audio from the speech server.');
  const sampleRate = Number(response.headers.get('X-Audio-Sample-Rate'));
  const context = new OfflineAudioContext(1, 1, sampleRate || 24000);
  const buffer = await context.decodeAudioData(await blob.arrayBuffer());
  const samples = buffer.getChannelData(0);
  const peaks = Array.from({ length: 72 }, (_, i) => {
    let peak = 0;
    for (let j = Math.floor(i * samples.length / 72); j < (i + 1) * samples.length / 72; j++) {
      peak = Math.max(peak, Math.abs(samples[j]));
    }
    return Math.round(peak * 1000) / 1000;
  });
  const durationSec = Number(response.headers.get('X-Audio-Duration-Seconds')) || buffer.duration;
  const latency = Number(response.headers.get('X-Processing-Time-Seconds'));
  const audio: AudioResult = {
    id: job.id, format: 'mp3', durationSec, sampleRate: buffer.sampleRate, peaks,
    metrics: [
      { key: 'latency', label: 'Processing', value: latency, unit: 's' },
      { key: 'rtf', label: 'RTF', value: Number((latency / durationSec).toFixed(3)) },
      { key: 'duration', label: 'Duration', value: Number(durationSec.toFixed(2)), unit: 's' },
    ],
  };
  return { audio, blob };
}
