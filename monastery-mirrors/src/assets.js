// Every image the game loads. `new URL(..., import.meta.url)` works both when the files are served
// as they are (no build) and in the bundled single-file build.
export const IMG = {
  hall: new URL('./img/hall.webp', import.meta.url).href, hall_calm: new URL('./img/hall_calm.webp', import.meta.url).href, courtyard: new URL('./img/courtyard.webp', import.meta.url).href,
  hand: new URL('./img/props/hand_a.webp', import.meta.url).href,
  karma_anim: new URL('./img/props/karma_talk.webp', import.meta.url).href, pema_anim: new URL('./img/props/pema_talk.webp', import.meta.url).href,
  board: new URL('./img/props/board.webp', import.meta.url).href, lamp: new URL('./img/props/lamp.webp', import.meta.url).href, mstand: new URL('./img/props/mstand.webp', import.meta.url).href, prism: new URL('./img/props/prism.webp', import.meta.url).href, yak: new URL('./img/props/yak.webp', import.meta.url).href,
  pane_glass: new URL('./img/props/pane_glass.webp', import.meta.url).href, pane_silk: new URL('./img/props/pane_silk.webp', import.meta.url).href, pane_wood: new URL('./img/props/pane_wood.webp', import.meta.url).href,
};
export const FACE = { proud: new URL('./img/face_proud.webp', import.meta.url).href, thinking: new URL('./img/face_thinking.webp', import.meta.url).href, worried: new URL('./img/face_worried.webp', import.meta.url).href, karma: new URL('./img/props/karma_face.webp', import.meta.url).href };

// Character animation sheets (cols x rows grid of frames; `facing` = which way the drawing looks).
export const SHEETS = {
  karma: { cols: 8, rows: 2, frames: 16, fw: 144, fh: 340, facing: 'right' },
  pema: { cols: 8, rows: 2, frames: 16, fw: 162, fh: 320, facing: 'left' },
};
