import tailwindcss from '@tailwindcss/vite';
import react from '@vitejs/plugin-react';
import { defineConfig } from 'vite';

export default defineConfig({
  server: {
    host: '127.0.0.1',
    proxy: { '/tts/': process.env.TTS_PROXY_TARGET || 'http://127.0.0.1:8000' },
  },
  plugins: [react(), tailwindcss()],
});
