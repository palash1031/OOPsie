import { fileURLToPath } from 'node:url';
import { defineConfig } from 'vite';

const page = (path: string) => fileURLToPath(new URL(path, import.meta.url));

export default defineConfig({
  server: { port: 5199, strictPort: true },
  preview: { port: 5299, strictPort: true },
  // The editor is loaded on demand; pre-bundle it at startup so the dev server
  // never has to discover (and reload for) these mid-session.
  optimizeDeps: {
    include: [
      '@codemirror/autocomplete',
      '@codemirror/commands',
      '@codemirror/lang-css',
      '@codemirror/lang-javascript',
      '@codemirror/language',
      '@codemirror/search',
      '@codemirror/state',
      '@codemirror/view',
      '@lezer/highlight',
    ],
  },
  build: {
    // The editor chunk (CodeMirror) is big but loads only when a file is opened.
    chunkSizeWarningLimit: 700,
    rollupOptions: {
      input: {
        main: page('./index.html'),
        // Every incident: /play/?incident=<id>.
        play: page('./play/index.html'),
        // #142's old address, now a redirect. Kept for one release.
        commsUplink: page('./play/comms-uplink/index.html'),
      },
    },
  },
});
