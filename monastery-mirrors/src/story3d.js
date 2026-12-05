// The story hook, staged in 3D with Three.js and timed with GSAP.
// A dark hall; a sunbeam slices in; dust swirls; the camera pushes in; Karma and Pema walk into the light;
// a brass mirror rises into the beam and throws light onto the mural. Then we fly into the window: the game begins.
import * as THREE from '../vendor/three.min.js';
import { gsap } from '../vendor/gsap.min.js';
import { IMG, SHEETS } from './assets.js';

const LINES = [
  ['karma', 'Tomorrow is Losar. Lama-la wants this old hall bright for the morning prayers.'],
  ['pema', 'But it’s so dark in here. There’s just one small window, high up!'],
  ['karma', 'Look, Lama-la’s melong: a polished brass mirror. Watch what happens when I turn it into the sunbeam.'],
  ['pema', 'The light jumped onto the wall! Can we light every room like that?'],
];

function glowTex() { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d'); const r = g.createRadialGradient(32, 32, 0, 32, 32, 32); r.addColorStop(0, 'rgba(255,255,255,1)'); r.addColorStop(0.3, 'rgba(255,255,255,.4)'); r.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = r; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); }

export function createStory3D({ renderer, tex, root, speak, sound, onDone }) {
  const scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(32, 16 / 9, 10, 5000);
  const look = new THREE.Vector3(0, 0, 0); cam.position.set(0, 80, 1700); cam.lookAt(look);
  const PW = 1960, PH = 1102, PZ = -520; // painted hall, a little larger than the view so the camera can move
  // Hall plate: dark, lit only where light reaches (window glow, the floor spot, the mural spot).
  const plateMat = new THREE.ShaderMaterial({
    uniforms: { uMap: { value: tex.hall }, uAmb: { value: 0 }, uSpots: { value: [new THREE.Vector3(0.09, 0.735, 0.0), new THREE.Vector3(0.45, 0.12, 0.0), new THREE.Vector3(0.63, 0.57, 0.0)] }, uFade: { value: 0 } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `uniform sampler2D uMap; uniform float uAmb; uniform vec3 uSpots[3]; uniform float uFade; varying vec2 vUv;
      void main(){ vec3 c = texture2D(uMap, vUv).rgb; float l = dot(c, vec3(.3,.59,.11)); vec3 dark = mix(c, vec3(l), .6) * vec3(.06,.065,.1);
        float a = uAmb; for (int i = 0; i < 3; i++) { vec2 d = (vUv - uSpots[i].xy) * vec2(1.78, 1.0); a += uSpots[i].z * exp(-dot(d, d) * 34.0); }
        a = clamp(a, 0.0, 1.0); gl_FragColor = vec4(mix(dark, c, a) * uFade, 1.0);
        #include <colorspace_fragment>
      }`,
  });
  const plate = new THREE.Mesh(new THREE.PlaneGeometry(PW, PH), plateMat); plate.position.set(0, 40, PZ); scene.add(plate);
  const winPos = new THREE.Vector3((0.09 - 0.5) * PW, 40 + (0.5 - 0.264) * PH, PZ + 2);
  // Volumetric sunbeam: an open cone, bright in the middle, soft at the edges (fresnel), additive.
  const beamMat = new THREE.ShaderMaterial({
    uniforms: { uI: { value: 0 }, uT: { value: 0 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: 'varying float vF; varying float vY; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vec3 n = normalize(normalMatrix * normal); vF = abs(dot(n, normalize(-mv.xyz))); vY = uv.y; gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform float uI; uniform float uT; varying float vF; varying float vY; void main(){ float a = pow(vF, 2.2) * uI * (0.35 + 0.65 * vY) * (0.92 + 0.08 * sin(uT * 2.0 + vY * 9.0)); gl_FragColor = vec4(vec3(1.0, 0.9, 0.7) * a, 1.0); }',
  });
  const floorPt = new THREE.Vector3(-120, -236, 40);
  const beamLen = winPos.distanceTo(floorPt);
  const beamGeo = new THREE.CylinderGeometry(26, 120, beamLen, 40, 1, true); beamGeo.translate(0, -beamLen / 2, 0); // top at the window
  const beam = new THREE.Mesh(beamGeo, beamMat); beam.position.copy(winPos);
  beam.quaternion.setFromUnitVectors(new THREE.Vector3(0, -1, 0), floorPt.clone().sub(winPos).normalize()); beam.scale.set(1, 0.001, 1); scene.add(beam);
  // Dust in the beam.
  const N = 260, pos = new Float32Array(N * 3), seeds = new Float32Array(N);
  for (let i = 0; i < N; i++) { seeds[i] = Math.random(); }
  const dustGeo = new THREE.BufferGeometry(); dustGeo.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const dustMat = new THREE.PointsMaterial({ size: 5, map: glowTex(), color: 0xffe9c4, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 });
  const dust = new THREE.Points(dustGeo, dustMat); dust.frustumCulled = false; scene.add(dust);
  // Floor spot where the beam lands.
  const spot = new THREE.Mesh(new THREE.CircleGeometry(150, 40), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xffe2a8, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 }));
  spot.rotation.x = -Math.PI / 2; spot.scale.set(1.6, 1, 1); spot.position.copy(floorPt).setY(-238); scene.add(spot);
  // Characters: painted sprites standing on the floor line, each with a contact shadow.
  const FLOOR = -238;
  function person(t, h, x, z, frames) {
    const g = new THREE.Group(), w = frames ? h * frames.fw / frames.fh : h * t.image.width / t.image.height;
    const map = frames ? t.clone() : t; if (frames) { map.repeat.set(1 / frames.cols, 1 / frames.rows); map.offset.set(0, 1 - 1 / frames.rows); map.needsUpdate = true; }
    const body = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false, color: 0x8a8a9a })); body.geometry.translate(0, h / 2, 0); body.renderOrder = 3;
    if (frames && frames.flip) body.scale.x = -1;
    // Contact shadow sits on the floor *behind* the body in draw order, so it never covers the feet.
    const shadow = new THREE.Mesh(new THREE.CircleGeometry(w * 0.4, 32), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.5, depthWrite: false, depthTest: false })); shadow.rotation.x = -Math.PI / 2; shadow.scale.set(1, 0.22, 1); shadow.position.set(0, 0, -6); shadow.renderOrder = 1;
    g.add(shadow, body); g.position.set(x, FLOOR, z); scene.add(g); return { g, body, map, frames, f: 0, ft: 0, h };
  }
  // Both characters face each other: Karma on the left looks right, Pema on the right looks left.
  const karma = tex.karma_anim ? person(tex.karma_anim, 300, -150, 60, { ...SHEETS.karma, flip: SHEETS.karma.facing === 'left' }) : null;
  const pema = tex.pema_anim ? person(tex.pema_anim, 282, 130, 90, { ...SHEETS.pema, flip: SHEETS.pema.facing === 'right' }) : null;
  // Lama-la's melong: a brass mirror on a wooden stand, standing in the room from the start (dim, in the dark),
  // right where the sunbeam passes. On Karma's line he turns to it and swings it into the beam.
  const MEL = new THREE.Vector3(-286, FLOOR, -96), DISC_H = 130;
  const mirror = new THREE.Group(), disc = new THREE.Group(); let glint;
  { const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d');
    g.fillStyle = '#3b220a'; g.beginPath(); g.arc(128, 128, 127, 0, 7); g.fill();
    const r = g.createRadialGradient(96, 84, 6, 128, 128, 116); r.addColorStop(0, '#fffbea'); r.addColorStop(0.4, '#f0cd74'); r.addColorStop(0.85, '#b47d24'); r.addColorStop(1, '#7a5014');
    g.fillStyle = r; g.beginPath(); g.arc(128, 128, 112, 0, 7); g.fill();
    g.strokeStyle = 'rgba(255,255,255,.6)'; g.lineCap = 'round'; g.lineWidth = 10; g.beginPath(); g.moveTo(70, 104); g.lineTo(110, 62); g.stroke(); g.lineWidth = 6; g.beginPath(); g.moveTo(80, 136); g.lineTo(136, 78); g.stroke();
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
    disc.add(new THREE.Mesh(new THREE.CircleGeometry(48, 48), new THREE.MeshBasicMaterial({ map: t, transparent: true, color: 0x8a8a9a, side: THREE.DoubleSide })));
    glint = new THREE.Mesh(new THREE.PlaneGeometry(150, 150), new THREE.MeshBasicMaterial({ map: glowTex(), color: 0xfff2cc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0 })); glint.position.z = 4; disc.add(glint); }
  { const pole = new THREE.Mesh(new THREE.PlaneGeometry(10, DISC_H), new THREE.MeshBasicMaterial({ color: 0x5a1814 })); pole.position.y = DISC_H / 2; mirror.add(pole);
    if (tex.mstand) { const im = tex.mstand.image, h = 56, base = new THREE.Mesh(new THREE.PlaneGeometry(h * im.width / im.height, h), new THREE.MeshBasicMaterial({ map: tex.mstand, transparent: true, color: 0x8a8a9a })); base.position.y = h / 2 - 4; base.position.z = 1; mirror.add(base); mirror.userData.base = base; }
    const sh = new THREE.Mesh(new THREE.CircleGeometry(50, 24), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.45, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.scale.set(1, 0.25, 1); mirror.add(sh); }
  disc.position.y = DISC_H; disc.rotation.y = 1.25; mirror.add(disc); mirror.position.copy(MEL); scene.add(mirror);
  const bounceMat = beamMat.clone(); bounceMat.uniforms = { uI: { value: 0 }, uT: { value: 0 } };
  const bounceTo = new THREE.Vector3(260, 120, PZ + 6);
  let bounce = null;

  // ---------- HTML layer: title card, speech bubble, bar ----------
  root.innerHTML = `
    <div class="s3-title"><p>Dawn, the day before Losar</p><h2>The old prayer hall</h2></div>
    <div class="st-bubble" hidden><b></b><p></p></div>
    <div class="st-bar"><span class="st-place">Gangtok monastery</span><span class="st-dots"><i></i><i></i></span><button class="chip st-skip">Skip</button><button class="btn primary st-next" disabled>Next ›</button></div>
    <div class="s3-flash"></div>`;
  const $ = s => root.querySelector(s), bubble = $('.st-bubble');
  let line = -1, alive = true, t = 0, tl = null, speaking = null;
  const people = { karma, pema };

  function headScreen(p) { const v = new THREE.Vector3(p.g.position.x, p.g.position.y + p.h + 30, p.g.position.z).project(cam); return { x: (v.x + 1) / 2 * 100, y: (1 - v.y) / 2 * 100 }; }
  function showLine(i) {
    line = i; const [who, text] = LINES[i]; speaking = people[who];
    bubble.hidden = false; bubble.dataset.who = who; bubble.querySelector('b').textContent = who === 'karma' ? 'Karma' : 'Pema'; bubble.querySelector('p').textContent = text;
    bubble.classList.remove('in'); void bubble.offsetWidth; bubble.classList.add('in'); speak(text);
    root.querySelectorAll('.st-dots i').forEach((d, k) => d.classList.toggle('on', k <= (i >= 2 ? 1 : 0)));
    // The camera leans gently towards whoever speaks.
    gsap.to(cam.position, { x: speaking.g.position.x * 0.35, y: i === 1 ? 40 : 10, z: 980 - i * 30, duration: 2.2, ease: 'power2.inOut' });
    gsap.to(look, { x: speaking.g.position.x * 0.5, y: i === 1 ? 70 : -20, duration: 2.2, ease: 'power2.inOut' });
    gsap.fromTo(speaking.body.scale, { y: 0.97 }, { y: 1, duration: 0.5, ease: 'back.out(3)' });
    if (i === 2) mirrorTurn(); if (i === 3) gsap.to(karma.body.scale, { x: 1, duration: 0.2 }); if (i === 3) gsap.to(plateMat.uniforms.uAmb, { value: 0.22, duration: 2 });
    $('.st-next').disabled = false;
  }
  function mirrorTurn() {
    // Karma turns to the mirror, the mirror swings into the beam and flashes.
    gsap.to(karma.body.scale, { x: -1, duration: 0.2 });
    gsap.to(disc.rotation, { y: -0.35, duration: 1.4, delay: 0.5, ease: 'power2.inOut' }); gsap.to(glint.material, { opacity: 1, duration: 0.4, delay: 1.5, yoyo: true, repeat: 1 });
    // The reflected beam: from the mirror up to the mural, which lights up.
    setTimeout(() => {
      const from = new THREE.Vector3(MEL.x, MEL.y + DISC_H, MEL.z + 4), len = from.distanceTo(bounceTo), g = new THREE.CylinderGeometry(20, 60, len, 32, 1, true); g.translate(0, len / 2, 0);
      bounce = new THREE.Mesh(g, bounceMat); bounce.position.copy(from); bounce.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), bounceTo.clone().sub(from).normalize()); bounce.scale.y = 0.001; scene.add(bounce);
      gsap.to(bounce.scale, { y: 1, duration: 0.9, ease: 'power2.out' }); gsap.to(bounceMat.uniforms.uI, { value: 0.8, duration: 0.6 });
      gsap.to(plateMat.uniforms.uSpots.value[2], { z: 1.4, duration: 1.4, delay: 0.5 }); sound.chime(2);
    }, 1500);
  }
  function next() {
    if (line < LINES.length - 1) { showLine(line + 1); return; }
    // Fly into the light, flash, start the game.
    $('.st-next').disabled = true; bubble.hidden = true; sound.win();
    gsap.to(cam.position, { x: winPos.x * 0.6, y: winPos.y * 0.6, z: 400, duration: 1.4, ease: 'power3.in' }); gsap.to(look, { x: winPos.x, y: winPos.y, duration: 1.2 });
    gsap.to($('.s3-flash'), { opacity: 1, duration: 0.5, delay: 1.0, onComplete: finish });
  }
  function finish() { if (!alive) return; alive = false; tl && tl.kill(); speak(''); onDone(); }
  $('.st-next').addEventListener('click', () => { sound.tap(); next(); });
  $('.st-skip').addEventListener('click', () => { sound.tap(); finish(); });

  // ---------- the opening ----------
  tl = gsap.timeline();
  tl.to(plateMat.uniforms.uFade, { value: 1, duration: 1.2 }, 0.2)
    .fromTo($('.s3-title'), { opacity: 0, y: 20 }, { opacity: 1, y: 0, duration: 1 }, 0.4)
    .add(() => sound.tone(196, 3, 'sine', 0.07), 0.4)
    .to(beam.scale, { y: 1, duration: 1.4, ease: 'power3.out' }, 1.6)
    .to(beamMat.uniforms.uI, { value: 1, duration: 1.2 }, 1.6)
    .add(() => sound.chime(0), 1.7)
    .to(plateMat.uniforms.uSpots.value[0], { z: 1.3, duration: 1.2 }, 1.7)
    .to(plateMat.uniforms.uSpots.value[1], { z: 1.1, duration: 1.4 }, 2.4)
    .to(spot.material, { opacity: 0.9, duration: 1.2 }, 2.4)
    .to(dustMat, { opacity: 0.9, duration: 1.5 }, 2.2)
    .to(cam.position, { x: 0, y: 10, z: 1000, duration: 3.6, ease: 'power2.inOut' }, 2.0)
    .to($('.s3-title'), { opacity: 0, y: -10, duration: 0.8 }, 4.6)
    .fromTo(karma.g.position, { x: -1400 }, { x: -150, duration: 2.2, ease: 'power2.out' }, 4.4)
    .fromTo(pema.g.position, { x: 1400 }, { x: 130, duration: 2.2, ease: 'power2.out' }, 4.7)
    .to([karma.body.material.color, pema.body.material.color, disc.children[0].material.color, ...(mirror.userData.base ? [mirror.userData.base.material.color] : [])], { r: 1, g: 1, b: 1, duration: 1.6 }, 5.2)
    .add(() => showLine(0), 6.9);
  karma.g.position.x = -1400; pema.g.position.x = 1400;

  return {
    frame(dt) {
      if (!alive) return; t += dt; beamMat.uniforms.uT.value = t; bounceMat.uniforms.uT.value = t;
      // Walk bob while moving, breathing when still; Pema's sprite sheet animates.
      for (const p of [karma, pema]) { const moving = Math.abs(p.g.position.x - (p === karma ? -150 : 130)) > 4 && Math.abs(p.g.position.x) < 1300; p.body.position.y = moving ? Math.abs(Math.sin(t * 9)) * 8 : 0; }
      for (const p of [karma, pema]) { const F = p.frames; if (!F) continue; p.ft += dt; const talking = speaking === p; if (p.ft > 1 / (talking ? 10 : 6)) { p.ft = 0; p.f = (p.f + 1) % F.frames; p.map.offset.set((p.f % F.cols) / F.cols, 1 - (Math.floor(p.f / F.cols) + 1) / F.rows); } }
      // Dust: slow swirl inside the beam's cone.
      const dir = floorPt.clone().sub(winPos);
      for (let i = 0; i < N; i++) { const s = seeds[i], u = (s * 7.3 + t * 0.02 * (0.5 + s)) % 1, r = (20 + 90 * u) * Math.sqrt(((s * 13.7) % 1)), a = s * 40 + t * (0.2 + s * 0.3);
        pos[i * 3] = winPos.x + dir.x * u + Math.cos(a) * r; pos[i * 3 + 1] = winPos.y + dir.y * u + Math.sin(a * 1.3) * r * 0.6; pos[i * 3 + 2] = winPos.z + dir.z * u + Math.sin(a) * r; }
      dustGeo.attributes.position.needsUpdate = true;
      cam.lookAt(look);
      if (!bubble.hidden && speaking) { const h = headScreen(speaking); bubble.style.left = `clamp(2%, calc(${h.x.toFixed(2)}% - 19%), 60%)`; bubble.style.top = `max(4%, calc(${h.y.toFixed(2)}% - 30%))`; }
      renderer.render(scene, cam);
    },
    resize(w, h) { cam.aspect = w / h; cam.updateProjectionMatrix(); },
    stop() { alive = false; tl && tl.kill(); },
  };
}
