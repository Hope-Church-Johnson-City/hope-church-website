import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

// The header and footer on their own, for the pages the CMS builds
// (src/chrome.jsx). One file at a fixed name, /assets/site-chrome.js, so the
// Worker can link it without knowing this build's hashes. Runs after the main
// build and adds to dist rather than clearing it.
export default defineConfig({
  plugins: [react()],
  define: { 'process.env.NODE_ENV': JSON.stringify('production') },
  build: {
    outDir: 'dist/assets',
    emptyOutDir: false,
    copyPublicDir: false,
    assetsInlineLimit: 0,
    lib: {
      entry: 'src/chrome.jsx',
      formats: ['iife'],
      name: 'HopeChrome',
      fileName: () => 'site-chrome.js',
    },
  },
});
