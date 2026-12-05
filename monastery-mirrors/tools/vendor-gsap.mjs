// One-off: bundle GSAP core into vendor/gsap.min.js (ES module). The game imports it from there.
import { build } from 'vite';
await build({ configFile: false, publicDir: false, logLevel: 'warn', build: { outDir: 'vendor', emptyOutDir: false, minify: true,
  lib: { entry: 'tools/gsap-entry.js', formats: ['es'], fileName: () => 'gsap.min.js' }, rolldownOptions: { output: { minify: true } } } });
console.log('vendor/gsap.min.js written');
