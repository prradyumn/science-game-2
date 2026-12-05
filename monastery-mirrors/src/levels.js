// The seven chambers of the old prayer hall. Each teaches one NCERT idea about light.
// Coordinates are virtual (1600 x 900). Window = where the morning sun comes in.
// `solve` lets the game place targets exactly where a correct answer sends the light,
// so every puzzle is guaranteed to have a solution.
import { trace } from './optics.js';

export const WIN = { x: 214, y: 200 }; // inner edge of the hall's high window

export const LEVELS = [
  {
    id: 1, title: 'Line them up', ncert: 'Light travels in a straight line', grade: 'Class 6 · 7',
    goal: 'Slide the three hanging boards until the sunbeam reaches the crystal.',
    quest: 'Get the morning light to the crystal', intro: [['pema', 'Slide the boards. Watch where the light stops.', 'thinking']],
    predict: { who: 'pema', q: 'Before we slide anything: where must the three holes be for the light to reach the crystal?', options: ['In one straight row', 'Anywhere. Light finds its way', 'In a zig-zag'], answer: 0 },
    sources: [{ x: WIN.x, y: WIN.y + 90, dir: 0 }],
    boards: [{ x: 560, y: 330, w: 34, h: 300, gap: 48, hole: -86, min: 250, max: 420, drag: 'y' }, { x: 860, y: 330, w: 34, h: 300, gap: 48, hole: 0, min: 230, max: 420, drag: 'y', y0: 400 }, { x: 1160, y: 330, w: 34, h: 300, gap: 48, hole: 0, min: 230, max: 420, drag: 'y', y0: 360 }],
    targets: [{ id: 'c1', x: 1400, y: WIN.y + 90, r: 22, need: 'bright' }],
    found: s => `The light reached the crystal only when all three holes were in one straight line.`,
    learn: 'Light travels in a straight line. If the holes are not in a line, the board stops it.',
  },
  {
    id: 2, title: 'Clear, cloudy or solid', ncert: 'Transparent, translucent and opaque', grade: 'Class 6 · 7',
    goal: 'Try each pane in the frame. Make the crystal sparkle.',
    steps: [
      { goal: 'Make the crystal sparkle brightly.', need: 'bright', ok: 'glass' },
      { goal: 'Karma wants soft light to read by: dim, but not dark.', need: 'soft', ok: 'silk' },
      { goal: 'Now he wants to nap. Put the crystal in shadow.', need: 'dark', ok: 'wood' },
    ],
    quest: 'Find the right cover for Lama-la’s window', intro: [['karma', 'Tap one to put it in the frame.']],
    predict: { who: 'karma', q: 'Which cover will give soft light for reading?', options: ['Glass', 'Silk khata', 'Wooden board'], answer: 1 },
    sources: [{ x: WIN.x, y: WIN.y + 60, dir: 9 }],
    slot: { x: 820, y: 0, w: 22, h: 260 },
    panes: { glass: { mat: 'glass', name: 'Glass pane' }, silk: { mat: 'silk', name: 'Silk khata' }, wood: { mat: 'opaque', name: 'Wooden board' } },
    targets: [{ id: 'c2', x: 1360, y: 0, r: 24, need: 'bright' }],
    found: s => `Glass let the light through, silk let some through, wood stopped it and made a shadow.`,
    learn: 'Transparent things (glass) let light pass. Translucent things (silk, butter paper) let some pass. Opaque things (wood) stop it and make a shadow.',
  },
  {
    id: 3, kind: 'shadow', title: 'Shadow play', ncert: 'How shadows form', grade: 'Class 6 · 7',
    goal: 'Slide the butter lamp until the yak’s shadow reaches both orange lines on the cloth.',
    quest: 'Make the yak’s shadow fill the cloth', intro: [['pema', 'Slide the butter lamp and watch the shadow.', 'thinking']],
    predict: { who: 'pema', q: 'To make the shadow bigger, where should the lamp go?', options: ['Closer to the yak', 'Farther from the yak'], answer: 0 },
    lamp: { x: 330, y: 640, min: 250, max: 860 }, puppet: { x: 960, top: 560, bot: 660 }, screen: { x: 1360, top: 330, bot: 820 }, want: 2.2,
    targets: [],
    found: s => `With the lamp ${s.d} steps from the yak, the shadow grew to ${s.k}× the yak’s height. It stayed dark, not brown.`,
    learn: 'A shadow forms when an opaque object blocks light. It is on the side away from the light, and grows bigger as the light comes closer. A shadow is dark whatever the object’s colour.',
  },
  {
    id: 4, title: 'The brass mirror', ncert: 'Reflection: angle in = angle out', grade: 'Class 7 · 8',
    goal: 'Turn the brass mirror so the sunbeam reaches the crystal hanging up high.',
    quest: 'Light the crystal hanging up high', intro: [['karma', 'Turn the melong. Watch where the light goes.']],
    predict: { who: 'karma', spot: true, q: 'Where will the light go after it hits the melong? Tap the spot.' },
    sources: [{ x: WIN.x, y: WIN.y + 40, dir: 24 }],
    mirrors: [{ x: 760, onBeam: 0, len: 120, ang: 40, rot: true }],
    solve: { mirrors: [], auto: true }, targets: [{ id: 'c3', x: 1390, y: 250, r: 24, need: 'bright' }],
    protractor: true,
    found: s => `The light hit the mirror at ${s.i}° and left at ${s.r}°, measured from the dotted normal.`,
    learn: 'Light reflects off a smooth mirror. The angle of incidence equals the angle of reflection, both measured from the normal.',
  },
  {
    id: 5, title: 'Under the curtain', ncert: 'Two mirrors: the periscope', grade: 'Class 7 · 8',
    goal: 'The heavy curtain hides the crystal. Use both mirrors to send light under it.',
    quest: 'Send the light under the heavy curtain', intro: [['pema', 'Turn the top mirror first, then the bottom one.', 'thinking']],
    predict: { who: 'pema', q: 'The curtain blocks the light. How can we get it underneath?', options: ['Turn it twice with two mirrors', 'Shine it straight through', 'It will bend round by itself'], answer: 0 },
    sources: [{ x: WIN.x, y: WIN.y + 40, dir: 14 }],
    mirrors: [{ x: 560, onBeam: 0, len: 110, ang: -30, rot: true }, { x: 600, y: 742, len: 110, ang: 60, rot: true }],
    blocks: [{ x: 960, y: 300, w: 60, h: 620, mat: 'opaque', look: 'curtain' }],
    solve: { mirrors: [], auto: true }, targets: [{ id: 'c4', x: 1380, y: 742, r: 26, need: 'bright' }],
    protractor: true,
    found: s => `Two mirrors turned the light twice and carried it under the curtain, like a periscope.`,
    learn: 'Each mirror reflects light. Two mirrors facing each other at the right angles make a periscope, used to see over walls.',
  },
  {
    id: 6, title: 'Smooth and rough', ncert: 'Regular and diffused reflection', grade: 'Class 8',
    goal: 'Light the crystal with the mirror, and the dark mural corner under the window with the whitewashed board.', mural: true,
    quest: 'Light the crystal and the dark mural corner', intro: [['karma', 'Turn the mirror, then turn the white board.']],
    predict: { who: 'karma', q: 'Will the white board throw a sharp beam, like the mirror?', options: ['Yes, a sharp beam', 'No, the light will spread out'], answer: 1 },
    sources: [{ x: WIN.x, y: WIN.y + 30, dir: 22 }, { x: WIN.x, y: WIN.y + 96, dir: 10 }],
    mirrors: [{ x: 760, onBeam: 0, len: 110, ang: 60, rot: true }, { x: 1020, onBeam: 1, len: 120, ang: 0, rot: true, rough: true }],
    solve: { mirrors: [], auto: true }, targets: [{ id: 'c5', x: 1400, y: 230, r: 24, need: 'bright' }, { id: 'm5', x: 170, y: 430, r: 110, need: 'soft', mural: true }],
    found: s => `The mirror sent one sharp beam to the crystal. The rough board spread the light in all directions.`,
    learn: 'A smooth surface gives regular reflection (one clear beam). A rough surface scatters light in many directions: diffused reflection.',
  },
  {
    id: 7, title: 'Seven colours', ncert: 'Sunlight is made of colours', grade: 'Class 7 · 8',
    goal: 'Turn the mirror so the glass crystal lights all seven little crystals.',
    quest: 'Make Losar rainbows', intro: [['pema', 'Turn the mirror to send light into the glass crystal.', 'thinking']],
    predict: { who: 'pema', q: 'What will come out of the glass crystal?', options: ['White light', 'Many colours', 'No light at all'], answer: 1 },
    sources: [{ x: WIN.x, y: WIN.y + 40, dir: 18 }],
    mirrors: [{ x: 560, onBeam: 0, len: 110, ang: 34, rot: true }],
    prisms: [{ x: 900, y: 230, r: 62, ang: 0, spread: 3.2 }],
    solve: { mirrors: [-2], rainbowAt: 1410 }, targets: [],
    found: s => `One white beam went in; seven colours came out, from red to violet.`,
    learn: 'White sunlight is a mix of seven colours. A prism bends each colour by a different amount, so they spread out (dispersion), as in a rainbow.',
  },
];

// Place `at`/`auto` targets exactly where the light goes when the mirrors are set to their solution.
export function prepare(L) {
  const lv = JSON.parse(JSON.stringify(L)); lv.found = L.found; lv.learn = L.learn;
  lv.mirrors = lv.mirrors || [];
  for (const m of lv.mirrors) if (m.onBeam != null) { const src = lv.sources[m.onBeam]; m.y = Math.round(src.y + Math.tan(src.dir * Math.PI / 180) * (m.x - src.x)); } lv.blocks = lv.blocks || []; lv.boards = lv.boards || []; lv.prisms = lv.prisms || []; lv.targets = lv.targets || [];
  if (L.solve) {
    const start = lv.mirrors.map(m => m.ang);
    if (L.solve.mirrors.length) L.solve.mirrors.forEach((a, i) => lv.mirrors[i].ang = a);
    if (L.solve.auto) autoSolve(lv);
    const T = trace(lv);
    for (const g of lv.targets) if (g.at != null) { const b = T.beams.find(b => (b.x1 - g.at) * (b.x2 - g.at) <= 0 && Math.abs(b.x2 - b.x1) > 1); if (b) { g.x = g.at; g.y = b.y1 + (b.y2 - b.y1) * (g.at - b.x1) / (b.x2 - b.x1); } }
    if (L.solve.rainbowAt) {
      for (const b of T.beams) if (b.name !== 'white' && (b.x1 - L.solve.rainbowAt) * (b.x2 - L.solve.rainbowAt) <= 0) { const y = b.y1 + (b.y2 - b.y1) * (L.solve.rainbowAt - b.x1) / (b.x2 - b.x1); lv.targets.push({ id: 'r_' + b.name, x: L.solve.rainbowAt, y, r: 15, need: b.name, col: b.col }); }
    }
    lv.mirrors.forEach((m, i) => m.ang = start[i]);
    const T0 = trace(lv); lv.preSolved = lv.targets.length > 0 && lv.targets.every(g => (T0.lit.get(g) || []).some(h => h.I > 0.5));
  }
  if (L.id === 2) { lv.targets[0].y = beamY(lv, 1360); lv.slot.y = beamY(lv, lv.slot.x); }
  return lv;
}
function beamY(lv, x) { const s = lv.sources[0], a = s.dir * Math.PI / 180; return s.y + Math.tan(a) * (x - s.x); }
// Search mirror angles (5° grid) until every bright target is lit; used to check and seed puzzles.
function autoSolve(lv) {
  const ms = lv.mirrors.filter(m => m.rot), angs = []; for (let a = -88; a <= 90; a += 2) angs.push(a);
  const ok = () => { const T = trace(lv); return lv.targets.every(g => (T.lit.get(g) || []).some(h => g.need === 'soft' ? h.soft : h.I > 0.5)); };
  const rec = k => { if (k === ms.length) return ok(); for (const a of angs) { ms[k].ang = a; if (rec(k + 1)) return true; } return false; };
  lv.solvable = rec(0);
}
