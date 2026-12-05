// Ray optics for the game, in virtual units (1600 x 900, y down).
// Light leaves a source as a ray and is traced segment by segment:
//   mirror  – smooth: reflects (angle in = angle out about the normal)
//   rough   – diffuse: scatters into a faint fan (no clear image, can't aim it)
//   glass   – transparent: passes almost unchanged
//   silk    – translucent: passes dim and blurred
//   opaque  – stops the light; whatever is behind is in shadow
//   prism   – splits white light into seven colours (dispersion)
// Targets are tested along every segment so a beam can light several things in a row.

export const RAINBOW = [['#ff4a3d', 'red'], ['#ff9a2e', 'orange'], ['#ffe14a', 'yellow'], ['#5fdc6a', 'green'], ['#45b8ff', 'blue'], ['#5a6bff', 'indigo'], ['#b45cff', 'violet']];
export const deg = r => r * 180 / Math.PI, rad = d => d * Math.PI / 180;
const EPS = 1e-6;

// Segment–ray intersection: returns t along the ray and u along the segment.
function hitSeg(ox, oy, dx, dy, x1, y1, x2, y2) {
  const ex = x2 - x1, ey = y2 - y1, den = dx * ey - dy * ex;
  if (Math.abs(den) < EPS) return null;
  const t = ((x1 - ox) * ey - (y1 - oy) * ex) / den, u = ((x1 - ox) * dy - (y1 - oy) * dx) / den;
  return t > 1e-3 && u >= 0 && u <= 1 ? { t, u } : null;
}

// Every interactive thing exposes segments(): [{x1,y1,x2,y2,kind,obj}] in world space.
export function mirrorSegs(m) {
  const a = rad(m.ang), hx = Math.cos(a) * m.len / 2, hy = Math.sin(a) * m.len / 2;
  return [{ x1: m.x - hx, y1: m.y - hy, x2: m.x + hx, y2: m.y + hy, kind: m.rough ? 'rough' : 'mirror', obj: m }];
}
export function rectSegs(r, kind) {
  const x0 = r.x - r.w / 2, x1 = r.x + r.w / 2, y0 = r.y - r.h / 2, y1 = r.y + r.h / 2;
  return [[x0, y0, x1, y0], [x1, y0, x1, y1], [x1, y1, x0, y1], [x0, y1, x0, y0]].map(([a, b, c, d]) => ({ x1: a, y1: b, x2: c, y2: d, kind, obj: r }));
}
// A hanging board with a round hole: two opaque parts above and below the hole.
export function boardSegs(b) {
  const top = { x: b.x, w: b.w, y: (b.y - b.h / 2 + (b.y + b.hole - b.gap / 2)) / 2, h: (b.y + b.hole - b.gap / 2) - (b.y - b.h / 2) };
  const bot = { x: b.x, w: b.w, y: ((b.y + b.hole + b.gap / 2) + (b.y + b.h / 2)) / 2, h: (b.y + b.h / 2) - (b.y + b.hole + b.gap / 2) };
  return [...rectSegs({ ...top, ref: b }, 'opaque'), ...rectSegs({ ...bot, ref: b }, 'opaque')].map(s => ({ ...s, obj: b }));
}
export function prismSegs(p) {
  const pts = [0, 1, 2].map(i => { const a = rad(p.ang - 90 + i * 120); return [p.x + Math.cos(a) * p.r, p.y + Math.sin(a) * p.r]; });
  return [0, 1, 2].map(i => ({ x1: pts[i][0], y1: pts[i][1], x2: pts[(i + 1) % 3][0], y2: pts[(i + 1) % 3][1], kind: 'prism', obj: p }));
}

export function trace(level) {
  const segs = [];
  for (const m of level.mirrors || []) segs.push(...mirrorSegs(m));
  for (const b of level.blocks || []) if (!b.hidden) segs.push(...rectSegs(b, b.mat));
  for (const b of level.boards || []) segs.push(...boardSegs(b));
  for (const p of level.prisms || []) segs.push(...prismSegs(p));
  for (const w of level.walls || []) segs.push({ ...w, kind: w.rough ? 'rough' : 'opaque', obj: w });
  // Room edges absorb.
  segs.push({ x1: 0, y1: level.floor || 820, x2: 1600, y2: level.floor || 820, kind: 'opaque', obj: 'floor' }, { x1: 0, y1: 0, x2: 1600, y2: 0, kind: 'opaque' }, { x1: 0, y1: 0, x2: 0, y2: 900, kind: 'opaque' }, { x1: 1600, y1: 0, x2: 1600, y2: 900, kind: 'opaque' });

  const beams = [], hits = [], lit = new Map(), scatter = [];
  const queue = (level.sources || []).map(s => ({ x: s.x, y: s.y, a: rad(s.dir), I: 1, col: '#fff3cf', name: 'white', soft: 0, depth: 0, w: s.w || 1, dist: 0 }));
  let guard = 0;
  while (queue.length && guard++ < 200) {
    const r = queue.shift(); const dx = Math.cos(r.a), dy = Math.sin(r.a);
    let best = null;
    for (const s of segs) { const h = hitSeg(r.x, r.y, dx, dy, s.x1, s.y1, s.x2, s.y2); if (h && (!best || h.t < best.t)) best = { ...h, s }; }
    const t = best ? best.t : 3000, ex = r.x + dx * t, ey = r.y + dy * t;
    // depth = bounces so far, d0 = distance travelled before this segment, end = what stopped it (for spots and reveals)
    beams.push({ x1: r.x, y1: r.y, x2: ex, y2: ey, I: r.I, col: r.col, name: r.name, soft: r.soft, w: r.w, depth: r.depth, d0: r.dist || 0, end: best ? (best.s.obj ? best.s.kind : 'edge') : 'none' });
    const dist = (r.dist || 0) + t;
    // Targets along this segment (closest approach within the target radius).
    for (const g of level.targets || []) {
      const px = g.x - r.x, py = g.y - r.y, along = px * dx + py * dy; if (along < 0 || along > t) continue;
      const dist = Math.abs(px * dy - py * dx); if (dist > g.r) continue;
      const cur = lit.get(g) || []; cur.push({ I: r.I, name: r.name, col: r.col, soft: r.soft }); lit.set(g, cur);
    }
    if (!best || r.depth > 14 || r.I < 0.04) continue;
    const s = best.s, k = s.kind;
    const sx = s.x2 - s.x1, sy = s.y2 - s.y1, L = Math.hypot(sx, sy); let nx = -sy / L, ny = sx / L; if (nx * dx + ny * dy > 0) { nx = -nx; ny = -ny; }
    hits.push({ x: ex, y: ey, kind: k, obj: s.obj, nx, ny, inA: r.a, I: r.I, col: r.col });
    if (k === 'mirror') {
      const dot = dx * nx + dy * ny, rx = dx - 2 * dot * nx, ry = dy - 2 * dot * ny;
      queue.push({ ...r, x: ex, y: ey, a: Math.atan2(ry, rx), I: r.I * 0.94, depth: r.depth + 1, dist });
      hits[hits.length - 1].outA = Math.atan2(ry, rx);
    } else if (k === 'rough') {
      // Diffuse reflection: light goes off in many directions, each one faint.
      const base = Math.atan2(ny, nx); scatter.push({ x: ex, y: ey, base, I: r.I, col: r.col });
      for (let i = 0; i < 9; i++) { const a = base + (i - 4) / 4 * 1.25; queue.push({ ...r, x: ex, y: ey, a, I: r.I * 0.09, soft: 1, depth: 99, dist }); }
    } else if (k === 'glass') {
      // Pass through the pane: skip ahead to the far side.
      const far = exitRect(s.obj, ex, ey, dx, dy); queue.push({ ...r, x: far[0], y: far[1], I: r.I * 0.93, depth: r.depth + 1, dist });
    } else if (k === 'silk') {
      const far = exitRect(s.obj, ex, ey, dx, dy); queue.push({ ...r, x: far[0], y: far[1], I: r.I * 0.38, soft: 1, w: (r.w || 1) * 2.4, depth: r.depth + 1, dist });
    } else if (k === 'prism' && r.name === 'white') {
      // Dispersion: the beam bends towards the prism's base, violet most, red least.
      const p = s.obj, cx = p.x, cy = p.y, rel = ((deg(r.a) - p.ang) % 360 + 540) % 360 - 180;
      const dev = rad(34 + Math.max(-12, Math.min(12, Math.abs(rel) * 0.15))) * (p.flip ? -1 : 1);
      const exitX = cx + dx * p.r * 0.55, exitY = cy + dy * p.r * 0.55;
      RAINBOW.forEach(([col, name], i) => queue.push({ x: exitX, y: exitY, a: r.a + dev + rad((i - 3) * (p.spread || 2.4)) * (p.flip ? -1 : 1), I: r.I * 0.8, col, name, soft: 0, depth: r.depth + 1, w: 0.75, dist }));
    } else if (k === 'prism') {
      const far = [s.obj.x + dx * s.obj.r * 0.55, s.obj.y + dy * s.obj.r * 0.55]; queue.push({ ...r, x: far[0], y: far[1], depth: r.depth + 1, dist });
    }
  }
  return { beams, hits, lit, scatter };
}

function exitRect(b, x, y, dx, dy) {
  const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, y0 = b.y - b.h / 2, y1 = b.y + b.h / 2;
  let tx = Infinity, ty = Infinity;
  if (Math.abs(dx) > EPS) tx = ((dx > 0 ? x1 : x0) - x) / dx;
  if (Math.abs(dy) > EPS) ty = ((dy > 0 ? y1 : y0) - y) / dy;
  const t = Math.max(0, Math.min(tx, ty)) + 0.5; return [x + dx * t, y + dy * t];
}

// Angle of incidence and reflection (from the normal), in whole degrees, for the teaching overlay.
export function reflectAngles(h) {
  const ix = Math.cos(h.inA), iy = Math.sin(h.inA), ox = Math.cos(h.outA), oy = Math.sin(h.outA);
  const i = deg(Math.acos(Math.min(1, Math.abs(-ix * h.nx - iy * h.ny)))), r = deg(Math.acos(Math.min(1, Math.abs(ox * h.nx + oy * h.ny))));
  return [Math.round(i), Math.round(r)];
}
