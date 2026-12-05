// Two-page story hook. Characters stand on the ground line; speech bubbles sit above the speaker.
import { IMG } from './assets.js';

export const STORY = [
  { bg: 'courtyard', place: 'Gangtok monastery · dawn',
    lines: [['karma', 'Tomorrow is Losar. Lama-la wants the old prayer hall bright for the morning prayers.'],
            ['pema', 'But that hall is dark. It has just one small window, high up!']] },
  { bg: 'dark', place: 'The old prayer hall',
    lines: [['karma', 'We can’t move the sun. But with these brass mirrors, we can guide its light.'],
            ['pema', 'Then let’s send that sunbeam to every corner!']] },
];

// Sprite sheets: frames laid out in a grid, stepped with a timer.
function animate(el, sheet, fps = 8) {
  if (!sheet) return () => {}; let f = 0, alive = true;
  el.style.backgroundImage = `url(${sheet.url})`; el.style.backgroundSize = `${sheet.cols * 100}% ${sheet.rows * 100}%`; el.style.aspectRatio = `${sheet.fw} / ${sheet.fh}`;
  const step = () => { if (!alive) return; const c = f % sheet.cols, r = Math.floor(f / sheet.cols); el.style.backgroundPosition = `${sheet.cols > 1 ? c / (sheet.cols - 1) * 100 : 0}% ${sheet.rows > 1 ? r / (sheet.rows - 1) * 100 : 0}%`; f = (f + 1) % sheet.frames; setTimeout(step, 1000 / fps); };
  step(); return () => { alive = false; };
}
export const SHEETS = {
  pema: { url: IMG.pema_sheet, cols: 4, rows: 2, frames: 8, fw: 164, fh: 280 },
  karma: IMG.karma_sheet ? { url: IMG.karma_sheet, cols: IMG.karma_cols || 4, rows: IMG.karma_rows || 2, frames: IMG.karma_frames || 8, fw: IMG.karma_fw || 160, fh: IMG.karma_fh || 300 } : null,
};

export function playStory(root, { speak, sound, onDone, onPage }) {
  let page = 0, line = 0, stops = [], timer = 0;
  root.innerHTML = `
    <div class="st-bg"></div><div class="st-beam"></div>
    <div class="st-chars"><div class="st-ch karma"><i class="st-shadow"></i><div class="st-sp"></div></div><div class="st-ch pema"><i class="st-shadow"></i><div class="st-sp"></div></div></div>
    <div class="st-bubble" hidden><b></b><p></p></div>
    <div class="st-bar"><span class="st-place"></span><span class="st-dots"><i></i><i></i></span><button class="chip st-skip">Skip</button><button class="btn primary st-next">Next ›</button></div>`;
  const $ = s => root.querySelector(s);
  const karmaSp = $('.karma .st-sp'), pemaSp = $('.pema .st-sp');
  stops.push(animate(pemaSp, SHEETS.pema, 8));
  if (SHEETS.karma) stops.push(animate(karmaSp, SHEETS.karma, 8)); else { karmaSp.style.backgroundImage = `url(${IMG.karma})`; karmaSp.style.backgroundSize = 'contain'; karmaSp.style.aspectRatio = '187 / 520'; karmaSp.classList.add('still'); }
  function showPage() {
    const P = STORY[page]; root.dataset.page = page; line = 0;
    $('.st-bg').style.backgroundImage = `url(${P.bg === 'courtyard' ? (IMG.courtyard || IMG.hall) : IMG.hall})`;
    $('.st-place').textContent = P.place; root.querySelectorAll('.st-dots i').forEach((d, i) => d.classList.toggle('on', i <= page));
    root.classList.remove('enter'); void root.offsetWidth; root.classList.add('enter');
    if (P.bg === 'dark') sound.tone(392, 2, 'sine', 0.06);
    onPage && onPage(page);
    showLine();
  }
  function showLine() {
    const [who, text] = STORY[page].lines[line], b = $('.st-bubble');
    b.hidden = false; b.dataset.who = who; b.querySelector('b').textContent = who === 'karma' ? 'Karma' : 'Pema'; b.querySelector('p').textContent = text;
    b.classList.remove('in'); void b.offsetWidth; b.classList.add('in');
    root.querySelectorAll('.st-ch').forEach(c => c.classList.toggle('talk', c.classList.contains(who)));
    speak(text); clearTimeout(timer); timer = setTimeout(next, Math.max(3600, text.split(' ').length * 380));
  }
  function next() {
    clearTimeout(timer); const P = STORY[page];
    if (line < P.lines.length - 1) { line++; showLine(); return; }
    if (page < STORY.length - 1) { page++; showPage(); return; }
    finish();
  }
  function finish() { clearTimeout(timer); stops.forEach(s => s()); onDone(); }
  $('.st-next').addEventListener('click', () => { sound.tap(); next(); });
  $('.st-skip').addEventListener('click', () => { sound.tap(); finish(); });
  showPage();
}
