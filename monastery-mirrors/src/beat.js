// Story beats: before every chamber, Karma and Pema walk into the bay and set up a real problem in everyday words
// (no science words yet). It happens inside the 3D hall, in front of the chamber's real props, so there is no cut:
// when they finish, the camera rises to the puzzle. The science names come later, in the explanation.
import { gsap } from '../vendor/gsap.min.js';

// who, line, [cue: 'prop' = point out the props]
export const BEATS = {
  1: { place: 'Prayer hall · Losar eve', label: 'Lama-la’s three painted boards', lines: [
    ['karma', 'Every Losar morning, sunlight passes through the little holes in these three painted boards and touches the crystal.', 'prop'],
    ['pema', 'It’s a blessing for the new year! But today the light stops at the very first board.'],
    ['karma', 'We bumped the cords while cleaning. Lama-la says the boards only need sliding up or down.'],
    ['pema', 'Then let’s get the light all the way to the crystal!'],
  ] },
  2: { place: 'Lama-la’s reading window', label: 'Glass, silk khata or wood?', lines: [
    ['karma', 'The wind broke the pane in Lama-la’s reading window.'],
    ['pema', 'We could fill the frame with glass, your silk khata, or a wooden board.', 'prop'],
    ['karma', 'He wants bright light for prayers, soft light for reading, and darkness for his nap!'],
    ['pema', 'So we try each one, and watch the crystal.'],
  ] },
  3: { place: 'The hall · before the shadow show', label: 'Butter lamp, yak puppet, cloth', lines: [
    ['pema', 'Tonight is the Losar shadow show for the little ones!'],
    ['karma', 'Our yak puppet is tiny, but its shadow has to fill the whole cloth.', 'prop'],
    ['pema', 'We can’t make the puppet bigger… but we can move the butter lamp.'],
    ['karma', 'Closer or farther away? Let’s find out.'],
  ] },
  4: { place: 'The east chamber', label: 'A melong: a polished brass mirror', lines: [
    ['karma', 'This is a melong. It’s brass, polished so smooth you can see your face in it.', 'prop'],
    ['pema', 'The crystal hanging up high is still dark. The sunbeam goes nowhere near it.'],
    ['karma', 'A mirror can turn light. Let’s turn the melong and see where the light goes.'],
  ] },
  5: { place: 'The curtained shrine', label: 'Two mirrors, one heavy curtain', lines: [
    ['pema', 'The last crystal hides behind Lama-la’s heavy curtain. Light can’t get through cloth that thick.'],
    ['karma', 'And light never bends round a corner by itself.'],
    ['pema', 'But a mirror can turn it. What if two mirrors turn it twice?', 'prop'],
    ['karma', 'Down, then along, right under the curtain. Let’s try!'],
  ] },
  6: { place: 'The painters’ corner', label: 'Brass mirror and whitewashed board', lines: [
    ['karma', 'The painters left a whitewashed board next to the brass mirror.', 'prop'],
    ['pema', 'White is so bright. Will it throw light just like the mirror?'],
    ['karma', 'We need light on the crystal and on the dark corner of the mural under the window. Let’s test both.'],
  ] },
  7: { place: 'The great window', label: 'Lama-la’s glass crystal', lines: [
    ['karma', 'Every Losar, Lama-la hangs this glass crystal near the window.', 'prop'],
    ['pema', 'Grandma says it paints rainbows on the wall. But there’s no paint inside it!'],
    ['karma', 'So where do the colours come from? Let’s send it some sunlight and watch.'],
  ] },
};

const KX = { karma: 270, pema: 1330 }; // where they stand in the bay (local x)

// Plays one beat. `ui` holds the bubble, the bar (dots, Skip, Next) and the place card; the caller positions the
// bubble over the speaker each frame using `state.speaker`.
export function playBeat({ view, id, bay, ui, speak, sound, onDone, reduceMotion }) {
  const B = BEATS[id], state = { speaker: null, prop: { a: 0 }, label: B ? B.label : '' };
  if (!B) { onDone(); return { state, stop() {} }; }
  const M = reduceMotion ? 0.01 : 1, kids = view.kids, tweens = [];
  let line = -1, alive = true;
  ui.dots.innerHTML = B.lines.map(() => '<i></i>').join(''); ui.next.disabled = true; ui.bar.hidden = false;
  ui.card.querySelector('p').textContent = `Chamber ${id}`; ui.card.querySelector('h2').textContent = B.place; ui.card.hidden = false;
  // The two friends walk in from the edges of the bay.
  for (const [k, x] of Object.entries(KX)) { const kid = kids[k]; if (!kid) continue; view.kidAt(k, bay, x + (k === 'karma' ? -900 : 900)); kid.walking = true;
    tweens.push(gsap.to(kid.g.position, { x: bay * 1600 + x, duration: 1.5 * M, delay: (k === 'pema' ? 0.25 : 0) * M, ease: 'power2.out', onComplete: () => { kid.walking = false; } })); }
  tweens.push(gsap.fromTo(ui.card, { opacity: 0, y: 14 }, { opacity: 1, y: 0, duration: 0.6 }), gsap.to(ui.card, { opacity: 0, y: -10, duration: 0.5, delay: 1.9, onComplete: () => { ui.card.hidden = true; } }));
  const t0 = setTimeout(() => showLine(0), 1900 * M + 100);

  function showLine(i) {
    if (!alive) return; line = i; const [who, text, cue] = B.lines[i]; state.speaker = who;
    for (const [k, kid] of Object.entries(kids)) if (kid) kid.talking = k === who;
    const b = ui.bubble; b.hidden = false; b.dataset.who = who; b.querySelector('b').textContent = who === 'karma' ? 'Karma' : 'Pema'; b.querySelector('p').textContent = text;
    gsap.fromTo(b, { opacity: 0, scale: 0.96 }, { opacity: 1, scale: 1, duration: 0.35, ease: 'back.out(2)' });
    speak(text); ui.dots.querySelectorAll('i').forEach((d, k) => d.classList.toggle('on', k <= i));
    if (cue === 'prop' && !state.prop.shown) { state.prop.shown = true; sound.chime(1); tweens.push(gsap.to(state.prop, { a: 1, duration: 0.8 })); }
    ui.next.textContent = i === B.lines.length - 1 ? 'Let’s try ›' : 'Next ›'; ui.next.disabled = false;
  }
  function advance() { if (line < B.lines.length - 1) showLine(line + 1); else finish(); }
  function finish() {
    if (!alive) return; alive = false; clearTimeout(t0); speak(''); ui.bubble.hidden = true; ui.bar.hidden = true; ui.card.hidden = true; state.speaker = null;
    gsap.to(state.prop, { a: 0, duration: 0.4 });
    // They step aside and out of the puzzle.
    for (const [k, kid] of Object.entries(kids)) { if (!kid) continue; kid.talking = false; kid.walking = true; gsap.to(kid.g.position, { x: kid.g.position.x + (k === 'karma' ? -1100 : 1100), duration: 1.4 * M, ease: 'power2.in', onComplete: () => { kid.walking = false; kid.g.visible = false; } }); }
    onDone();
  }
  const onNext = () => { sound.tap(); advance(); }, onSkip = () => { sound.tap(); finish(); };
  ui.next.onclick = onNext; ui.skip.onclick = onSkip;
  return { state, stop() { alive = false; clearTimeout(t0); tweens.forEach(t => t.kill()); ui.bubble.hidden = true; ui.bar.hidden = true; ui.card.hidden = true; for (const kid of Object.values(kids)) if (kid) { gsap.killTweensOf(kid.g.position); kid.g.visible = false; kid.talking = kid.walking = false; } } };
}
