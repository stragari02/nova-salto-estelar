import { defineConfig } from 'vite';

export default defineConfig({
  base: './',
  server: {
    port: 5173,
    // Permite importar los JSON de ../shared
    fs: { allow: ['..'] },
  },
  build: {
    chunkSizeWarningLimit: 2000,
  },
});
