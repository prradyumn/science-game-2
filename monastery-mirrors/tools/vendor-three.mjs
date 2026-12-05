// One-off: bundle the Three.js parts we use into vendor/three.min.js (ES module, minified).
// Needs `three` and `vite` installed only when you run it; the game itself has no dependencies.
import { build } from 'vite';
await build({ configFile: false, publicDir: false, logLevel: 'warn', build: { outDir: 'vendor', emptyOutDir: false, minify: true,
  lib: { entry: 'tools/three-entry.js', formats: ['es'], fileName: () => 'three.min.js' }, rolldownOptions: { output: { minify: true } } } });
console.log('vendor/three.min.js written');
