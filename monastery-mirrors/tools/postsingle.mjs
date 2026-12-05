// Single-file build: move the big inline module script from <head> to the end of <body>,
// so the loading splash (first bytes of <body>) paints before 2.8 MB of script is parsed.
import fs from 'fs';
const f = process.argv[2] || 'dist-artifact/index.html'; let s = fs.readFileSync(f, 'utf8');
const a = s.indexOf('<script type="module"'), b = s.indexOf('</script>', a) + 9;
if (a > 0 && a < s.indexOf('<body')) { const tag = s.slice(a, b); s = s.slice(0, a) + s.slice(b); s = s.replace('</body>', () => tag + '\n</body>'); fs.writeFileSync(f, s); console.log('moved script', (tag.length / 1e6).toFixed(2), 'MB'); }
