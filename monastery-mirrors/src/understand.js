// "Now I understand": after each chamber, one idea on a clean dark stage, animated with GSAP.
// Each script is a GSAP timeline that drives a small state object; the canvas redraws that state every frame.
// The camera (pan + zoom) moves to whatever matters at each beat. Real painted props are used where they help.
import { gsap } from '../vendor/gsap.min.js';

const W = 1200, H = 620;
const RAIN = ['#ff4a3d', '#ff9a2e', '#ffe14a', '#5fdc6a', '#45b8ff', '#5a6bff', '#b45cff'];
const NAMES = ['Red', 'Orange', 'Yellow', 'Green', 'Blue', 'Indigo', 'Violet'];
const rgb = h => { const n = parseInt(h.slice(1), 16); return `${n >> 16},${(n >> 8) & 255},${n & 255}`; };

export const SCRIPTS = {
  1: ['Light leaves the window in a straight line.', 'It gets through only when every hole is on that line.', 'Move one board, and the light is blocked.'],
  2: ['Glass lets light pass: transparent.', 'Silk lets some light through: translucent.', 'Wood stops it and makes a shadow: opaque.'],
  3: ['The yak blocks the light, so a shadow forms behind it.', 'Bring the lamp closer, and the shadow grows.', 'A shadow is always dark, whatever the colour of the object.'],
  4: ['Light hits the mirror…', '…and leaves at the same angle from the normal.', 'Angle of incidence = angle of reflection.'],
  5: ['The first mirror turns the light down.', 'The second turns it again, under the wall.', 'Two mirrors like this make a periscope.'],
  6: ['A smooth mirror keeps parallel rays together: regular reflection.', 'Up close, a rough surface is full of bumps…', '…so the rays scatter every way: diffused reflection.'],
  7: ['White sunlight goes into the prism…', '…and comes out as seven colours.', 'Each colour bends a different amount: dispersion. That is how rainbows form.'],
};

let NOW = 0; // seconds, shared by the drawing kit (beam pulses, dust, breathing camera)
const MOTES = Array.from({ length: 70 }, (_, i) => ({ x: Math.random() * W, y: Math.random() * H, r: 0.6 + Math.random() * 1.8, v: 4 + Math.random() * 10, p: Math.random() * 6.3, d: 0.4 + Math.random() * 0.6 }));

// The stage: a soft pool of light on a dark floor, drifting dust, and a faint horizon. Drawn behind the camera
// with a little parallax so zooms feel like a real camera moving through space.
function stage(c, cam) {
  const g = c.createRadialGradient(W / 2, H * 0.62, 40, W / 2, H * 0.62, W * 0.75); g.addColorStop(0, '#24202e'); g.addColorStop(0.55, '#14121b'); g.addColorStop(1, '#0a090e');
  c.fillStyle = g; c.fillRect(-W, -H, W * 3, H * 3);
  const px = (cam.x - W / 2) * 0.25, py = (cam.y - H / 2) * 0.25, hz = 560 - py * 0.3;
  const fl = c.createLinearGradient(0, hz, 0, H + 200); fl.addColorStop(0, 'rgba(255,214,150,.05)'); fl.addColorStop(1, 'rgba(255,214,150,0)'); c.fillStyle = fl; c.fillRect(-W, hz, W * 3, H);
  c.strokeStyle = 'rgba(255,220,170,.08)'; c.lineWidth = 1.5; c.beginPath(); c.moveTo(-W, hz); c.lineTo(W * 2, hz); c.stroke();
  c.save(); c.globalCompositeOperation = 'lighter';
  for (const m of MOTES) { const x = (m.x + NOW * m.v - px * m.d) % (W + 40) - 20, y = m.y + Math.sin(NOW * 0.6 + m.p) * 14 - py * m.d; c.fillStyle = `rgba(255,228,180,${0.12 + 0.12 * Math.sin(NOW * 1.3 + m.p)})`; c.beginPath(); c.arc(x, y, m.r, 0, 7); c.fill(); }
  c.restore();
}

export function playUnderstand(cv, id, data, imgs, onBeat) {
  const ctx = cv.getContext('2d'); let raf = 0, alive = true, k = 1; const t0 = performance.now();
  const S = { cam: { x: W / 2, y: H / 2, z: 1 } }; // camera: point to centre on, zoom
  const tl = gsap.timeline({ repeat: -1, repeatDelay: 1.6 });
  const beat = (i, at) => tl.add(() => onBeat && onBeat(i), at);
  (BUILD[id] || (() => {}))(tl, S, data, beat);
  const size = () => { const r = cv.getBoundingClientRect(), d = Math.min(2, devicePixelRatio || 1); cv.width = Math.max(1, r.width * d); cv.height = Math.max(1, r.height * d); k = Math.min(cv.width / W, cv.height / H); };
  size();
  const frame = () => { if (!alive) return; raf = requestAnimationFrame(frame);
    NOW = (performance.now() - t0) / 1000;
    ctx.setTransform(1, 0, 0, 1, 0, 0); ctx.clearRect(0, 0, cv.width, cv.height);
    const c = S.cam, bx = c.x + Math.sin(NOW * 0.37) * 6, by = c.y + Math.sin(NOW * 0.29 + 1) * 4, z = c.z * (1 + Math.sin(NOW * 0.23) * 0.008);
    ctx.setTransform(k, 0, 0, k, cv.width / 2 - W / 2 * k, cv.height / 2 - H / 2 * k); stage(ctx, c);
    ctx.setTransform(k * z, 0, 0, k * z, cv.width / 2 - bx * k * z, cv.height / 2 - by * k * z);
    (DRAW[id] || (() => {}))(ctx, S, data, imgs); };
  raf = requestAnimationFrame(frame);
  return { stop() { alive = false; cancelAnimationFrame(raf); tl.kill(); }, resize: size, duration: tl.duration() };
}

// ---------- drawing kit ----------
function beam(c, x1, y1, x2, y2, p = 1, col = '255,232,185', I = 1, soft = false) {
  if (p <= 0.001) return [x1, y1]; const x = x1 + (x2 - x1) * p, y = y1 + (y2 - y1) * p;
  c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
  for (const [w, a] of soft ? [[48, 0.06], [24, 0.1]] : [[40, 0.06], [16, 0.13], [6, 0.45], [2.2, 0.95]]) { c.strokeStyle = `rgba(${col},${a * I})`; c.lineWidth = w; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x, y); c.stroke(); }
  // Little packets of light running along the ray show which way light travels.
  const len = Math.hypot(x - x1, y - y1), ux = (x - x1) / (len || 1), uy = (y - y1) / (len || 1), gap = 90;
  for (let d = (NOW * 220) % gap; d < len - 6; d += gap) { const qx = x1 + ux * d, qy = y1 + uy * d, gg = c.createRadialGradient(qx, qy, 0, qx, qy, soft ? 14 : 10); gg.addColorStop(0, `rgba(255,255,255,${(soft ? 0.35 : 0.9) * I})`); gg.addColorStop(1, `rgba(${col},0)`); c.fillStyle = gg; c.beginPath(); c.arc(qx, qy, soft ? 14 : 10, 0, 7); c.fill(); }
  // While the ray is still travelling, its tip is a bright arrowhead.
  if (p < 0.999 && len > 20) { c.save(); c.translate(x, y); c.rotate(Math.atan2(uy, ux)); c.fillStyle = `rgba(255,250,235,${I})`; c.beginPath(); c.moveTo(8, 0); c.lineTo(-10, -8); c.lineTo(-6, 0); c.lineTo(-10, 8); c.closePath(); c.fill(); c.restore(); glow(c, x, y, 34, col, 0.8 * I); }
  c.restore(); return [x, y];
}
function glow(c, x, y, r, col = '255,236,190', a = 1) { if (a <= 0) return; c.save(); c.globalCompositeOperation = 'lighter'; const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(${col},${a})`); g.addColorStop(1, `rgba(${col},0)`); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); c.restore(); }
function label(c, text, x, y, a = 1, col = '#f6efe1', size = 26, align = 'center', sc = 1) {
  if (a <= 0.01) return; c.save(); c.globalAlpha = Math.min(1, a); c.translate(x, y); c.scale(sc, sc); c.font = `900 ${size}px Nunito, sans-serif`; c.textAlign = align; c.textBaseline = 'middle';
  c.lineWidth = 6; c.strokeStyle = 'rgba(15,11,9,.85)'; c.strokeText(text, 0, 0); c.fillStyle = col; c.fillText(text, 0, 0); c.restore();
}
function chip(c, text, x, y, a, col, sc = 1) { if (a <= 0.01) return; c.save(); c.globalAlpha = Math.min(1, a); c.translate(x, y); c.scale(sc, sc); c.font = '900 26px Nunito, sans-serif'; const w = c.measureText(text).width + 28; c.fillStyle = 'rgba(16,20,32,.9)'; c.beginPath(); c.roundRect(-w / 2, -20, w, 40, 20); c.fill(); c.strokeStyle = col; c.lineWidth = 2; c.stroke(); c.fillStyle = col; c.textAlign = 'center'; c.textBaseline = 'middle'; c.fillText(text, 0, 1); c.restore(); }
// The light always comes from somewhere real: the hall's little window, with the sky and a snowy peak behind it.
function sun(c, x, y, a = 1) {
  if (a <= 0.01) return; c.save(); c.globalAlpha = Math.min(1, a); glow(c, x, y, 110, '255,236,190', 0.55 * a);
  const w = 66, h = 82, l = x - w / 2, t = y - h / 2;
  c.fillStyle = '#5a1f16'; c.beginPath(); c.roundRect(l - 9, t - 9, w + 18, h + 18, [24, 24, 4, 4]); c.fill(); c.strokeStyle = '#d2a24c'; c.lineWidth = 3; c.stroke();
  c.save(); c.beginPath(); c.roundRect(l, t, w, h, [18, 18, 2, 2]); c.clip();
  const g = c.createLinearGradient(0, t, 0, t + h); g.addColorStop(0, '#8fc6f0'); g.addColorStop(1, '#e9f4ff'); c.fillStyle = g; c.fillRect(l, t, w, h);
  c.fillStyle = '#f7fbff'; c.beginPath(); c.moveTo(l - 4, t + h); c.lineTo(l + w * 0.38, t + h * 0.45); c.lineTo(l + w * 0.6, t + h * 0.66); c.lineTo(l + w * 0.78, t + h * 0.52); c.lineTo(l + w + 4, t + h); c.fill();
  c.fillStyle = 'rgba(120,150,190,.55)'; c.beginPath(); c.moveTo(l + w * 0.38, t + h * 0.45); c.lineTo(l + w * 0.5, t + h); c.lineTo(l + w * 0.25, t + h); c.fill();
  c.restore(); c.strokeStyle = '#5a1f16'; c.lineWidth = 5; c.beginPath(); c.moveTo(x, t); c.lineTo(x, t + h); c.moveTo(l, y + 4); c.lineTo(l + w, y + 4); c.stroke();
  glow(c, x, y, 46, '255,248,225', 0.8 * a); c.restore();
}
function crystal(c, x, y, on, col = '#d8f1ff') { glow(c, x, y, 70, rgb(col), on * 0.85); c.save(); c.translate(x, y); c.beginPath(); c.moveTo(0, -26); c.lineTo(17, -4); c.lineTo(0, 26); c.lineTo(-17, -4); c.closePath(); const g = c.createLinearGradient(-17, -26, 17, 26); g.addColorStop(0, on > 0.5 ? '#fff' : 'rgba(210,230,245,.7)'); g.addColorStop(1, on > 0.5 ? col : 'rgba(90,120,150,.7)'); c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(255,255,255,.8)'; c.lineWidth = 2; c.stroke(); c.restore(); }
function img(c, im, x, by, h, a = 1, flip = false) { if (!im) return; const w = h * im.width / im.height; c.save(); c.globalAlpha = a; c.translate(x, by); if (flip) c.scale(-1, 1); c.drawImage(im, -w / 2, -h, w, h); c.restore(); }
function hangBoard(c, im, x, cy, holeDy, h = 230) { c.strokeStyle = 'rgba(230,200,140,.6)'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, -400); c.lineTo(x, cy - h / 2); c.stroke(); if (im) c.drawImage(im, x - 40, cy - h / 2 - 12, 80, h + 12); else { c.fillStyle = '#8f2622'; c.fillRect(x - 16, cy - h / 2, 32, h); }
  c.fillStyle = '#120d0a'; c.beginPath(); c.ellipse(x, cy + holeDy, 10, 17, 0, 0, 7); c.fill(); c.strokeStyle = '#f2be5a'; c.lineWidth = 2.5; c.stroke(); }
function mirror(c, x, y, ang, len = 160, a = 1) { c.save(); c.globalAlpha = a; c.translate(x, y); c.rotate(ang); const g = c.createLinearGradient(0, -8, 0, 8); g.addColorStop(0, '#fff5cf'); g.addColorStop(0.45, '#e2b34f'); g.addColorStop(1, '#7a4f15'); c.fillStyle = g; c.beginPath(); c.roundRect(-len / 2, -7, len, 14, 7); c.fill(); c.strokeStyle = '#4a2c0a'; c.lineWidth = 2; c.stroke(); c.restore(); }
function dashed(c, x1, y1, x2, y2, p = 1, col = 'rgba(255,255,255,.75)') { if (p <= 0) return; c.save(); c.setLineDash([9, 9]); c.strokeStyle = col; c.lineWidth = 2.5; c.beginPath(); c.moveTo(x1, y1); c.lineTo(x1 + (x2 - x1) * p, y1 + (y2 - y1) * p); c.stroke(); c.restore(); }
function arc(c, x, y, r, a0, sweep, col) { if (Math.abs(sweep) < 0.001) return; c.save(); c.strokeStyle = col; c.lineWidth = 5; c.lineCap = 'round'; c.beginPath(); c.arc(x, y, r, a0, a0 + sweep, sweep < 0); c.stroke(); c.restore(); }
function flash(c, x, y, a) { glow(c, x, y, 70, '255,250,235', a); }
const pop = (tl, obj, at, d = 0.45) => tl.fromTo(obj, { a: 0, s: 0.6 }, { a: 1, s: 1, duration: d, ease: 'back.out(2.4)' }, at);

// ---------- timelines ----------
const BUILD = {
  1(tl, S, d, beat) {
    Object.assign(S, { beam: 0, lift: 0, c: 0, guide: 0, x: { a: 0, s: 1 }, line: { a: 0, s: 1 } });
    beat(0, 0); tl.to(S, { beam: 1, duration: 1.6, ease: 'power2.inOut' }, 0.3).to(S, { c: 1, duration: 0.4 }, 1.8)
      .add(() => beat(1), 2.2).to(S, { guide: 1, duration: 1, ease: 'power1.inOut' }, 2.4); pop(tl, S.line, 3.0);
    tl.add(() => beat(2), 4.4).to(S.cam, { x: 600, y: 300, z: 1.45, duration: 1, ease: 'power2.inOut' }, 4.4).to(S, { lift: 1, duration: 0.8, ease: 'power3.inOut' }, 4.8)
      .to(S, { c: 0, duration: 0.3 }, 5.2); pop(tl, S.x, 5.5);
    tl.to(S, { lift: 0, duration: 0.7, ease: 'power2.inOut' }, 7.2).to(S.x, { a: 0, duration: 0.3 }, 7.2).to(S.cam, { x: W / 2, y: H / 2, z: 1, duration: 1, ease: 'power2.inOut' }, 7.4).to(S, { c: 1, duration: 0.4 }, 7.9);
  },
  2(tl, S, d, beat) {
    S.lanes = [0, 1, 2].map(() => ({ drop: 0, b1: 0, b2: 0, c: 0, lab: { a: 0, s: 1 } }));
    S.lanes.forEach((L, i) => { const t0 = i * 2.4; beat(i, t0); tl.to(L, { b1: 1, duration: 0.8, ease: 'power2.out' }, t0).to(L, { drop: 1, duration: 0.6, ease: 'bounce.out' }, t0 + 0.2).to(L, { b2: 1, duration: 0.8, ease: 'power2.out' }, t0 + 0.9).to(L, { c: 1, duration: 0.4 }, t0 + 1.5); pop(tl, L.lab, t0 + 1.2); });
  },
  3(tl, S, d, beat) {
    Object.assign(S, { lx: 140, ray: 0, sh: 0, tag: { a: 0, s: 1 }, end: { a: 0, s: 1 } });
    beat(0, 0); tl.to(S, { ray: 1, duration: 1.2, ease: 'power2.out' }, 0.2).to(S, { sh: 1, duration: 0.8 }, 1.0);
    beat(1, 2.8); tl.to(S, { lx: 470, duration: 2.6, ease: 'power2.inOut' }, 3.0); pop(tl, S.tag, 3.0);
    beat(2, 6.2); tl.to(S.cam, { x: 980, y: 330, z: 1.5, duration: 1.1, ease: 'power2.inOut' }, 6.2); pop(tl, S.end, 7.0);
    tl.to(S.cam, { x: W / 2, y: H / 2, z: 1, duration: 1, ease: 'power2.inOut' }, 9.0).to(S, { lx: 140, duration: 1, ease: 'power2.inOut' }, 9.0);
  },
  4(tl, S, d, beat) {
    Object.assign(S, { inp: 0, f: 0, n: 0, out: 0, a1: 0, a2: 0, v1: 0, v2: 0, eq: { a: 0, s: 1 } });
    const deg = d.i || 40;
    beat(0, 0); tl.to(S, { inp: 1, duration: 1.3, ease: 'power2.in' }, 0.2).fromTo(S, { f: 1 }, { f: 0, duration: 0.6 }, 1.5).to(S, { n: 1, duration: 0.6 }, 1.6);
    beat(1, 2.2); tl.to(S, { out: 1, duration: 1.2, ease: 'power2.out' }, 2.2).to(S.cam, { x: 600, y: 330, z: 1.35, duration: 1.2, ease: 'power2.inOut' }, 3.4)
      .to(S, { a1: 1, v1: deg, duration: 1.1, ease: 'power2.out' }, 3.6).to(S, { a2: 1, v2: d.r || deg, duration: 1.1, ease: 'power2.out' }, 3.9);
    beat(2, 5.2); pop(tl, S.eq, 5.3); tl.to(S.cam, { x: W / 2, y: H / 2, z: 1, duration: 1, ease: 'power2.inOut' }, 7.6);
  },
  5(tl, S, d, beat) {
    Object.assign(S, { tube: 0, l1: 0, l2: 0, l3: 0, f1: 0, f2: 0, c: 0, t45: { a: 0, s: 1 } });
    beat(0, 0); tl.to(S, { tube: 1, duration: 0.8 }, 0).to(S, { l1: 1, duration: 1, ease: 'power1.in' }, 0.4).fromTo(S, { f1: 1 }, { f1: 0, duration: 0.5 }, 1.4).to(S, { l2: 1, duration: 1, ease: 'none' }, 1.4);
    beat(1, 2.4); tl.fromTo(S, { f2: 1 }, { f2: 0, duration: 0.5 }, 2.4).to(S, { l3: 1, duration: 1.1, ease: 'power1.out' }, 2.4).to(S, { c: 1, duration: 0.4 }, 3.4);
    beat(2, 4.4); pop(tl, S.t45, 4.6);
  },
  6(tl, S, d, beat) {
    Object.assign(S, { s1: 0, s2: 0, lab1: { a: 0, s: 1 }, zoom: 0, r1: 0, r2: 0, lab2: { a: 0, s: 1 } });
    beat(0, 0); tl.to(S, { s1: 1, duration: 1, ease: 'power2.in' }, 0.2).to(S, { s2: 1, duration: 1, ease: 'power2.out' }, 1.2); pop(tl, S.lab1, 2.0);
    beat(1, 3.2); tl.to(S.cam, { x: 880, y: 470, z: 1.9, duration: 1.2, ease: 'power2.inOut' }, 3.2).to(S, { zoom: 1, duration: 0.8 }, 3.6);
    beat(2, 5.0); tl.to(S, { r1: 1, duration: 0.9, ease: 'power2.in' }, 5.0).to(S, { r2: 1, duration: 1.1, ease: 'power2.out' }, 5.9).to(S.cam, { x: 880, y: 360, z: 1.1, duration: 1, ease: 'power2.inOut' }, 6.4); pop(tl, S.lab2, 7.0);
    tl.to(S.cam, { x: W / 2, y: H / 2, z: 1, duration: 1, ease: 'power2.inOut' }, 9.0).to(S, { zoom: 0, duration: 0.6 }, 9.0);
  },
  7(tl, S, d, beat) {
    Object.assign(S, { inp: 0, f: 0, fan: 0, spread: 0, names: NAMES.map(() => ({ a: 0, s: 1 })), arcA: 0 });
    beat(0, 0); tl.to(S, { inp: 1, duration: 1.4, ease: 'power2.in' }, 0.2).fromTo(S, { f: 1 }, { f: 0, duration: 0.7 }, 1.6);
    beat(1, 2.2); tl.to(S, { fan: 1, duration: 1.2, ease: 'power2.out' }, 1.8).to(S, { spread: 1, duration: 1.4, ease: 'power3.out' }, 2.2);
    S.names.forEach((n, i) => pop(tl, n, 3.2 + i * 0.12, 0.35));
    beat(2, 4.8); tl.to(S.cam, { x: 900, y: 360, z: 1.25, duration: 1.2, ease: 'power2.inOut' }, 4.8).to(S, { arcA: 1, duration: 1.2 }, 5.4).to(S.cam, { x: W / 2, y: H / 2, z: 1, duration: 1, ease: 'power2.inOut' }, 8.0);
  },
};

// ---------- drawing ----------
const DRAW = {
  1(c, S, d, I) {
    const y = 300, xs = [430, 620, 810];
    sun(c, 150, y);
    xs.forEach((x, i) => { const dy = i === 1 ? -S.lift * 80 : 0; hangBoard(c, I.board, x, y + dy, -dy); });
    const blocked = S.lift > 0.15, end = blocked ? xs[1] - 18 : 1040;
    beam(c, 165, y, 165 + (end - 165) * S.beam, y);
    crystal(c, 1060, y, S.c);
    dashed(c, 150, y + 150, 1060, y + 150, S.guide, 'rgba(255,230,180,.55)'); label(c, 'one straight line', 605, y + 182, S.line.a, '#ffe6b0', 24, 'center', S.line.s);
    if (S.x.a > 0) { chip(c, 'Blocked', xs[1] + 20, y - 150, S.x.a, '#ff9c8a', S.x.s); }
  },
  2(c, S, d, I) {
    const lanes = [[150, 'Transparent', 'glass'], [310, 'Translucent', 'silk'], [470, 'Opaque', 'wood']];
    lanes.forEach(([y, name, kind], i) => {
      const L = S.lanes[i]; sun(c, 120, y, Math.min(1, L.b1 * 3));
      beam(c, 135, y, 560, y, L.b1);
      img(c, I['pane_' + kind], 572, y + 64 - (1 - L.drop) * 260, 128, L.drop * (kind === 'glass' ? 0.85 : 1));
      if (kind === 'glass') beam(c, 590, y, 980, y, L.b2);
      if (kind === 'silk') beam(c, 590, y, 980, y, L.b2, '255,232,185', 0.45, true);
      if (kind === 'wood' && L.b2 > 0) { c.fillStyle = `rgba(0,0,0,${0.5 * L.b2})`; c.fillRect(600, y - 56, 420 * L.b2, 112); label(c, 'shadow', 800, y, L.b2, 'rgba(246,239,225,.55)', 20); }
      crystal(c, 1010, y, kind === 'glass' ? L.c : kind === 'silk' ? 0.35 * L.c : 0);
      chip(c, name, 300, y - 2, L.lab.a, '#ffe6b0', L.lab.s);
    });
  },
  3(c, S, d, I) {
    const ly = 400, px = 640, top = 330, bot = 430, sx = 1000, fy = ly - 60, lx = S.lx;
    const at = y => fy + (y - fy) * (sx - lx) / (px - lx), st = at(top), sb = at(bot);
    glow(c, lx, fy, 220, '255,190,110', 0.5);
    if (S.sh > 0) { c.fillStyle = `rgba(0,0,0,${0.45 * S.sh})`; c.beginPath(); c.moveTo(px, top); c.lineTo(sx, st); c.lineTo(sx, sb); c.lineTo(px, bot); c.closePath(); c.fill(); }
    dashed(c, lx, fy, sx, st, S.ray, 'rgba(255,220,150,.7)'); dashed(c, lx, fy, sx, sb, S.ray, 'rgba(255,220,150,.7)');
    img(c, I.lamp, lx, ly + 14, 96); glow(c, lx, fy, 40, '255,220,140', 0.9); c.fillStyle = '#ffc04a'; c.beginPath(); c.ellipse(lx, fy, 8, 15, 0, 0, 7); c.fill();
    c.strokeStyle = '#6b3d22'; c.lineWidth = 5; c.beginPath(); c.moveTo(px, bot); c.lineTo(px, 560); c.stroke(); img(c, I.yak, px, bot, bot - top);
    c.fillStyle = '#efe6d2'; c.fillRect(sx - 6, 120, 12, 450); c.fillStyle = '#0d0907'; c.fillRect(sx - 6, Math.max(120, st), 12, Math.min(570, sb) - Math.max(120, st));
    c.save(); c.strokeStyle = '#f2a33a'; c.lineWidth = 3; c.beginPath(); c.moveTo(sx + 26, st); c.lineTo(sx + 26, sb); c.stroke(); c.restore();
    chip(c, `shadow ${((sb - st) / (bot - top)).toFixed(1)}×`, sx + 112, (st + sb) / 2, 1, '#ffe6b0');
    chip(c, 'closer lamp → bigger shadow', 520, 120, S.tag.a, '#9fd0ff', S.tag.s);
    chip(c, d.k ? `dark, not brown · you made ${d.k}×` : 'always dark', sx - 10, 90, S.end.a, '#ffe6b0', S.end.s);
  },
  4(c, S, d, I) {
    const mx = 600, my = 470, ang = (d.i || 40) * Math.PI / 180, L = 360;
    img(c, I.mstand, mx, 590, 60); c.fillStyle = '#9a1d1a'; c.fillRect(mx - 5, my + 8, 10, 560 - my); mirror(c, mx, my + 8, 0, 300);
    const ix = mx - Math.sin(ang) * L, iy = my - Math.cos(ang) * L, ox = mx + Math.sin(ang) * L;
    sun(c, ix, iy); beam(c, ix, iy, mx, my, S.inp); flash(c, mx, my, S.f); dashed(c, mx, my, mx, my - 320, S.n);
    label(c, 'normal', mx, my - 342, S.n, '#c9d6e6', 20); beam(c, mx, my, ox, iy, S.out);
    arc(c, mx, my, 96, -Math.PI / 2, -ang * S.a1, '#7fd1ff'); arc(c, mx, my, 116, -Math.PI / 2, ang * S.a2, '#ffc95a');
    if (S.a1 > 0) chip(c, `${Math.round(S.v1)}°`, mx - 170 * Math.sin(ang / 2), my - 170 * Math.cos(ang / 2), S.a1, '#7fd1ff');
    if (S.a2 > 0) chip(c, `${Math.round(S.v2)}°`, mx + 185 * Math.sin(ang / 2), my - 185 * Math.cos(ang / 2), S.a2, '#ffc95a');
    chip(c, `angle in ${d.i || 40}° = angle out ${d.r || d.i || 40}°`, mx, 120, S.eq.a, '#ffe6b0', S.eq.s);
  },
  5(c, S, d, I) {
    const x = 520, y1 = 160, y2 = 470;
    c.save(); c.globalAlpha = S.tube; c.strokeStyle = 'rgba(246,239,225,.4)'; c.lineWidth = 3; c.strokeRect(x - 55, y1 - 55, 110, y2 - y1 + 110); c.restore();
    c.fillStyle = '#6e1c1a'; c.fillRect(660, 250, 56, 330); label(c, 'wall', 688, 228, 1, '#c9b79a', 20);
    mirror(c, x, y1, Math.PI / 4, 120, S.tube); mirror(c, x, y2, Math.PI / 4, 120, S.tube);
    sun(c, 150, y1); beam(c, 165, y1, x, y1, S.l1); flash(c, x, y1, S.f1); beam(c, x, y1, x, y2, S.l2); flash(c, x, y2, S.f2); beam(c, x, y2, 1040, y2, S.l3);
    crystal(c, 1060, y2, S.c); chip(c, '45°', x + 92, y1 - 30, S.t45.a, '#ffc95a', S.t45.s); chip(c, '45°', x + 92, y2 + 40, S.t45.a, '#ffc95a', S.t45.s);
  },
  6(c, S, d, I) {
    // Left: smooth mirror, parallel rays stay parallel.
    const sy = 470, a = 35 * Math.PI / 180, L = 250;
    mirror(c, 300, sy + 8, 0, 320);
    for (let i = 0; i < 4; i++) { const hx = 225 + i * 50; beam(c, hx - Math.sin(a) * L, sy - Math.cos(a) * L, hx, sy, S.s1, '255,232,185', 0.8); beam(c, hx, sy, hx + Math.sin(a) * L, sy - Math.cos(a) * L, S.s2, '255,232,185', 0.8); }
    chip(c, 'Regular reflection', 300, 560, S.lab1.a, '#ffe6b0', S.lab1.s);
    // Right: rough surface; zoom shows the bumps; rays scatter.
    const bumps = []; for (let i = 0; i <= 24; i++) bumps.push([730 + i * 12.5, sy + 6 + Math.sin(i * 1.9) * 9 * (0.3 + S.zoom * 0.7) + (i % 3 === 0 ? -7 : 4) * S.zoom]);
    c.strokeStyle = '#e9e2d2'; c.lineWidth = 6; c.lineJoin = 'round'; c.beginPath(); bumps.forEach(([x, y], i) => i ? c.lineTo(x, y) : c.moveTo(x, y)); c.stroke();
    for (let i = 0; i < 4; i++) { const hx = 805 + i * 50, hy = sy; beam(c, hx - Math.sin(a) * L, hy - Math.cos(a) * L, hx, hy, S.r1, '255,232,185', 0.8); const o = a + [-1.1, 0.5, -0.3, 1.0][i]; beam(c, hx, hy, hx + Math.sin(o) * L, hy - Math.cos(o) * L, S.r2, '255,232,185', 0.8); }
    chip(c, 'Diffused reflection', 880, 560, S.lab2.a, '#ffe6b0', S.lab2.s);
  },
  7(c, S, d, I) {
    const px = 560, py = 330;
    sun(c, 140, 400); beam(c, 155, 398, px - 40, py + 20, S.inp);
    if (I.prism) img(c, I.prism, px, py + 80, 170); else { c.fillStyle = 'rgba(190,230,250,.25)'; c.beginPath(); c.moveTo(px, py - 80); c.lineTo(px + 75, py + 60); c.lineTo(px - 75, py + 60); c.closePath(); c.fill(); }
    flash(c, px, py + 10, S.f);
    RAIN.forEach((col, i) => { const ang = (2 + i * 3.6 * S.spread) * Math.PI / 180, L = 520, ex = px + 40 + Math.cos(ang) * L, ey = py + 18 + Math.sin(ang) * L;
      beam(c, px + 40, py + 18, ex, ey, S.fan, rgb(col), 0.95); label(c, NAMES[i], px + 40 + Math.cos(ang) * (L + 46), py + 18 + Math.sin(ang) * (L + 46), S.names[i].a, col, 22, 'left', S.names[i].s); });
    if (S.arcA > 0) chip(c, 'one white beam = seven colours', 620, 175, S.arcA, '#ffe6b0');
  },
};
