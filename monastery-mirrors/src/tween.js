// Tiny tween helper (replaces GSAP): to(obj, {prop: value}, seconds, {ease, delay, onUpdate, onComplete}).
const active = new Set();
export const ease = {
  linear: t => t,
  out: t => 1 - Math.pow(1 - t, 3),
  inOut: t => (t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2),
  back: t => { const c1 = 1.70158, c3 = c1 + 1; return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2); },
};
export function to(obj, props, dur = 0.4, o = {}) {
  const tw = { obj, from: {}, props, dur: Math.max(0.0001, dur), t: -(o.delay || 0), ease: o.ease || ease.out, onUpdate: o.onUpdate, onComplete: o.onComplete, dead: false };
  for (const k in props) tw.from[k] = obj[k];
  active.add(tw); kick(); return tw;
}
export function kill(obj) { for (const tw of active) if (tw.obj === obj) { tw.dead = true; active.delete(tw); } }
let raf = 0, last = 0;
function kick() { if (!raf) { last = performance.now(); raf = requestAnimationFrame(step); } }
function step(now) {
  const dt = Math.min(0.05, (now - last) / 1000); last = now;
  for (const tw of [...active]) {
    tw.t += dt; if (tw.t < 0) continue;
    const k = Math.min(1, tw.t / tw.dur), e = tw.ease(k);
    if (tw.t >= 0 && !tw.started) { tw.started = true; for (const p in tw.props) tw.from[p] = tw.obj[p]; }
    for (const p in tw.props) tw.obj[p] = tw.from[p] + (tw.props[p] - tw.from[p]) * e;
    tw.onUpdate && tw.onUpdate();
    if (k >= 1) { active.delete(tw); tw.onComplete && tw.onComplete(); }
  }
  raf = active.size ? requestAnimationFrame(step) : 0;
}
// CSS-class based entrance for DOM elements (animations live in style.css).
export function enter(el, cls = 'in') { if (!el) return; el.classList.remove(cls); void el.offsetWidth; el.classList.add(cls); }
