import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  // Must be './' for Electron production file:// loading
  base: './',
  server: {
    port: 5173,
    strictPort: true,   // fail fast if port is taken
    open: false,        // electron:dev opens its own window
  },
  build: {
    outDir: 'dist',
    emptyOutDir: true,
    sourcemap: false,
    // Increase chunk limit to avoid spurious warnings
    chunkSizeWarningLimit: 3000,
    rollupOptions: {
      output: {
        // Stable chunk names for Electron caching
        manualChunks: {
          react:    ['react', 'react-dom'],
          recharts: ['recharts'],
          jspdf:    ['jspdf', 'jspdf-autotable'],
        },
      },
    },
  },
});
