/** Synthesises a short speech-like hum so playback and download work without TTS. */
const RATE = 8000;

export function hash(text: string): number {
  let h = 2166136261;
  for (let i = 0; i < text.length; i++) h = Math.imul(h ^ text.charCodeAt(i), 16777619);
  return h >>> 0;
}

function envelope(t: number, seed: number): number {
  const syllable = Math.abs(Math.sin(t * (9 + (seed % 5))));
  const phrase = 0.55 + 0.45 * Math.abs(Math.sin(t * 1.7 + (seed % 11)));
  return syllable * phrase;
}

export function mockPeaks(seed: number, durationSec: number, count = 64): number[] {
  return Array.from({ length: count }, (_, i) =>
    Number((0.15 + 0.85 * envelope((i / count) * durationSec, seed)).toFixed(3)),
  );
}

export function mockWav(seed: number, durationSec: number): Blob {
  const samples = Math.floor(durationSec * RATE);
  const view = new DataView(new ArrayBuffer(44 + samples * 2));
  const write = (offset: number, value: string) =>
    [...value].forEach((c, i) => view.setUint8(offset + i, c.charCodeAt(0)));

  write(0, 'RIFF');
  view.setUint32(4, 36 + samples * 2, true);
  write(8, 'WAVEfmt ');
  view.setUint32(16, 16, true);
  view.setUint16(20, 1, true); // PCM
  view.setUint16(22, 1, true); // mono
  view.setUint32(24, RATE, true);
  view.setUint32(28, RATE * 2, true);
  view.setUint16(32, 2, true);
  view.setUint16(34, 16, true);
  write(36, 'data');
  view.setUint32(40, samples * 2, true);

  const pitch = 110 + (seed % 120);
  for (let i = 0; i < samples; i++) {
    const t = i / RATE;
    const tone = Math.sin(2 * Math.PI * pitch * t) + 0.4 * Math.sin(4 * Math.PI * pitch * t);
    view.setInt16(44 + i * 2, tone * envelope(t, seed) * 5000, true);
  }
  return new Blob([view.buffer], { type: 'audio/wav' });
}
