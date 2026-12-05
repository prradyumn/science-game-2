import { defineConfig } from 'vite';
import { viteSingleFile } from 'vite-plugin-singlefile';
// Default build: multi-file pack for the Android WebView (offline).
// `vite build --mode artifact`: one self-contained HTML (JS, CSS, fonts, images inlined) for sandboxed hosts.
export default defineConfig(({ mode }) => mode === 'artifact'
  ? { base: './', plugins: [viteSingleFile()], build: { target: 'es2019', outDir: 'dist-artifact', assetsInlineLimit: 100000000, chunkSizeWarningLimit: 5000 } }
  : { base: './', build: { target: 'es2019', assetsInlineLimit: 0, chunkSizeWarningLimit: 900 } });
