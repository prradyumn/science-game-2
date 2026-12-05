// Monastery Mirrors: guide the morning sun through the old prayer hall.
// Plain JavaScript + CSS + Three.js and GSAP, both vendored in vendor/ (offline, no install, no network).
// One continuous 3D hall: title → story → walk to a bay → story beat in the bay → predict → play → explanation in
// the same scene → walk to the next bay. Nothing cuts away to a separate screen.
import { trace, reflectAngles, deg } from './optics.js';
import { LEVELS, prepare } from './levels.js';
import { IMG, FACE } from './assets.js';
import { Sound } from './audio.js';
import { HallView, VW, BAYS, POSE, HALL_X } from './scene.js';
import { playExplain, SCRIPTS, pill } from './explain.js';
import { createStory3D } from './story3d.js';
import { playBeat } from './beat.js';
import { gsap } from '../vendor/gsap.min.js';

const $ = s => document.querySelector(s);
const sound = new Sound();
const reduceMotion = matchMedia('(prefers-reduced-motion: reduce)').matches, M = reduceMotion ? 0.01 : 1;
let progress = { done: {}, notes: {}, story: false, tut: {}, guess: {}, mute: false };
try { const p = JSON.parse(localStorage.getItem('mm-progress') || 'null'); if (p) progress = { ...progress, ...p }; } catch (e) {}
progress.tut = progress.tut || {}; progress.guess = progress.guess || {};
const save = () => { try { localStorage.setItem('mm-progress', JSON.stringify(progress)); } catch (e) {} };
function sendGameEvent(functionName, args = {}) {
  const msg = { functionName, args };
  try { if (window.AndroidBridge && window.AndroidBridge.postMessage) window.AndroidBridge.postMessage(JSON.stringify(msg)); } catch (e) {}
  try { window.postMessage(msg, '*'); if (window.parent && window.parent !== window) window.parent.postMessage(msg, '*'); } catch (e) {}
}

// ---------- view ----------
const stage = $('#stage');
let view;
try { view = new HallView(stage, $('#ov')); } catch (e) { $('#splash span').hidden = true; $('#splash-err').hidden = false; throw e; }
function size() { const r = stage.getBoundingClientRect(); view.size(r.width, r.height, Math.min(1.5, devicePixelRatio || 1)); if (story3d) story3d.resize(r.width, r.height); }

// ---------- voice: device speech (free, offline on most phones); *terms* are spoken plainly ----------
let voiceSel = null;
function speak(text) {
  try { const s = window.speechSynthesis; if (!s) return; s.cancel(); if (!text || !sound.on) return;
    if (!voiceSel) { const vs = s.getVoices(); voiceSel = vs.find(v => /en-IN/i.test(v.lang)) || vs.find(v => /^en/i.test(v.lang)) || null; }
    const u = new SpeechSynthesisUtterance(text.replace(/\*/g, '')); if (voiceSel) u.voice = voiceSel; u.rate = 0.95; u.pitch = 1.08; s.speak(u); } catch (e) {}
}
const plain = t => t.replace(/\*/g, ''), marked = t => t.replace(/[&<>]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;' }[c])).replace(/\*([^*]+)\*/g, '<em>$1</em>');

// ---------- state ----------
let mode = 'loading', L = null, T = null, bay = 0, dirty = true, drag = null, pane = null, stepI = 0, won = false, lastS = {};
let showAngles = false, angA = 0, angObj = null, litNow = new Set(), lastLit = new Set(), idle = 0, touched = false, moved = new Set(), hover = null, sel = null, wiggleTl = null;
let tries = [], beatP = null, EX = null, pred = null, lightOpts = {}, hinting = false, hallDrag = null, story3d = null, exHits = [], exScatter = [];
let flow = []; // timers that belong to the current step; cleared on every move between steps
const later = (fn, ms) => { const t = setTimeout(fn, ms); flow.push(t); return t; };
function cancelFlow() {
  flow.forEach(clearTimeout); flow = [];
  if (beatP) { beatP.stop(); beatP = null; } if (EX) { EX.stop(); EX = null; }
  if (wiggleTl) { wiggleTl.progress(1).kill(); wiggleTl = null; }
  gsap.killTweensOf(view.rig); gsap.killTweensOf(lightOpts); speak(''); hideHand(); voice.hide(); hinting = false; pred = null;
  $('#explain').hidden = true; $('#panes').hidden = true; $('#tools').hidden = true; drag = null; hallDrag = null; view.grab(null); stage.classList.remove('grab', 'can', 'aim');
}
function hideScreens() { document.querySelectorAll('.screen').forEach(s => s.hidden = true); }
const glide = (pose, d = 1.4, ease = 'power2.inOut', onComplete) => gsap.to(view.rig, { ...pose, duration: d * M, ease, onComplete });

// ---------- one voice: the only text on screen during a chamber ----------
const voice = {
  el: $('#voice'),
  say(who, text, mood = 'thinking', o = {}) {
    const el = this.el; el.hidden = false; el.classList.remove('min'); el.dataset.who = who;
    el.querySelector('img').src = who === 'karma' ? FACE.karma : FACE[mood] || FACE.thinking;
    el.querySelector('b').textContent = who === 'karma' ? 'Karma' : 'Pema'; el.querySelector('p').innerHTML = marked(text); el.querySelector('.opts').innerHTML = '';
    gsap.fromTo(el, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, ease: 'power2.out' }); if (o.speak !== false) speak(text);
  },
  options(list, cb) { const box = this.el.querySelector('.opts'); box.innerHTML = '';
    list.forEach((t, i) => { const b = document.createElement('button'); b.className = 'opt'; b.textContent = t; b.onclick = e => { e.stopPropagation(); sound.tap(); box.querySelectorAll('.opt').forEach(x => x.disabled = true); b.classList.add('on'); cb(i); }; box.appendChild(b); });
    gsap.fromTo(box.children, { opacity: 0, y: 8 }, { opacity: 1, y: 0, duration: 0.3, stagger: 0.08, delay: 0.2 }); },
  hide() { this.el.hidden = true; },
};
voice.el.addEventListener('click', e => { if (!e.target.closest('.opt')) voice.el.classList.toggle('min'); });
const who0 = () => (L.intro && L.intro[0] ? L.intro[0][0] : 'pema');
const goalText = () => (L.steps ? L.steps[stepI].goal : L.goal);
function showGoal(speakIt = true) { voice.say(who0(), goalText(), 'thinking', { speak: speakIt }); }

// ---------- entering a chamber ----------
function enterChamber(id) {
  cancelFlow(); hideScreens(); $('#s-play').hidden = false; mode = 'beat';
  bay = id - 1; L = prepare(LEVELS.find(l => l.id === id)); won = false; stepI = 0; pane = null; lastLit = new Set(); litNow = new Set(); idle = 0; touched = false; tries = []; moved = new Set(); hover = null; sel = null;
  for (const b of L.boards) if (b.y0 != null) b.y = b.y0;
  if (L.slot) L.blocks = [];
  if (L.kind === 'shadow') L.solveX = (L.screen.x - L.want * L.puppet.x) / (1 - L.want);
  showAngles = false; $('#btn-angles').setAttribute('aria-pressed', 'false');
  $('#lv-title').textContent = L.title; $('#lv-quest').textContent = L.quest || ''; $('#lv').classList.remove('show');
  view.build(L, bay); view.setPane(null); view.setBay(bay, progress.done); dirty = true;
  const replay = !!progress.done[id];
  lightOpts = L.predict && L.predict.spot && !replay ? { depth: 0 } : {};
  sendGameEvent('levelStarted', { level: id });
  if (replay) { glide(POSE.play(bay), 1.4, 'power2.inOut', () => startPlay()); return; }
  glide(POSE.beat(bay), 1.6);
  beatP = playBeat({ view, id, bay, sound, speak, reduceMotion, ui: { bubble: $('#bt-bubble'), bar: $('#bt-bar'), dots: $('#bt-dots'), next: $('#bt-next'), skip: $('#bt-skip'), card: $('#bt-card') },
    onDone: () => { beatP = null; glide(POSE.play(bay), 1.3, 'power2.inOut', () => (L.predict ? startPredict() : startPlay())); } });
  $('#bt-card').hidden = false;
}

// ---------- predict first ----------
function startPredict() {
  mode = 'predict'; const pr = L.predict;
  if (pr.spot) { voice.say(pr.who, pr.q); stage.classList.add('aim'); return; }
  voice.say(pr.who, pr.q); voice.options(pr.options, i => { progress.guess[L.id] = { pick: i }; save(); later(() => { voice.say(pr.who, 'Let’s find out!', 'proud'); later(startPlay, 1500); }, 350); });
}
function predictSpot(p) {
  mode = 'reveal'; stage.classList.remove('aim'); sound.tap(); pred = { x: p.x, y: p.y, a: 0, line: 0 };
  gsap.to(pred, { a: 1, duration: 0.3 });
  const T0 = trace(L), first = T0.beams.find(b => b.depth === 1), d0 = first ? first.d0 : 0;
  lightOpts = { reveal: d0 };
  later(() => gsap.to(lightOpts, { reveal: d0 + 1800, duration: 1.8 * M, ease: 'power1.in', onUpdate: () => { dirty = true; }, onComplete: () => {
    lightOpts = {}; dirty = true; const T1 = trace(L), out = T1.beams.filter(b => b.depth === 1);
    let best = null; for (const b of out) { const c = closest(b, pred); if (!best || c.d < best.d) best = c; }
    const ok = best && best.d < 120; pred.tx = best ? best.x : pred.x; pred.ty = best ? best.y : pred.y; pred.ok = ok;
    progress.guess[L.id] = { spot: true, ok }; save(); gsap.to(pred, { line: 1, duration: 0.6 });
    sound.chime(ok ? 4 : 1); voice.say(L.predict.who, ok ? 'Spot on! The light went right where you said.' : 'Look! The light went over here instead. Let’s find out why.', ok ? 'proud' : 'thinking');
    later(startPlay, 3200);
  } }), 450);
}
function closest(b, p) { const dx = b.x2 - b.x1, dy = b.y2 - b.y1, l2 = dx * dx + dy * dy || 1, t = Math.max(0, Math.min(1, ((p.x - b.x1) * dx + (p.y - b.y1) * dy) / l2)), x = b.x1 + dx * t, y = b.y1 + dy * t; return { x, y, d: Math.hypot(p.x - x, p.y - y) }; }

// ---------- play ----------
function startPlay() {
  mode = 'play'; lightOpts = {}; dirty = true; won = false; idle = 0;
  $('#panes').hidden = !L.slot; if (L.slot) { renderPanes(); $('#panes').classList.add('hint'); }
  $('#tools').hidden = false; $('#btn-angles').hidden = !L.mirrors.some(m => !m.rough);
  $('#lv').classList.add('show'); later(() => $('#lv').classList.remove('show'), 3200);
  later(wiggle, 600);
  const [w, t, m] = L.intro[0]; voice.say(w, t, m);
  later(() => { if (mode !== 'play' || won) return; showGoal(); later(() => { if (mode === 'play' && !progress.tut[L.id] && !touched) nudge(); }, 2600); }, Math.max(2600, t.split(' ').length * 330));
}
function setPane(k) { pane = k; L.blocks = k ? [{ x: L.slot.x, y: L.slot.y, w: L.slot.w, h: L.slot.h, mat: L.panes[k].mat, look: k }] : []; view.setPane(L.blocks[0]); dirty = true; renderPanes(); }
function renderPanes() {
  const box = $('#panes'); box.innerHTML = '';
  for (const [k, p] of Object.entries(L.panes)) {
    const b = document.createElement('button'); b.className = 'pane' + (pane === k ? ' on' : ''); b.setAttribute('aria-pressed', pane === k); b.dataset.k = k;
    b.innerHTML = `<img alt="" src="${IMG['pane_' + k]}"><span>${p.name}</span>`;
    b.addEventListener('click', () => { if (mode !== 'play' || won) return; poke(); sound.tap(); box.classList.remove('hint'); progress.tut[L.id] = true; save(); setPane(pane === k ? null : k); });
    box.appendChild(b);
  }
}

// ---------- tutorial hand + idle hint (the hand, plus one short line in the same voice bubble) ----------
const hand = $('#hand'); hand.querySelector('.finger').style.backgroundImage = `url(${IMG.hand})`;
function handAt(px, py, gesture) { hand.hidden = false; hand.dataset.g = gesture; hand.style.left = px + 'px'; hand.style.top = py + 'px'; hand.classList.remove('go'); void hand.offsetWidth; hand.classList.add('go'); }
function hideHand() { hand.hidden = true; }
function nudgeTarget() {
  if (!L) return null;
  if (L.kind === 'shadow') return { x: L.lamp.x, y: L.lamp.y - 20, g: L.lamp.x < L.solveX ? 'right' : 'left', tip: 'Drag the lamp. Watch the shadow on the cloth.' };
  if (L.boards.length) { const by = L.sources[0].y; const b = L.boards.find(b => Math.abs(b.y + b.hole - by) > 8); if (b) return { x: b.x, y: b.y, g: b.y + b.hole > by ? 'up' : 'down', tip: 'Drag each board up or down until its hole is on the beam.' }; }
  if (L.slot) { const st = L.steps[stepI]; return { dom: '#panes', g: 'tap', tip: st.ok === 'glass' ? 'Tap a cover to put it in the frame. Which one lets all the light through?' : st.ok === 'silk' ? 'Which one lets only some light through?' : 'Which one stops the light?' }; }
  const m = L.mirrors.find(m => m.rot && !moved.has(m)) || L.mirrors.find(m => m.rot); if (m) return { x: m.x, y: m.y, g: 'rotate', tip: L.protractor ? 'Drag around the mirror to turn it. Watch the two angles.' : 'Drag around it to turn it.' };
  return null;
}
function nudge() {
  if (won || mode !== 'play') return; const n = nudgeTarget(); if (!n) return;
  if (n.dom) { const r = $(n.dom).getBoundingClientRect(), s = stage.getBoundingClientRect(); handAt(r.left - s.left + r.width * 0.3, r.top - s.top + r.height * 0.3, 'tap'); }
  else { const p = view.toScreen(n.x, n.y); handAt(p.x, p.y, n.g); }
  hinting = true; voice.say(who0(), n.tip); sound.tone(660, 0.25, 'sine', 0.05);
}
function poke() { idle = 0; touched = true; if (!hand.hidden) hideHand(); if (hinting) { hinting = false; showGoal(false); } if (pred && mode === 'play' && !pred.fading) { pred.fading = true; gsap.to(pred, { a: 0, line: 0, duration: 0.6 }); } }
// Each movable thing nudges itself a little so it reads as "I move", not as part of the painting.
function wiggle() {
  if (wiggleTl) { wiggleTl.progress(1).kill(); wiggleTl = null; }
  if (!L || won || reduceMotion || mode !== 'play') return; const D = 0.28;
  // Goal checks pause while this runs; tracked by the timeline itself (an empty timeline completes without starting).
  const tl = gsap.timeline({ onComplete: () => { if (wiggleTl === tl) wiggleTl = null; dirty = true; } });
  L.boards.forEach((b, i) => { const y = b.y; tl.to(b, { y: Math.max(b.min, y - 16), duration: D, ease: 'sine.inOut', yoyo: true, repeat: 3, onUpdate: () => { dirty = true; } }, i * 0.18).set(b, { y }); });
  L.mirrors.forEach((m, i) => { if (!m.rot) return; const a = m.ang; tl.to(m, { ang: a + 7, duration: D, ease: 'sine.inOut', yoyo: true, repeat: 3, onUpdate: () => { dirty = true; } }, i * 0.18).set(m, { ang: a }); });
  if (L.lamp) { const x = L.lamp.x; tl.to(L.lamp, { x: x + 22, duration: D, ease: 'sine.inOut', yoyo: true, repeat: 3, onUpdate: () => { dirty = true; } }, 0).set(L.lamp, { x }); }
  if (L.slot) document.querySelectorAll('#panes .pane').forEach((b, i) => gsap.fromTo(b, { y: 0 }, { y: -10, duration: D, yoyo: true, repeat: 3, ease: 'sine.inOut', delay: i * 0.12 }));
  if (tl.getChildren().length) wiggleTl = tl; else tl.kill();
}
// A touch during the wiggle wins: stop it where it is, without snapping things back over the child's move.
function stopWiggle() { if (wiggleTl) { wiggleTl.kill(); wiggleTl = null; } }

// ---------- input ----------
const local = e => { const r = stage.getBoundingClientRect(); return view.toLocal(e.clientX - r.left, e.clientY - r.top); };
const movables = () => [...L.boards, ...L.mirrors.filter(m => m.rot), ...(L.lamp ? [L.lamp] : [])];
function pick(p) {
  let best = null, bd = 1e9;
  if (L.lamp && Math.abs(p.x - L.lamp.x) < 90 && Math.abs(p.y - (L.lamp.y - 20)) < 110) return { kind: 'lamp', o: L.lamp, x0: L.lamp.x, px: p.x };
  for (const m of L.mirrors) if (m.rot) { const d = Math.hypot(p.x - m.x, p.y - m.y); if (d < 100 && d < bd) { bd = d; best = { kind: 'mirror', o: m, a0: m.ang, p0: Math.atan2(p.y - m.y, p.x - m.x) }; } }
  for (const b of L.boards) if (Math.abs(p.x - b.x) < 64 && Math.abs(p.y - b.y) < b.h / 2 + 70) best = { kind: 'board', o: b, y0: b.y, py: p.y };
  return best;
}
stage.addEventListener('pointerdown', e => {
  if (e.target.closest('button,.voice,.st-bubble')) return; sound.unlock();
  if (mode === 'hall') { hallDrag = { x: e.clientX, rx: view.rig.x }; stage.setPointerCapture(e.pointerId); gsap.killTweensOf(view.rig); return; }
  if (mode === 'predict' && L.predict.spot) { predictSpot(local(e)); return; }
  if (mode !== 'play' || won) return; poke();
  const d = pick(local(e)); if (d) { stopWiggle(); if (d.kind === 'mirror') d.a0 = d.o.ang; if (d.kind === 'board') d.y0 = d.o.y; if (d.kind === 'lamp') d.x0 = d.o.x;
    drag = d; sel = d.o; moved.add(d.o); view.grab(d.o); stage.setPointerCapture(e.pointerId); stage.classList.add('grab'); if (!progress.tut[L.id]) { progress.tut[L.id] = true; save(); } hideHand(); }
});
stage.addEventListener('pointermove', e => {
  if (mode === 'hall' && hallDrag) { view.rig.x = Math.max(HALL_X[0], Math.min(HALL_X[1], hallDrag.rx - (e.clientX - hallDrag.x) / view.k * 1.4)); return; }
  if (mode !== 'play' || !L) return; const p = local(e);
  if (!drag) { const h = won ? null : pick(p); hover = h && h.o; stage.classList.toggle('can', !!h); return; }
  idle = 0;
  if (drag.kind === 'mirror') { const a = Math.atan2(p.y - drag.o.y, p.x - drag.o.x), v = ((Math.round(drag.a0 + deg(a - drag.p0)) + 90) % 180 + 180) % 180 - 90; if (v !== drag.o.ang) { if (v % 5 === 0) { sound.tick(); buzz(); } drag.o.ang = v; dirty = true; } }
  else if (drag.kind === 'lamp') { const nx = Math.max(drag.o.min, Math.min(drag.o.max, drag.x0 + p.x - drag.px)); if (Math.abs(nx - drag.o.x) > 0.5) { drag.o.x = nx; dirty = true; if (Math.round(nx) % 16 === 0) sound.tick(); } }
  else { const ny = Math.max(drag.o.min, Math.min(drag.o.max, drag.y0 + p.y - drag.py)); if (Math.abs(ny - drag.o.y) > 0.5) { drag.o.y = ny; dirty = true; if (Math.round(ny) % 12 === 0) sound.tick(); } }
});
const buzz = () => { try { navigator.vibrate && navigator.vibrate(6); } catch (e) {} };
const up = () => {
  if (hallDrag) { hallDrag = null; snapHall(); return; }
  if (drag && mode === 'play' && !won && T && L.kind !== 'shadow') recordTry();
  drag = null; view.grab(null); stage.classList.remove('grab');
};
stage.addEventListener('pointerup', up); stage.addEventListener('pointercancel', up);
stage.addEventListener('wheel', e => { if (mode !== 'hall') return; gsap.killTweensOf(view.rig); view.rig.x = Math.max(HALL_X[0], Math.min(HALL_X[1], view.rig.x + (e.deltaX || e.deltaY))); clearTimeout(snapHall.t); snapHall.t = setTimeout(snapHall, 220); }, { passive: true });
// The child's earlier attempts, kept for the explanation ("your tries").
function recordTry() {
  const tr = T.beams.filter(b => !b.soft && b.depth < 4).map(b => ({ x1: b.x1, y1: b.y1, x2: b.x2, y2: b.y2 }));
  tr.sig = tr.map(b => `${Math.round(b.x2 / 40)},${Math.round(b.y2 / 40)}`).join('|');
  const last = tries[tries.length - 1]; if (!last || last.sig !== tr.sig) { tries.push(tr); if (tries.length > 3) tries.shift(); }
}
addEventListener('keydown', e => {
  if (mode === 'hall') { if (e.key === 'ArrowLeft' || e.key === 'ArrowRight') walk(e.key === 'ArrowRight' ? 1 : -1); return; }
  if (mode !== 'play' || won || !L) return;
  const list = movables(); if (!list.length) return;
  // Tab picks the next movable thing (keyboard players can reach every board and mirror).
  if (e.key === 'Tab' && (document.activeElement === document.body || !document.activeElement)) { e.preventDefault(); const i = list.indexOf(sel); sel = list[(i + (e.shiftKey ? -1 : 1) + list.length) % list.length]; moved.add(sel); poke(); return; }
  const o = list.includes(sel) ? sel : list[0]; const key = e.key; if (!/^Arrow/.test(key)) return; poke(); stopWiggle(); sel = o; moved.add(o);
  if (o === L.lamp) { if (key === 'ArrowLeft' || key === 'ArrowRight') o.x = Math.max(o.min, Math.min(o.max, o.x + (key === 'ArrowRight' ? 6 : -6))); }
  else if (L.boards.includes(o)) { if (key === 'ArrowUp' || key === 'ArrowDown') o.y = Math.max(o.min, Math.min(o.max, o.y + (key === 'ArrowDown' ? 4 : -4))); }
  else { const s = key === 'ArrowRight' || key === 'ArrowUp' ? 1 : -1; o.ang = Math.max(-90, Math.min(90, o.ang + s)); }
  e.preventDefault(); dirty = true;
});

// ---------- goals ----------
function targetState(g) {
  const hs = (T && T.lit.get(g)) || [];
  if (g.need === 'bright') return hs.some(h => h.I > 0.55 && !h.soft);
  if (g.need === 'soft') return hs.some(h => h.soft && h.I > 0.03) && !hs.some(h => h.I > 0.55 && !h.soft);
  if (g.need === 'dark') return hs.length === 0;
  return hs.some(h => h.name === g.need && h.I > 0.3);
}
function shadowGeom() { const lp = L.lamp, fl = { x: lp.x, y: lp.y - 64 }, P = L.puppet, sc = L.screen, at = y => fl.y + (y - fl.y) * (sc.x - fl.x) / (P.x - fl.x); return { fl, top: at(P.top), bot: at(P.bot), k: (sc.x - fl.x) / (P.x - fl.x) }; }
function computeLit() {
  if (L.kind === 'shadow') { litNow = new Set(); return; }
  if (L.steps) { const g = L.targets[0]; g.need = L.steps[stepI].need; litNow = new Set(targetState(g) ? [g.id] : []); return; }
  litNow = new Set(L.targets.filter(targetState).map(g => g.id));
}
function checkGoal() {
  if (!L || won || wiggleTl || mode !== 'play') return;
  if (L.kind === 'shadow') { const k = shadowGeom().k; if (Math.abs(k - L.want) < 0.07) win({ d: Math.round((L.puppet.x - L.lamp.x) / 60), k: k.toFixed(1) }); return; }
  if (L.steps) {
    const st = L.steps[stepI], g = L.targets[0];
    if (pane === st.ok && targetState(g)) {
      sound.chime(stepI);
      if (stepI < L.steps.length - 1) { stepI++; voice.say('pema', st.ok === 'glass' ? 'Glass let almost all the light through!' : 'The silk let some light through, softly.', 'proud'); later(() => { if (mode === 'play') { showGoal(); dirty = true; } }, 2600); }
      else win({});
    }
    return;
  }
  for (const id of litNow) if (!lastLit.has(id)) sound.chime(L.targets.findIndex(g => g.id === id));
  lastLit = litNow;
  if (L.targets.length && L.targets.every(g => litNow.has(g.id))) { let s = {}; const h = T.hits.find(h => h.kind === 'mirror' && h.outA != null); if (h) { const [i, r] = reflectAngles(h); s = { i, r }; } win(s); }
}
function win(s) {
  won = true; lastS = s; drag = null; view.grab(null); hideHand(); stopWiggle(); sound.win(); hinting = false; $('#panes').hidden = true; $('#tools').hidden = true;
  const text = L.found(s); progress.done[L.id] = 1; progress.notes[L.id] = text; save(); sendGameEvent('levelCompleted', { level: L.id });
  exHits = T.hits.filter(h => h.kind === 'mirror' && h.outA != null); exScatter = T.scatter.slice();
  if (tries.length && L.kind !== 'shadow') { const w = T.beams.filter(b => !b.soft && b.depth < 4).map(b => `${Math.round(b.x2 / 40)},${Math.round(b.y2 / 40)}`).join('|'); if (tries[tries.length - 1].sig === w) tries.pop(); }
  // The whole bay lights up, and its mural glows back to colour.
  gsap.to(view, { glow: 1, duration: 2.2 * M });
  const u = view.walls[bay].mat.uniforms; gsap.to(u.uDone, { value: 1, duration: 2.6 * M, delay: 0.5 * M }); gsap.to(view.walls[bay].pool.material, { opacity: 0.35, duration: 2 * M });
  voice.say('pema', ['Yes! Look, the hall is glowing!', 'We did it! See how the light moved?', 'It worked! Now I see why.'][L.id % 3], 'proud');
  later(() => startExplain(true), 2800 * M + 200);
}

// ---------- explanation, in the scene ----------
function startExplain(withRecap) {
  if (EX) { EX.stop(); EX = null; }
  mode = 'explain'; voice.hide(); hideHand(); const box = $('#explain'); box.hidden = false; gsap.fromTo(box, { opacity: 0 }, { opacity: 1, duration: 0.4 });
  $('#ex-kicker').textContent = `Discovered · ${L.grade}`; $('#ex-title').textContent = L.ncert;
  const sc = SCRIPTS[L.id], dots = $('#ex-dots'); dots.innerHTML = sc.map(() => '<i></i>').join('');
  const nxt = LEVELS.find(l => l.id === L.id + 1); $('#btn-next').textContent = nxt ? 'Next chamber ›' : 'Back to the hall'; $('#btn-next').disabled = true; $('#btn-watch').disabled = true;
  const line = t => { const p = $('#ex-line'); p.innerHTML = marked(t); gsap.fromTo(p, { opacity: 0, y: 6 }, { opacity: 1, y: 0, duration: 0.35 }); speak(t); };
  const run = () => {
    const api = { L, view, tries, hits: exHits, scatter: exScatter, angles: { i: lastS.i ?? 0, r: lastS.r ?? 0 },
      refresh: () => { dirty = true; }, setPane, shadowK: () => shadowGeom().k,
      focus: (x, y, z, d) => glide(POSE.focus(bay, x, y, z), d, 'power2.inOut') };
    EX = playExplain(L.id, api, i => { line(sc[i]); dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k <= i)); },
      () => { $('#btn-next').disabled = false; $('#btn-watch').disabled = false; gsap.fromTo('#btn-next', { scale: 0.92 }, { scale: 1, duration: 0.4, ease: 'back.out(3)' }); });
  };
  // First, close the loop on the child's own guess.
  const g = progress.guess[L.id], pr = L.predict;
  if (withRecap && g && pr) {
    const t = g.spot ? (g.ok ? 'You guessed where the light would go, and you were right!' : 'Your guess for the light was close. Now you’ve seen where it really goes.')
      : g.pick === pr.answer ? `You guessed “${pr.options[g.pick]}”. You were right!` : `You guessed “${pr.options[g.pick]}”. Now you’ve seen what really happens.`;
    line(t); later(run, 3400);
  } else run();
}
$('#btn-next').addEventListener('click', () => { sound.tap(); speak(''); const nxt = LEVELS.find(l => l.id === L.id + 1); if (nxt) enterChamber(nxt.id); else openHall(bay); });
$('#btn-watch').addEventListener('click', () => { sound.tap(); glide(POSE.play(bay), 0.6); later(() => startExplain(false), 650); });

// ---------- overlay guides (crisp 2D on the optics plane; exact for any camera position) ----------
function guides(o, k) {
  if (!L) return;
  o.strokeStyle = 'rgba(230,200,140,.7)'; o.lineWidth = 2; // cords for hanging boards
  for (const b of L.boards) { o.beginPath(); o.moveTo(b.x, -400); o.lineTo(b.x, b.y - b.h / 2 - 8); o.stroke(); }
  const now = performance.now() / 1000;
  if (mode === 'beat' && beatP) { const a = beatP.state.prop.a; if (a > 0.01) {
    const pts = [...movables().map(m => ({ x: m.x, y: m === L.lamp ? m.y - 20 : m.y })), ...L.targets.filter(t => !t.need || t.need === 'bright' || t.mural).map(t => ({ x: t.x, y: t.y })), ...L.prisms];
    if (L.slot) pts.push({ x: L.slot.x, y: L.slot.y }); if (L.kind === 'shadow') pts.push({ x: L.puppet.x, y: (L.puppet.top + L.puppet.bot) / 2 }, { x: L.screen.x, y: 560 });
    for (const p of pts) { const r = 56 + Math.sin(now * 3) * 6; o.strokeStyle = `rgba(255,214,120,${0.8 * a})`; o.lineWidth = 3 / k; o.beginPath(); o.arc(p.x, p.y, r, 0, 7); o.stroke(); }
    const cx = pts.reduce((s, p) => s + p.x, 0) / (pts.length || 1), top = Math.min(...pts.map(p => p.y)), minY = view.toLocal(0, 84).y; pill(o, beatP.state.label, cx, Math.max(minY, top - 110), '#2a1a10', a, k, 20, '#f6efe1');
  } }
  if (pred && pred.a > 0) { // the child's guess and, after the reveal, where the light really went
    o.save(); o.globalAlpha = pred.a; o.fillStyle = '#9fd0ff'; o.strokeStyle = '#10141f'; o.lineWidth = 3 / k; o.beginPath(); o.arc(pred.x, pred.y, 13 / k * 1.3, 0, 7); o.fill(); o.stroke(); o.restore();
    pill(o, 'your guess', pred.x, pred.y - 40 / k * 1.2, '#9fd0ff', pred.a, k, 16);
    if (pred.line > 0 && !pred.ok) { o.save(); o.setLineDash([8 / k, 8 / k]); o.strokeStyle = `rgba(255,230,180,${pred.line})`; o.lineWidth = 2.5 / k; o.beginPath(); o.moveTo(pred.x, pred.y); o.lineTo(pred.x + (pred.tx - pred.x) * pred.line, pred.y + (pred.ty - pred.y) * pred.line); o.stroke(); o.restore(); }
  }
  if (mode === 'explain' && EX) { EX.draw(o, k); return; }
  if (mode !== 'play') return;
  if (!won) {
    // Grab handles: full knob on the first visit, when idle, or near the hand; otherwise a quiet small knob.
    const loud = obj => (!progress.tut[L.id] && !moved.has(obj)) || idle > 8 || hover === obj || (drag && drag.o === obj) || sel === obj;
    for (const b of L.boards) handle(o, b.x, b.y + b.h / 2 + 40, 'ud', b, now, loud(b));
    for (const m of L.mirrors) if (m.rot) {
      const on = hover === m || (drag && drag.o === m) || sel === m; if (on || loud(m)) { o.strokeStyle = `rgba(255,236,190,${on ? 0.7 : 0.35})`; o.lineWidth = 2.5; o.setLineDash([4, 9]); o.lineDashOffset = -now * 14; o.beginPath(); o.arc(m.x, m.y, 84, 0, 7); o.stroke(); o.setLineDash([]); o.lineDashOffset = 0; }
      handle(o, m.x + 84 * Math.cos(-0.8), m.y + 84 * Math.sin(-0.8), 'rot', m, now, loud(m));
    }
    if (L.lamp) handle(o, L.lamp.x, L.lamp.y + 52, 'lr', L.lamp, now, loud(L.lamp));
  }
  if (L.slot && !L.blocks.length) { o.setLineDash([8, 8]); o.strokeStyle = 'rgba(255,236,190,.6)'; o.lineWidth = 3; o.strokeRect(L.slot.x - L.slot.w / 2 - 12, L.slot.y - L.slot.h / 2, L.slot.w + 24, L.slot.h); o.setLineDash([]); }
  for (const t of L.targets) if (t.mural && !litNow.has(t.id) && !won) { o.setLineDash([6, 10]); o.strokeStyle = 'rgba(255,236,190,.4)'; o.lineWidth = 2; o.beginPath(); o.arc(t.x, t.y, t.r, 0, 7); o.stroke(); o.setLineDash([]); }
  // Angles: only on the mirror in your hand (fading out after you let go), or on every mirror if switched on.
  const act = drag && drag.kind === 'mirror' ? drag.o : null; if (act) angObj = act;
  angA += ((act || showAngles ? 1 : 0) - angA) * 0.12;
  if (angA > 0.02 && T) for (const h of T.hits) {
    if (h.kind !== 'mirror' || h.outA == null || (!showAngles && h.obj !== angObj)) continue;
    const [i, r] = reflectAngles(h), na = Math.atan2(h.ny, h.nx), R = 62, back = h.inA + Math.PI;
    o.save(); o.globalAlpha = angA;
    o.setLineDash([5, 6]); o.strokeStyle = 'rgba(255,255,255,.8)'; o.lineWidth = 2; o.beginPath(); o.moveTo(h.x, h.y); o.lineTo(h.x + h.nx * 130, h.y + h.ny * 130); o.stroke(); o.setLineDash([]);
    const arcd = (a, b, RR, col) => { const d = ((b - a + Math.PI * 3) % (Math.PI * 2)) - Math.PI; o.strokeStyle = col; o.lineWidth = 3.5; o.beginPath(); o.arc(h.x, h.y, RR, a, a + d, d < 0); o.stroke(); return a + d / 2; };
    const m1 = arcd(na, back, R, '#7fd1ff'), m2 = arcd(na, h.outA, R + 12, '#ffc95a'); o.restore();
    pill(o, i + '°', h.x + Math.cos(m1) * (R + 36), h.y + Math.sin(m1) * (R + 36), '#7fd1ff', angA, k, 20); pill(o, r + '°', h.x + Math.cos(m2) * (R + 50), h.y + Math.sin(m2) * (R + 50), '#ffc95a', angA, k, 20);
  }
  if (L.kind === 'shadow') { // the two edge rays from the flame past the yak, and the shadow's size
    const G = shadowGeom(), sc = L.screen; o.strokeStyle = 'rgba(255,220,150,.55)'; o.lineWidth = 2.5; o.setLineDash([10, 8]);
    for (const y of [G.top, G.bot]) { o.beginPath(); o.moveTo(G.fl.x, G.fl.y); o.lineTo(sc.x, y); o.stroke(); } o.setLineDash([]);
    pill(o, `shadow ${G.k.toFixed(1)}× the yak`, sc.x - 30, sc.top - 40, Math.abs(G.k - L.want) < 0.07 ? '#9fe6a0' : '#ffe6b0', 1, k, 18);
  }
}
function handle(o, x, y, icon, obj, now, loud) {
  const on = hover === obj || (drag && drag.o === obj) || sel === obj;
  if (!loud) { o.save(); o.globalAlpha = 0.75; o.fillStyle = 'rgba(255,246,226,.9)'; o.strokeStyle = '#c9821f'; o.lineWidth = 2.5; o.beginPath(); o.arc(x, y, 9, 0, 7); o.fill(); o.stroke(); o.restore(); return; }
  const fresh = !moved.has(obj), r = on ? 27 : 23;
  if (fresh) { const k = (now * 0.9) % 1; o.strokeStyle = `rgba(255,214,120,${0.75 * (1 - k)})`; o.lineWidth = 3; o.beginPath(); o.arc(x, y, r + 6 + k * 26, 0, 7); o.stroke(); }
  o.save(); o.shadowColor = 'rgba(0,0,0,.5)'; o.shadowBlur = 10; o.shadowOffsetY = 3; o.fillStyle = on ? '#fff3d6' : 'rgba(255,246,226,.95)'; o.beginPath(); o.arc(x, y, r, 0, 7); o.fill(); o.restore();
  o.strokeStyle = '#c9821f'; o.lineWidth = 3; o.beginPath(); o.arc(x, y, r, 0, 7); o.stroke();
  o.fillStyle = o.strokeStyle = '#5a3412'; o.lineWidth = 3.2; o.lineCap = 'round'; o.lineJoin = 'round';
  const tri = (ax, ay, bx, by, cx, cy) => { o.beginPath(); o.moveTo(ax, ay); o.lineTo(bx, by); o.lineTo(cx, cy); o.closePath(); o.fill(); };
  if (icon === 'ud') { o.beginPath(); o.moveTo(x, y - 8); o.lineTo(x, y + 8); o.stroke(); tri(x - 7, y - 6, x + 7, y - 6, x, y - 14); tri(x - 7, y + 6, x + 7, y + 6, x, y + 14); }
  if (icon === 'lr') { o.beginPath(); o.moveTo(x - 8, y); o.lineTo(x + 8, y); o.stroke(); tri(x - 6, y - 7, x - 6, y + 7, x - 14, y); tri(x + 6, y - 7, x + 6, y + 7, x + 14, y); }
  if (icon === 'rot') { o.beginPath(); o.arc(x, y, 10, -2.6, 1.6); o.stroke(); const ex = x + 10 * Math.cos(1.6), ey = y + 10 * Math.sin(1.6); tri(ex - 7, ey - 2, ex + 4, ey - 7, ex + 2, ey + 5); }
  o.lineCap = 'butt';
}

// ---------- loop ----------
let last = 0;
function frame(ts) {
  requestAnimationFrame(frame); const dt = Math.min(0.05, (ts - (last || ts)) / 1000); last = ts;
  if (mode === 'story' && story3d) { story3d.frame(dt); view.octx.setTransform(1, 0, 0, 1, 0, 0); view.octx.clearRect(0, 0, view.ov.width, view.ov.height); return; }
  if (mode === 'loading') return;
  if (L && dirty) {
    T = L.kind === 'shadow' ? { beams: [], hits: [], lit: new Map(), scatter: [] } : trace(L); computeLit(); dirty = false; checkGoal();
    view.place(); view.setLight(T, litNow, L.kind === 'shadow' ? shadowGeom() : null, lightOpts);
  }
  if (mode === 'play' && !won) { idle += dt; if (idle > 8 && hand.hidden && !hinting) nudge(); }
  view.frame(dt, guides);
  // DOM that follows the 3D scene.
  if (beatP && beatP.state.speaker) { const h = view.kidHead(beatP.state.speaker), b = $('#bt-bubble'); if (h) { b.style.left = Math.max(12, Math.min(view.cssW - b.offsetWidth - 12, h.x - b.offsetWidth * (beatP.state.speaker === 'karma' ? 0.3 : 0.7))) + 'px'; b.style.top = Math.max(64, h.y - b.offsetHeight - 18) + 'px'; } }
  if (mode === 'hall' || mode === 'title') placeStations();
}

// ---------- the hall: walk along the bays; each chamber is a place on the wall ----------
const stations = [];
function buildStations() {
  const box = $('#stations'); box.innerHTML = ''; stations.length = 0;
  LEVELS.forEach((l, i) => { const b = document.createElement('button'); b.className = 'station'; b.addEventListener('click', () => { if (b.disabled) return; sound.unlock(); sound.tap(); enterChamber(l.id); }); box.appendChild(b); stations.push(b); });
}
function refreshStations() {
  LEVELS.forEach((l, i) => { const b = stations[i], open = i === 0 || progress.done[l.id - 1] || progress.done[l.id], done = progress.done[l.id];
    b.className = 'station' + (done ? ' done' : '') + (open ? '' : ' locked'); b.disabled = !open;
    b.innerHTML = `<span class="n">${l.id}</span><b>${l.title}</b><small>${done ? l.ncert : l.quest}</small><em>${done ? 'Lit ✓' : open ? 'Enter ›' : 'Locked'}</em>`; });
  $('#hall-count').textContent = `${Object.keys(progress.done).length} of ${LEVELS.length} chambers lit`;
}
function placeStations() { for (let i = 0; i < stations.length; i++) { const p = view.project(i * VW + VW / 2, -360, 0), b = stations[i]; b.style.transform = `translate(${p.x}px, ${p.y}px) translate(-50%, -50%)`; b.style.visibility = p.x > -200 && p.x < view.cssW + 200 && mode === 'hall' ? 'visible' : 'hidden'; } }
const nextBay = () => { const i = LEVELS.findIndex(l => !progress.done[l.id]); return i < 0 ? 0 : i; };
const bayX = i => Math.max(HALL_X[0], Math.min(HALL_X[1], i * VW + VW / 2));
function snapHall() { const i = Math.round((view.rig.x - VW / 2) / VW); glide(POSE.hall(bayX(i)), 0.6, 'power2.out'); }
function walk(d) { const i = Math.max(0, Math.min(BAYS - 1, Math.round((view.rig.x - VW / 2) / VW) + d)); sound.tick(); glide(POSE.hall(bayX(i)), 0.9); }
function openHall(focus = nextBay()) {
  cancelFlow(); mode = 'hall'; L = null; T = null; view.build(null, focus); view.setBay(-1, progress.done); hideScreens(); $('#s-hall').hidden = false; refreshStations();
  glide(POSE.hall(bayX(focus)), 1.6);
}
$('#walk-prev').addEventListener('click', () => walk(-1)); $('#walk-next').addEventListener('click', () => walk(1));

// ---------- title and story ----------
function openTitle() {
  cancelFlow(); mode = 'title'; L = null; view.build(null, 0); view.setBay(-1, progress.done); hideScreens(); $('#s-title').hidden = false;
  view.setPose(POSE.hall(VW / 2 + 500)); if (!reduceMotion) gsap.to(view.rig, { x: VW / 2 + 1300, duration: 26, ease: 'sine.inOut', yoyo: true, repeat: -1 });
}
function story() {
  cancelFlow(); mode = 'story'; L = null; hideScreens(); $('#s-story').hidden = false; if (story3d) story3d.stop();
  story3d = createStory3D({ renderer: view.renderer, tex: view.tex, root: $('#s-story'), speak, sound,
    onDone: () => { story3d = null; progress.story = true; save(); speak(''); const f = $('#flash'); gsap.fromTo(f, { opacity: 1 }, { opacity: 0, duration: 1.1 * M, delay: 0.1 }); view.setPose(POSE.beat(0)); enterChamber(1); } });
  size();
}
$('#btn-play').addEventListener('click', () => { sound.unlock(); sound.tap(); sendGameEvent('explorationActivityStarted', {}); if (!progress.story) story(); else openHall(); });
$('#btn-story').addEventListener('click', () => { sound.unlock(); sound.tap(); story(); });
$('#btn-back').addEventListener('click', () => { sound.tap(); openHall(bay); });
$('#btn-reset').addEventListener('click', () => { sound.tap(); if (!L) return; const id = L.id; cancelFlow(); bay = id - 1; L = prepare(LEVELS.find(l => l.id === id)); for (const b of L.boards) if (b.y0 != null) b.y = b.y0; if (L.slot) L.blocks = []; if (L.kind === 'shadow') L.solveX = (L.screen.x - L.want * L.puppet.x) / (1 - L.want); stepI = 0; pane = null; moved = new Set(); sel = null; lastLit = new Set(); view.build(L, bay); view.setPane(null); view.setBay(bay, progress.done); startPlay(); });
$('#btn-angles').addEventListener('click', () => { sound.tap(); poke(); showAngles = !showAngles; $('#btn-angles').setAttribute('aria-pressed', showAngles); });
$('#btn-hall-back').addEventListener('click', () => { sound.tap(); openTitle(); });
const mute = $('#btn-mute');
function setMute(m) { progress.mute = m; sound.on = !m; mute.setAttribute('aria-pressed', m); mute.setAttribute('aria-label', m ? 'Sound on' : 'Sound off'); mute.classList.toggle('off', m); if (m) speak(''); save(); }
mute.addEventListener('click', () => { sound.unlock(); setMute(!progress.mute); if (!progress.mute) sound.tap(); });
setMute(!!progress.mute);

new ResizeObserver(size).observe(stage);
view.load({ ...IMG }).then(() => {
  view.buildHall(); buildStations(); size(); $('#splash').remove(); openTitle(); requestAnimationFrame(frame);
});
window.__mm = { gsap, trace, refresh() { dirty = true; }, enterChamber, startPlay, openHall, openTitle, win: s => win(s || {}), get mode() { return mode; }, get L() { return L; }, get T() { return T; }, progress, view };
