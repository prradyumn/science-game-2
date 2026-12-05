# Monastery Mirrors

Class 6–8 NCERT *Light* game. Before Losar, the old prayer hall of a Sikkim monastery is dark. Pema and Karma guide one sunbeam from a high window with hanging boards, glass and silk panes, brass melong mirrors and a crystal prism. Where the light falls, the murals glow back to colour.

## Run

Plain JavaScript, CSS, Three.js and GSAP. No runtime installs: both libraries are vendored in `vendor/` (`three.min.js`, `gsap.min.js`).

- **No install:** serve this folder with any static server (for example the VS Code *Live Server* extension, or `python3 -m http.server`) and open `index.html`.
- **Optional builds** (dev tools only): `npm install`, then `npm run build` (offline pack in `dist/`) or `npm run build:single` (one self-contained `index.html` in `dist-artifact/`).

## Chambers (NCERT)

1. Line them up: light travels in a straight line
2. Clear, cloudy or solid: transparent, translucent, opaque
3. Shadow play: how shadows form, size vs distance
4. The brass mirror: angle of incidence = angle of reflection
5. Under the curtain: two mirrors, the periscope
6. Smooth and rough: regular vs diffused reflection
7. Seven colours: dispersion by a prism

## How it flows

One continuous 3D hall, no screen changes: title (over the live hall) → 3D opening story → walk to a bay → story beat inside the bay (Karma and Pema, everyday words) → **predict** (a question, or tap where the light will go) → play (one speech bubble holds the goal and hints) → **explanation played in the same scene** on the child's own beam, science words appear here first → the bay's mural glows back to colour → walk on to the next bay.

## Files

| File | What it does |
| --- | --- |
| `src/optics.js` | Ray tracer: mirrors, rough boards, glass, silk, opaque, prism dispersion, targets. Beams carry bounce depth and distance travelled |
| `src/levels.js` | The chambers and their predictions; targets are placed from a solved state so every puzzle is solvable |
| `src/main.js` | The flow (title, hall walk, beat, predict, play, explain), input, the one voice bubble, overlay guides |
| `src/scene.js` | `HallView`: seven bays on one wall, perspective camera that always faces the wall (so the 2D overlay and touch stay exact), lightmapped walls with mural reveal, beams, landing spots, dust, real lamp light and shadow in shadow play, bloom |
| `src/beat.js` | Story beats, played in the scene |
| `src/explain.js` | Explanations: GSAP timelines that move the real props and camera, plus overlay labels |
| `src/story3d.js` | The opening story, staged in 3D |
| `src/assets.js` | Painted art (WebP) and the 8×2 character sprite sheets |
| `src/audio.js` | Synthesised singing-bowl chimes and ticks |

Runtime libraries are vendored and offline: `vendor/three.min.js` (Three.js r187 plus its bloom passes, built from `tools/three-entry.js` with `npm run vendor:three`, which needs `three@0.187.0` and `vite` installed only while you run it) and `vendor/gsap.min.js`. Add `?lowfx` to the URL to turn bloom off; phones with fewer than 4 cores skip it automatically.

Size: about 1.8 MB as one file (`npm run build:single`).
