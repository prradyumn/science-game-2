# Prompt to continue in VS Code

You're working on **Monastery Mirrors**, a browser game about light for NCERT Classes 6–8, set in a Sikkim monastery. It's plain JavaScript ES modules + CSS, with Three.js and GSAP vendored in `vendor/`. It needs no install: serve the folder (Live Server or `python3 -m http.server`) and open `index.html`. `npm run build:single` builds a one-file HTML (Vite is optional).

Flow, all in one continuous 3D hall (`HallView` in `src/scene.js`, seven bays side by side): title → 3D opening story (`src/story3d.js`) → walk to a bay → **story beat** in the bay (`src/beat.js`) → **predict** (`predict` in `src/levels.js`) → play (`src/main.js`) → **explanation in the same scene** (`src/explain.js`) → the bay's mural glows back → walk to the next bay. The camera always looks straight at the wall, so the 2D overlay (`guides()`) and touch input (`view.toLocal`) stay exact while it moves.

Rules to keep:
- Context first, words later. Story beats, predictions and in-chamber lines use everyday words only. Science terms (transparent, reflection, periscope…) appear only in the explanation, marked `*like this*` in `SCRIPTS`.
- One voice: during a chamber the only text is the speech bubble (`voice` in `main.js`) holding the goal, hints and questions. Don't add other text boxes.
- Light always comes from something real (the window, the butter lamp), never a floating sun.
- Everything movable has a grab handle (`handle()` in `main.js`: ↕ boards, ↔ lamp, ⟲ mirrors), pulses until touched, and wiggles on chamber start (`wiggle()`). The first visit to each chamber shows the tutorial hand (`progress.tut[id]`). Pane buttons pulse with "Tap one". Keep this for any new interactive object.
- Characters are 8×2 sprite sheets (`img/props/karma_talk.webp`, `pema_talk.webp`; metadata in `SHEETS` in `src/assets.js`). Karma stands left facing right, Pema right facing left, and their feet stay on the floor.
- Keep it light: WebP art, no external dependencies (plain HTML, CSS, Three.js; GSAP vendored), everything offline, clean UI, an indie-game feel.

Unused leftovers you can delete: `src/art.js`, `src/story.js`, `src/understand.js`, `src/tween.js`, `src/img/karma_face.webp`, `src/img/props/karma.webp`, `src/img/props/pema_sheet.webp`.

Next task: <describe it here>
