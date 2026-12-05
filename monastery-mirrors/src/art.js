// Painted art: ChatGPT prayer-hall plate and Ludo props (WebP). Faces for the dialogue line.
import hall from './img/hall.webp';
import fProud from './img/face_proud.webp';
import fThink from './img/face_thinking.webp';
import fWorry from './img/face_worried.webp';
import karma from './img/karma_face.webp';
const extra = import.meta.glob('./img/props/*.webp', { eager: true, import: 'default' });
const P = {}; for (const [k, v] of Object.entries(extra)) P[k.split('/').pop().replace('.webp', '')] = v;
export const ART = { hall, ...P };
export const FACE = { proud: fProud, thinking: fThink, worried: fWorry, karma: P.karma_face || karma };
