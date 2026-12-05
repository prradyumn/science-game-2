// "Now I understand", played inside the chamber the child just solved: the camera leans in, the real props move,
// and labels appear on the very beam and objects the child handled, with the child's own numbers.
// Each script is a GSAP timeline that drives the real chamber state plus a small state object S for the overlay.
// Science words appear here for the first time, marked *like this* (shown highlighted, spoken plainly).
import { gsap } from '../vendor/gsap.min.js';

export const SCRIPTS = {
  1: ['Light leaves the window in a *straight line*.', 'It gets through only when every hole is on that line.', 'Move one board, and the light is *blocked*.'],
  2: ['Glass lets light pass: *transparent*.', 'Silk lets some light through: *translucent*.', 'Wood stops it and makes a shadow: *opaque*.'],
  3: ['The yak blocks the light, so a *shadow* forms behind it.', 'Bring the lamp closer, and the shadow grows.', 'A shadow is always dark, whatever the colour of the object.'],
  4: ['Light hits the mirror and bounces off. This is *reflection*.', 'The dotted line is the *normal*. Both angles are measured from it.', '*Angle of incidence* = *angle of reflection*.'],
  5: ['The first mirror turns the light down.', 'The second turns it again, under the curtain.', 'Two mirrors like this make a *periscope*.'],
  6: ['A smooth mirror sends one clear beam: *regular reflection*.', 'Up close, the whitewashed board is full of tiny bumps…', '…so the light scatters every way: *diffused reflection*.'],
  7: ['White sunlight goes into the glass crystal (a *prism*)…', '…and comes out as seven colours.', 'Each colour bends a different amount: *dispersion*. That is how rainbows form.'],
};
const NAMES = { red: 'Red', orange: 'Orange', yellow: 'Yellow', green: 'Green', blue: 'Blue', indigo: 'Indigo', violet: 'Violet' };

// ---------- overlay kit (local chamber units; k = screen px per unit, so text keeps a steady size) ----------
export function pill(o, t, x, y, col, a, k, size = 22, bg = 'rgba(16,20,32,.88)') {
  if (a <= 0.01) return; const s = size / k; o.save(); o.globalAlpha = Math.min(1, a); o.font = `900 ${s}px Nunito, sans-serif`;
  const w = o.measureText(t).width + s * 1.1, h = s * 1.7; o.fillStyle = bg; o.beginPath(); rr(o, x - w / 2, y - h / 2, w, h, h / 2); o.fill();
  o.strokeStyle = col; o.lineWidth = 2 / k; o.stroke(); o.fillStyle = col; o.textAlign = 'center'; o.textBaseline = 'middle'; o.fillText(t, x, y + s * 0.05); o.restore();
}
function rr(o, x, y, w, h, r) { o.moveTo(x + r, y); o.arcTo(x + w, y, x + w, y + h, r); o.arcTo(x + w, y + h, x, y + h, r); o.arcTo(x, y + h, x, y, r); o.arcTo(x, y, x + w, y, r); o.closePath(); }
function dash(o, x1, y1, x2, y2, p, col, k, w = 2.5) { if (p <= 0.001) return; o.save(); o.setLineDash([9 / k, 9 / k]); o.strokeStyle = col; o.lineWidth = w / k; o.beginPath(); o.moveTo(x1, y1); o.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p); o.stroke(); o.restore(); }
function ring(o, x, y, r, a, col = '255,214,120') { if (a <= 0.01) return; o.save(); o.strokeStyle = `rgba(${col},${a})`; o.lineWidth = 4; o.beginPath(); o.arc(x, y, r, 0, 7); o.stroke(); o.restore(); }
function glow(o, x, y, r, a) { if (a <= 0.01) return; o.save(); o.globalCompositeOperation = 'lighter'; const g = o.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,248,225,${a})`); g.addColorStop(1, 'rgba(255,248,225,0)'); o.fillStyle = g; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill(); o.restore(); }
// The child's earlier attempts, drawn as faint dashed beams.
export function ghosts(o, tries, a, k) { if (a <= 0.01 || !tries.length) return; tries.forEach((tr, i) => { for (const b of tr) dash(o, b.x1, b.y1, b.x2, b.y2, 1, `rgba(159,208,255,${0.55 * a * (0.6 + 0.4 * i / Math.max(1, tries.length - 1))})`, k, 2); }); }

// api: { view, L, refresh(), setPane(k), focus(x, y, zoom, dur), shadowK(), hits, scatter, tries, angles }
export function playExplain(id, api, onBeat, onEnd) {
  const L = api.L, S = { ghost: 0 }, tl = gsap.timeline(), beat = (i, at) => tl.add(() => onBeat(i), at);
  const F = (x, y, z, at, d = 1.2) => tl.add(() => api.focus(x, y, z, d), at), R = () => api.refresh();
  const B = BUILD[id]; if (B) B(tl, S, L, api, beat, F, R);
  tl.add(() => onEnd && onEnd(), '+=0.6');
  return { S, tl, stop() { tl.kill(); }, draw: (o, k) => DRAW[id] && DRAW[id](o, S, L, api, k) };
}
const pop = (tl, S, key, at, d = 0.45) => tl.fromTo(S, { [key]: 0 }, { [key]: 1, duration: d, ease: 'back.out(2)' }, at);
const ghostIn = (tl, S, api, at = 0) => { if (!api.tries.length) return 0; tl.to(S, { ghost: 1, duration: 0.6 }, at).to(S, { ghost: 0, duration: 0.6 }, at + 2.2); return 0; };

const BUILD = {
  1(tl, S, L, api, beat, F, R) {
    Object.assign(S, { line: 0, lab: 0, blk: 0 }); const b = L.boards[1], y0 = b.y;
    beat(0, 0); ghostIn(tl, S, api); F(800, 450, 1, 0);
    beat(1, 2.6); tl.to(S, { line: 1, duration: 1.2, ease: 'power1.inOut' }, 2.7); pop(tl, S, 'lab', 3.6);
    beat(2, 5.4); tl.to(S, { lab: 0, duration: 0.3 }, 5.4); F(b.x, 330, 1.45, 5.4);
    tl.to(b, { y: y0 - 90, duration: 0.8, ease: 'power3.inOut', onUpdate: R }, 6.0); pop(tl, S, 'blk', 6.6);
    tl.to(S, { blk: 0, duration: 0.3 }, 8.6).to(b, { y: y0, duration: 0.7, ease: 'power2.inOut', onUpdate: R }, 8.6); F(800, 450, 1, 8.8);
  },
  2(tl, S, L, api, beat, F) {
    Object.assign(S, { lab: 0, kind: '' }); F((L.slot.x + L.targets[0].x) / 2, L.slot.y + 40, 1.25, 0);
    ['glass', 'silk', 'wood'].forEach((p, i) => { const at = 0.3 + i * 2.8; beat(i, at); tl.add(() => { api.setPane(p); S.kind = p; }, at); tl.fromTo(S, { lab: 0 }, { lab: 1, duration: 0.45, ease: 'back.out(2)' }, at + 0.3); });
    F(800, 450, 1, 9.0);
  },
  3(tl, S, L, api, beat, F, R) {
    Object.assign(S, { yak: 0, closer: 0, dark: 0 }); const x0 = L.lamp.x;
    beat(0, 0); pop(tl, S, 'yak', 0.4);
    beat(1, 2.6); tl.to(S, { yak: 0, duration: 0.3 }, 2.6).to(L.lamp, { x: L.lamp.min + 20, duration: 1.4, ease: 'power2.inOut', onUpdate: R }, 2.8).to(L.lamp, { x: L.lamp.max - 80, duration: 2.2, ease: 'power2.inOut', onUpdate: R }, 4.3); pop(tl, S, 'closer', 4.6);
    beat(2, 7.0); tl.to(S, { closer: 0, duration: 0.3 }, 7.0); F(L.screen.x - 60, 560, 1.6, 7.0); pop(tl, S, 'dark', 7.8);
    tl.to(S, { dark: 0, duration: 0.3 }, 10.0).to(L.lamp, { x: x0, duration: 1, ease: 'power2.inOut', onUpdate: R }, 10.0); F(800, 450, 1, 10.0);
  },
  4(tl, S, L, api, beat, F) {
    Object.assign(S, { n: 0, a1: 0, a2: 0, eq: 0, ring: 0 }); const h = api.hits[0];
    beat(0, 0); ghostIn(tl, S, api); if (h) { F(h.x, h.y, 1.5, 0.4, 1.6); tl.fromTo(S, { ring: 1 }, { ring: 0, duration: 1.2 }, 1.6); }
    beat(1, 2.8); tl.to(S, { n: 1, duration: 0.7 }, 2.9).to(S, { a1: 1, duration: 1, ease: 'power2.out' }, 3.6).to(S, { a2: 1, duration: 1, ease: 'power2.out' }, 4.2);
    beat(2, 5.8); pop(tl, S, 'eq', 6.0); F(800, 450, 1, 8.6);
  },
  5(tl, S, L, api, beat, F) {
    Object.assign(S, { f1: 0, f2: 0, cur: 0, peri: 0 }); const [h1, h2] = api.hits;
    beat(0, 0); if (h1) { F((h1.x + 1380) / 2, (h1.y + 742) / 2, 1.15, 0); tl.fromTo(S, { f1: 1 }, { f1: 0, duration: 1.2 }, 0.6); }
    pop(tl, S, 'cur', 1.0);
    beat(1, 2.6); tl.to(S, { cur: 0, duration: 0.3 }, 2.6); if (h2) tl.fromTo(S, { f2: 1 }, { f2: 0, duration: 1.2 }, 2.8);
    beat(2, 5.0); pop(tl, S, 'peri', 5.2); F(800, 450, 1, 8.2);
  },
  6(tl, S, L, api, beat, F) {
    Object.assign(S, { sharp: 0, bump: 0, spread: 0 }); const h = api.hits[0], sc = api.scatter[0];
    beat(0, 0); if (h) F(h.x + 200, h.y - 80, 1.35, 0); pop(tl, S, 'sharp', 0.8);
    beat(1, 3.0); tl.to(S, { sharp: 0, duration: 0.3 }, 3.0); if (sc) F(sc.x, sc.y, 2.1, 3.0); tl.to(S, { bump: 1, duration: 0.8 }, 3.8);
    beat(2, 5.8); if (sc) F(sc.x - 300, sc.y, 1.05, 5.8, 1.4); pop(tl, S, 'spread', 6.8); tl.to(S, { bump: 0, duration: 0.5 }, 9.0); F(800, 450, 1, 9.0);
  },
  7(tl, S, L, api, beat, F) {
    Object.assign(S, { white: 0, names: 0, eq: 0 }); const p = L.prisms[0];
    beat(0, 0); F(p.x + 150, p.y + 60, 1.35, 0); pop(tl, S, 'white', 0.6);
    beat(1, 2.8); tl.to(S, { white: 0, duration: 0.3 }, 2.8); F(1150, 340, 1.4, 2.8); tl.to(S, { names: 1, duration: 1.4 }, 3.4);
    beat(2, 5.8); F(1000, 380, 1.05, 5.8); pop(tl, S, 'eq', 6.4); F(800, 450, 1, 9.0);
  },
};

const DRAW = {
  1(o, S, L, api, k) {
    ghosts(o, api.tries, S.ghost, k); const s = L.sources[0], t = L.targets[0];
    dash(o, s.x, s.y + 70, t.x, t.y + 70, S.line, 'rgba(255,230,180,.75)', k); if (S.line > 0.99) for (const b of L.boards) ring(o, b.x, s.y, 26, 0.7);
    pill(o, 'one straight line', 800, s.y + 115, '#ffe6b0', S.lab, k);
    const b = L.boards[1]; pill(o, 'blocked!', b.x, b.y - b.h / 2 - 40, '#ff9c8a', S.blk, k);
  },
  2(o, S, L, api, k) {
    const nm = { glass: 'transparent', silk: 'translucent', wood: 'opaque' }[S.kind]; if (nm) pill(o, nm, L.slot.x, L.slot.y - L.slot.h / 2 - 50, '#ffe6b0', S.lab, k, 24);
  },
  3(o, S, L, api, k) {
    const P = L.puppet; pill(o, 'the yak blocks the light', P.x, P.top - 60, '#ffe6b0', S.yak, k);
    pill(o, `closer lamp → bigger shadow · ${api.shadowK().toFixed(1)}×`, 760, 330, '#9fd0ff', S.closer, k);
    pill(o, 'always dark, never brown', L.screen.x - 40, L.screen.top - 20, '#ffe6b0', S.dark, k);
  },
  4(o, S, L, api, k) {
    ghosts(o, api.tries, S.ghost, k); const h = api.hits[0]; if (!h) return; const ang = api.angles;
    ring(o, h.x, h.y, 40 + (1 - S.ring) * 60, S.ring);
    dash(o, h.x, h.y, h.x + h.nx * 160, h.y + h.ny * 160, S.n, 'rgba(255,255,255,.85)', k);
    pill(o, 'normal', h.x + h.nx * 190, h.y + h.ny * 190, '#c9d6e6', S.n, k, 18);
    const na = Math.atan2(h.ny, h.nx), R = 70;
    const arcd = (a, b, RR, col, p) => { if (p <= 0) return a; let d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; o.strokeStyle = col; o.lineWidth = 4 / k; o.beginPath(); o.arc(h.x, h.y, RR, a, a + d * p, d < 0); o.stroke(); return a + d / 2; };
    const m1 = arcd(na, h.inA + Math.PI, R, '#7fd1ff', S.a1), m2 = arcd(na, h.outA, R + 14, '#ffc95a', S.a2);
    pill(o, `${ang.i}° in`, h.x + Math.cos(m1) * (R + 60), h.y + Math.sin(m1) * (R + 60), '#7fd1ff', S.a1, k);
    pill(o, `${ang.r}° out`, h.x + Math.cos(m2) * (R + 74), h.y + Math.sin(m2) * (R + 74), '#ffc95a', S.a2, k);
    pill(o, `you made it: ${ang.i}° in = ${ang.r}° out`, h.x, h.y - 190, '#ffe6b0', S.eq, k, 24);
  },
  5(o, S, L, api, k) {
    const [h1, h2] = api.hits; if (h1) glow(o, h1.x, h1.y, 120, S.f1); if (h2) glow(o, h2.x, h2.y, 120, S.f2);
    const c = L.blocks.find(b => b.look === 'curtain'); if (c) pill(o, 'light can’t pass the curtain', c.x, c.y - c.h / 2 + 60, '#ff9c8a', S.cur, k);
    if (h1 && h2) pill(o, 'two mirrors = a periscope', (h1.x + h2.x) / 2 + 220, (h1.y + h2.y) / 2, '#ffe6b0', S.peri, k, 24);
  },
  6(o, S, L, api, k) {
    const h = api.hits[0], sc = api.scatter[0];
    if (h) pill(o, 'mirror: one sharp beam', h.x + 230, h.y - 150, '#ffe6b0', S.sharp, k);
    if (sc && S.bump > 0) { const m = L.mirrors.find(m => m.rough), a = m.ang * Math.PI / 180, ux = Math.cos(a), uy = Math.sin(a); o.save(); o.globalAlpha = S.bump; o.strokeStyle = '#fff6e0'; o.lineWidth = 3 / k + 1; o.beginPath();
      for (let i = 0; i <= 30; i++) { const s = (i / 30 - 0.5) * m.len, bump = Math.sin(i * 2.1) * 5 + (i % 3 ? 3 : -4); const x = m.x + ux * s - uy * bump, y = m.y + uy * s + ux * bump; i ? o.lineTo(x, y) : o.moveTo(x, y); } o.stroke(); o.restore();
      pill(o, 'tiny bumps', m.x, m.y - 50, '#ffe6b0', S.bump, k, 18); }
    if (sc) pill(o, 'white board: light spreads every way', sc.x - 300, sc.y - 170, '#ffe6b0', S.spread, k);
  },
  7(o, S, L, api, k) {
    const p = L.prisms[0]; pill(o, 'white light in', p.x - 170, p.y - 90, '#fff3cf', S.white, k);
    L.targets.forEach((t, i) => pill(o, NAMES[t.need] || t.need, t.x - 90, t.y, t.col || '#fff', Math.max(0, Math.min(1, S.names * 7 - i)), k, 17));
    pill(o, 'one white beam = seven colours', 1050, 140, '#ffe6b0', S.eq, k, 24);
  },
};
