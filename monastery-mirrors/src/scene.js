// The prayer hall in 3D. Seven bays stand side by side along one long wall; each bay is a chamber with its own
// high window (the light source). Virtual units per bay: 1600 x 900, y down (world y = -y), bay i starts at x = i * 1600.
//  - the camera is a perspective camera that always looks straight at the wall, so the flat optics plane (z = 0)
//    maps to the screen by a simple scale + offset: the 2D overlay guides and touch input stay exact while the
//    camera glides between bays, pulls back for the hall walk, or leans in for an explanation
//  - each bay wall is a painted plate: dark until light falls on it; when a chamber is solved its mural glows back
//  - beams are additive quads; a soft beam (silk, rough board) widens as it travels; spots where beams land
//  - shadow play uses a real point light at the butter lamp and a real shadow map on the cloth
//  - bloom (Three.js post-processing, vendored) gives bright light a soft halo
import * as THREE from '../vendor/three.min.js';
import { EffectComposer, RenderPass, UnrealBloomPass, OutputPass } from '../vendor/three.min.js';
import { rad } from './optics.js';
import { SHEETS } from './assets.js';

export const VW = 1600, VH = 900, BAYS = 7;
const FOV = 30, TAN = Math.tan(FOV * Math.PI / 360), D = (VH / 2) / TAN; // D: camera distance that frames one bay exactly
const WALL_Z = -60, WALL_S = (D - WALL_Z) / D, FLOOR_Y = VH / 2 + VH / 2 * WALL_S + 1;
const KID_Z = 120, FLOOR = 820;
const P = (x, y, z = 0) => new THREE.Vector3(x, -y, z);
// Camera poses (world position; the camera always looks along -z).
export const POSE = {
  play: i => ({ x: i * VW + VW / 2, y: -VH / 2, z: D }),
  beat: i => ({ x: i * VW + VW / 2, y: -560, z: D * 0.86 }),
  hall: x => ({ x, y: -500, z: D * 1.3 }),
  // Lean in on a point of bay i, but never so far that the view leaves the bay.
  focus: (i, x, y, zoom) => { const hw = VW / 2 / zoom, hh = VH / 2 / zoom; return { x: i * VW + Math.max(hw, Math.min(VW - hw, x)), y: -Math.max(hh, Math.min(VH - hh, y)), z: D / zoom }; },
};
export const HALL_X = [VW / 2, (BAYS - 1) * VW + VW / 2];

function radialTex(stops, size = 128) {
  const c = document.createElement('canvas'); c.width = c.height = size; const g = c.getContext('2d');
  const gr = g.createRadialGradient(size / 2, size / 2, 0, size / 2, size / 2, size / 2); stops.forEach(([o, col]) => gr.addColorStop(o, col)); g.fillStyle = gr; g.fillRect(0, 0, size, size);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Matcaps: a painted sphere that gives metal and glass their look with no lights in the scene.
function matcap(base, hi, lo) {
  const s = 256, c = document.createElement('canvas'); c.width = c.height = s; const g = c.getContext('2d');
  let gr = g.createRadialGradient(s * 0.36, s * 0.32, s * 0.02, s * 0.5, s * 0.5, s * 0.5); gr.addColorStop(0, hi); gr.addColorStop(0.45, base); gr.addColorStop(1, lo);
  g.fillStyle = gr; g.beginPath(); g.arc(s / 2, s / 2, s / 2, 0, 7); g.fill();
  gr = g.createRadialGradient(s * 0.7, s * 0.75, 0, s * 0.7, s * 0.75, s * 0.25); gr.addColorStop(0, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, s, s);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
// Free a subtree's GPU resources (geometries, materials, canvas textures made for it).
function dispose(obj) {
  obj.traverse(o => { if (o.geometry && !o.geometry.userData.shared) o.geometry.dispose(); const ms = o.material ? [].concat(o.material) : [];
    for (const m of ms) { if (m.userData.shared) continue; for (const k of ['map', 'alphaMap']) if (m[k] && m[k].userData.own) m[k].dispose(); m.dispose(); } });
}
const own = t => { t.userData.own = true; return t; };

const BEAM_VS = 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }';
// A beam quad: bright core + soft glow. Soft beams (through silk, off a rough board) start narrow and spread out.
const BEAM_FS = `uniform vec3 uCol; uniform float uI; uniform float uSoft; uniform float uStart; varying vec2 vUv;
  void main(){ float w = mix(uStart, 1.0, smoothstep(0.0, 0.7, vUv.x)); float d = abs(vUv.y - 0.5) * 2.0 / w;
    float glow = exp(-d * d * 3.0) * 0.16; float core = exp(-d * d * (uSoft > 0.5 ? 6.0 : 90.0));
    float ends = smoothstep(0.0, 0.02, vUv.x) * smoothstep(1.0, 0.985, vUv.x);
    vec3 c = mix(uCol, vec3(1.0), core * (uSoft > 0.5 ? 0.0 : 0.65));
    vec3 o = c * (glow + core * (uSoft > 0.5 ? 0.18 : 0.95)) * uI * ends;
    gl_FragColor = vec4(sRGBTransferEOTF(vec4(o, 1.0)).rgb, 1.0);
    #include <colorspace_fragment>
  }`;
const WALL_FS = `uniform sampler2D uCalm; uniform sampler2D uMural; uniform sampler2D uLight; uniform float uGlow; uniform float uDone; varying vec2 vUv;
  void main(){ vec3 lit = mix(texture2D(uCalm, vUv).rgb, texture2D(uMural, vUv).rgb, uDone); float l = dot(lit, vec3(0.3, 0.59, 0.11));
    vec3 dark = mix(lit, vec3(l), 0.45) * vec3(0.17, 0.165, 0.2) + vec3(0.004, 0.006, 0.014);
    float a = clamp(texture2D(uLight, vUv).a + uGlow, 0.0, 1.0); a = smoothstep(0.0, 1.0, a);
    gl_FragColor = vec4(mix(dark, lit * (0.9 + 0.1 * a), a), 1.0);
    #include <colorspace_fragment>
  }`;

export class HallView {
  constructor(host, overlay) {
    this.host = host; this.ov = overlay; this.octx = overlay.getContext('2d');
    const r = this.renderer = new THREE.WebGLRenderer({ antialias: true, alpha: false, powerPreference: 'high-performance' });
    r.setClearColor(0x120d0a); r.shadowMap.enabled = true; r.shadowMap.type = THREE.PCFSoftShadowMap; host.prepend(r.domElement); r.domElement.className = 'gl';
    this.scene = new THREE.Scene();
    this.cam = new THREE.PerspectiveCamera(FOV, VW / VH, 10, 9000);
    this.rig = { ...POSE.hall(VW / 2) };
    this.loader = new THREE.TextureLoader(); this.tex = {};
    this.glowTex = radialTex([[0, 'rgba(255,255,255,1)'], [0.25, 'rgba(255,255,255,.45)'], [1, 'rgba(255,255,255,0)']]); this.glowTex.userData.shared = true;
    this.gold = matcap('#d8a23c', '#fff3c4', '#5a3508'); this.glass = matcap('#bfe3f5', '#ffffff', '#3f6d86'); this.bronze = matcap('#7a4a18', '#d9a860', '#2a1606');
    const blank = document.createElement('canvas'); blank.width = blank.height = 2; this.blank = new THREE.CanvasTexture(blank);
    // Lightmap for the active bay: drawn in 2D (cheap), sampled by that bay's wall shader.
    this.lm = document.createElement('canvas'); this.lm.width = 400; this.lm.height = 225; this.lmTex = new THREE.CanvasTexture(this.lm);
    this.bayI = 0; this.L = null; this.glow = 0; this.time = 0; this.lift = new Map(); this.grabbed = null;
    this.world = new THREE.Group(); this.scene.add(this.world);
    this.bay = new THREE.Group(); this.scene.add(this.bay);              // the active chamber: props + beams + dust
    this.layer = new THREE.Group(); this.bay.add(this.layer);
    this.beamLayer = new THREE.Group(); this.bay.add(this.beamLayer);
    this.beamGeo = new THREE.PlaneGeometry(1, 1); this.beamGeo.translate(0.5, 0, 0); this.beamGeo.userData.shared = true;
    this.glowGeo = new THREE.PlaneGeometry(1, 1); this.glowGeo.userData.shared = true;
    this.beamPool = []; this.glowPool = [];
    // Dust in the sunlight.
    const N = 140; this.dust = { n: N, p: new Float32Array(N * 3), v: [], life: new Float32Array(N) };
    const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.BufferAttribute(this.dust.p, 3));
    this.dustPts = new THREE.Points(dg, new THREE.PointsMaterial({ size: 4, sizeAttenuation: false, map: this.glowTex, color: 0xffeccc, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, opacity: 0.85 }));
    this.dustPts.frustumCulled = false; this.bay.add(this.dustPts);
    // Post-processing: render -> bloom -> output. Phones with few cores skip bloom.
    this.composer = new EffectComposer(r);
    this.composer.addPass(new RenderPass(this.scene, this.cam));
    this.bloom = new UnrealBloomPass(new THREE.Vector2(VW / 2, VH / 2), 0.42, 0.3, 0.86); this.composer.addPass(this.bloom);
    this.composer.addPass(new OutputPass());
    this.bloomOn = !(navigator.hardwareConcurrency && navigator.hardwareConcurrency < 4) && !/lowfx/.test(location.search);
  }
  load(urls) { return Promise.all(Object.entries(urls).map(([k, u]) => new Promise(res => this.loader.load(u, t => { t.colorSpace = THREE.SRGBColorSpace; this.tex[k] = t; res(); }, undefined, () => res())))); }
  size(w, h, dpr) {
    this.renderer.setPixelRatio(dpr); this.renderer.setSize(w, h, false); this.composer.setPixelRatio(dpr); this.composer.setSize(w, h);
    this.ov.width = Math.round(w * dpr); this.ov.height = Math.round(h * dpr); this.cssW = w; this.cssH = h; this.dpr = dpr; this.cam.aspect = w / h; this.cam.updateProjectionMatrix();
  }

  // ---------- the hall: seven bay walls, a floor, window light, kids ----------
  buildHall() {
    this.walls = [];
    for (let i = 0; i < BAYS; i++) {
      const mat = new THREE.ShaderMaterial({ uniforms: { uCalm: { value: this.tex.hall_calm }, uMural: { value: this.tex.hall || this.tex.hall_calm }, uLight: { value: this.blank }, uGlow: { value: 0 }, uDone: { value: 0 } },
        vertexShader: BEAM_VS, fragmentShader: WALL_FS, depthWrite: false });
      const m = new THREE.Mesh(new THREE.PlaneGeometry(VW, VH), mat); m.scale.setScalar(WALL_S); m.position.set(i * VW + VW / 2, -VH / 2, WALL_Z); m.renderOrder = -100 + i;
      // The window is a real light source even when its chamber is asleep.
      const win = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xffe6b8, transparent: true, opacity: 0.32, depthWrite: false, blending: THREE.AdditiveBlending }));
      win.scale.setScalar(300); win.position.set(i * VW + 175, -250, WALL_Z + 4);
      // A warm pool on the floor once the bay is lit.
      const pool = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, color: 0xffcf8a, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending }));
      pool.rotation.x = -Math.PI / 2; pool.scale.set(1500, 520, 1); pool.position.set(i * VW + VW / 2, -FLOOR_Y + 1, 200);
      this.world.add(m, win, pool); this.walls.push({ mesh: m, mat, win, pool });
    }
    // Floor: dark planks running towards the camera (seen only when the camera pulls back to walk the hall).
    const c = document.createElement('canvas'); c.width = 256; c.height = 512; const g = c.getContext('2d');
    const gr = g.createLinearGradient(0, 0, 0, 512); gr.addColorStop(0, '#3a221c'); gr.addColorStop(0.35, '#22130d'); gr.addColorStop(1, '#100a07'); g.fillStyle = gr; g.fillRect(0, 0, 256, 512);
    g.strokeStyle = 'rgba(0,0,0,.35)'; g.lineWidth = 3; for (let x = 0; x < 256; x += 32) { g.beginPath(); g.moveTo(x, 0); g.lineTo(x, 512); g.stroke(); }
    const ft = new THREE.CanvasTexture(c); ft.colorSpace = THREE.SRGBColorSpace; ft.wrapS = 1000; ft.repeat.set(60, 1); // 1000 = RepeatWrapping
    const floor = new THREE.Mesh(new THREE.PlaneGeometry(VW * BAYS + 6000, 2400), new THREE.MeshBasicMaterial({ map: ft }));
    floor.rotation.x = -Math.PI / 2; floor.position.set(VW * BAYS / 2, -FLOOR_Y, WALL_Z + 1200); floor.renderOrder = -200; floor.material.depthWrite = false; this.world.add(floor);
    // A dark backdrop behind everything, so no pixel is ever left empty (the bloom pass treats empty pixels badly).
    const back = new THREE.Mesh(new THREE.PlaneGeometry(VW * BAYS + 12000, 9000), new THREE.MeshBasicMaterial({ color: 0x120d0a, depthWrite: false })); back.position.set(VW * BAYS / 2, -VH / 2, WALL_Z - 40); back.renderOrder = -300; this.world.add(back);
    // Karma and Pema: painted sprite sheets standing on the floor line in front of the props.
    this.kids = { karma: this.kid('karma', 410), pema: this.kid('pema', 390) };
  }
  kid(k, h) {
    const t = this.tex[k + '_anim'], F = SHEETS[k]; if (!t) return null;
    const g = new THREE.Group(), w = h * F.fw / F.fh, map = t.clone(); map.repeat.set(1 / F.cols, 1 / F.rows); map.offset.set(0, 1 - 1 / F.rows); map.needsUpdate = true;
    const body = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map, transparent: true, depthWrite: false })); body.geometry.translate(0, h / 2, 0); body.renderOrder = 5;
    if (F.facing !== (k === 'karma' ? 'right' : 'left')) body.scale.x = -1; // Karma (left) faces right, Pema (right) faces left
    // Contact shadow on the floor, drawn before the body so it never covers the feet.
    const sh = new THREE.Mesh(new THREE.CircleGeometry(w * 0.4, 32), new THREE.MeshBasicMaterial({ color: 0, transparent: true, opacity: 0.5, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.scale.set(1, 0.22, 1); sh.renderOrder = 4;
    g.add(sh, body); g.visible = false; this.world.add(g); return { g, body, map, F, f: k === 'pema' ? 5 : 0, ft: 0, h, talking: false };
  }
  // Put a kid at a local x of bay i (feet on the floor line).
  kidAt(who, i, x) { const k = this.kids[who]; if (!k) return; k.g.visible = true; k.g.position.set(i * VW + x, -FLOOR, KID_Z); }
  kidHead(who) { const k = this.kids[who]; if (!k) return null; return this.project(k.g.position.x, k.g.position.y + k.h + 20, KID_Z); }
  setBay(i, done) { // done: map chamber id -> true
    for (let b = 0; b < BAYS; b++) { const w = this.walls[b], d = !!done[b + 1]; w.mat.uniforms.uDone.value = d || (this.L && b === i && this.L.mural) ? 1 : 0; w.mat.uniforms.uGlow.value = d && !(this.L && b === i) ? 0.82 : 0; w.pool.material.opacity = d ? 0.35 : 0; w.mat.uniforms.uLight.value = this.L && b === i ? this.lmTex : this.blank;
      w.mesh.renderOrder = -100 + b + (d ? 10 : 0) + (this.L && b === i ? 20 : 0); } // lit bays overlap dark ones at the seams
  }

  // ---------- camera ----------
  setPose(p) { Object.assign(this.rig, p); }
  // Screen mapping for points on the active bay's optics plane (z = 0), in CSS px.
  get k() { return (this.cssH / 2) / (TAN * this.rig.z); }
  toScreen(x, y) { const k = this.k; return { x: this.cssW / 2 + (this.bayI * VW + x - this.rig.x) * k, y: this.cssH / 2 + (y + this.rig.y) * k }; }
  toLocal(px, py) { const k = this.k; return { x: (px - this.cssW / 2) / k + this.rig.x - this.bayI * VW, y: (py - this.cssH / 2) / k - this.rig.y }; }
  project(x, y, z = 0) { const v = new THREE.Vector3(x, y, z).project(this.cam); return { x: (v.x + 1) / 2 * this.cssW, y: (1 - v.y) / 2 * this.cssH, on: v.z < 1 && Math.abs(v.x) < 1.2 }; }

  // ---------- props ----------
  sprite(key, x, by, h, z = 0, anchor = 'bottom') {
    const t = this.tex[key]; if (!t) return null; const w = h * t.image.width / t.image.height;
    const g = new THREE.PlaneGeometry(w, h); if (anchor === 'bottom') g.translate(0, h / 2, 0);
    const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); m.position.copy(P(x, by, z)); this.layer.add(m); return m;
  }
  glowSprite(x, y, size, color = 0xffffff, op = 1, z = 5) {
    const m = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, color, transparent: true, opacity: op, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending }));
    m.scale.setScalar(size); m.position.copy(P(x, y, z)); this.layer.add(m); return m;
  }
  clear() { for (const o of [...this.layer.children]) { this.layer.remove(o); dispose(o); } if (this.lamp) { this.lamp = null; } }
  build(L, i) {
    this.clear(); this.L = L; this.bayI = i; this.bay.position.x = i * VW; this.lift.clear(); this.grabbed = null;
    this.mirrorObjs = new Map(); this.crystals = []; this.boardObjs = new Map(); this.prismObjs = []; this.paneObj = null; this.lampObj = null; this.glow = 0;
    for (const p of this.beamPool) p.visible = false; for (const p of this.glowPool) p.visible = false; this.sunBeams = []; this.dust.life.fill(0);
    if (!L) return;
    for (const m of L.mirrors) this.addMirror(m);
    for (const b of L.boards) {
      const g = new THREE.Group(), t = this.tex.board;
      if (t) { const h = b.h + 16, s = new THREE.Mesh(new THREE.PlaneGeometry(96, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false })); s.position.set(0, 8, 0); g.add(s); }
      const hole = new THREE.Mesh(new THREE.PlaneGeometry(30, b.gap - 8), new THREE.MeshBasicMaterial({ map: own(radialTex([[0, 'rgba(12,8,6,1)'], [0.7, 'rgba(18,10,6,1)'], [0.86, 'rgba(242,190,90,1)'], [1, 'rgba(242,190,90,0)']])), transparent: true, depthWrite: false }));
      hole.position.set(0, -b.hole, 3); g.add(hole); this.layer.add(g); this.boardObjs.set(b, g); this.lift.set(b, { o: g, v: 1 });
    }
    for (const p of L.prisms) this.addPrism(p);
    for (const t of L.targets) if (!t.mural) this.addCrystal(t);
    for (const b of L.blocks || []) if (b.look === 'curtain') this.addCurtain(b);
    if (L.kind === 'shadow') this.addShadowPlay(L);
    this.place();
  }
  addMirror(m) {
    const g = new THREE.Group();
    const pole = new THREE.Mesh(new THREE.PlaneGeometry(12, 1), new THREE.MeshBasicMaterial({ color: 0x9a1d1a })); pole.geometry.translate(0, -0.5, 0); g.add(pole);
    const stand = this.sprite('mstand', 0, 0, 62, -1); if (stand) { this.layer.remove(stand); g.add(stand); }
    const disc = new THREE.Group(); g.add(disc);
    if (m.rough) {
      const c = document.createElement('canvas'); c.width = 256; c.height = 32; const x = c.getContext('2d'); x.fillStyle = '#ece5d4'; x.fillRect(0, 0, 256, 32);
      for (let i = 0; i < 260; i++) { x.fillStyle = `rgba(120,100,80,${Math.random() * 0.25})`; x.fillRect(Math.random() * 256, Math.random() * 32, 2 + Math.random() * 4, 2); }
      x.strokeStyle = '#6b4a2e'; x.lineWidth = 4; x.strokeRect(2, 2, 252, 28); const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
      disc.add(new THREE.Mesh(new THREE.PlaneGeometry(m.len, 20), new THREE.MeshBasicMaterial({ map: t })));
    } else {
      // A polished brass disc, turned a little towards us so its face catches the light.
      const face = new THREE.Mesh(new THREE.CylinderGeometry(m.len / 2, m.len / 2, 6, 48), new THREE.MeshMatcapMaterial({ matcap: this.gold }));
      const rim = new THREE.Mesh(new THREE.CylinderGeometry(m.len / 2 + 5, m.len / 2 + 5, 4, 48), new THREE.MeshMatcapMaterial({ matcap: this.bronze }));
      rim.position.y = -3; const tilt = new THREE.Group(); tilt.add(rim, face); tilt.rotation.x = rad(24); disc.add(tilt);
    }
    const hub = new THREE.Mesh(new THREE.CylinderGeometry(7, 7, 4, 20), new THREE.MeshMatcapMaterial({ matcap: this.gold })); hub.rotation.x = Math.PI / 2; hub.position.z = 12; g.add(hub);
    this.layer.add(g); this.mirrorObjs.set(m, { g, pole, stand, disc }); this.lift.set(m, { o: disc, v: 1 });
  }
  addCrystal(t) {
    const col = new THREE.Color(t.col || '#d8f1ff');
    const mesh = new THREE.Mesh(new THREE.OctahedronGeometry(t.r * 0.95, 0), new THREE.MeshMatcapMaterial({ matcap: this.glass, color: col, transparent: true, opacity: 0.92 }));
    mesh.scale.set(0.78, 1.35, 0.78); mesh.position.copy(P(t.x, t.y, 20));
    const cord = new THREE.Mesh(new THREE.PlaneGeometry(2, 70), new THREE.MeshBasicMaterial({ color: 0xb02b22 })); cord.position.copy(P(t.x, t.y - t.r * 1.3 - 35, 19));
    const glow = this.glowSprite(t.x, t.y, t.r * 9, col, 0, 21);
    this.layer.add(mesh, cord); this.crystals.push({ t, mesh, glow, on: 0 });
  }
  addPrism(p) {
    const geo = new THREE.CylinderGeometry(p.r, p.r, 60, 3); geo.rotateX(Math.PI / 2); geo.rotateZ(Math.PI);
    const mesh = new THREE.Mesh(geo, new THREE.MeshMatcapMaterial({ matcap: this.glass, color: 0xeaf8ff, transparent: true, opacity: 0.7, depthWrite: false }));
    mesh.rotation.y = 0.35; mesh.position.copy(P(p.x, p.y, 10));
    const edges = new THREE.LineSegments(new THREE.EdgesGeometry(mesh.geometry), new THREE.LineBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.7 }));
    mesh.add(edges); this.layer.add(mesh); this.prismObjs.push({ p, mesh });
  }
  addCurtain(b) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 512; const x = c.getContext('2d');
    const g = x.createLinearGradient(0, 0, 64, 0); g.addColorStop(0, '#4a1314'); g.addColorStop(0.3, '#8f2622'); g.addColorStop(0.55, '#6e1c1a'); g.addColorStop(0.8, '#9b2d26'); g.addColorStop(1, '#3f1011'); x.fillStyle = g; x.fillRect(0, 0, 64, 512);
    x.fillStyle = 'rgba(242,163,58,.8)'; for (let y = 40; y < 512; y += 90) x.fillRect(0, y, 64, 6);
    const t = own(new THREE.CanvasTexture(c)); t.colorSpace = THREE.SRGBColorSpace;
    const m = new THREE.Mesh(new THREE.PlaneGeometry(b.w + 30, b.h), new THREE.MeshBasicMaterial({ map: t })); m.position.copy(P(b.x, b.y, 4)); this.layer.add(m);
  }
  // Shadow play: a real point light at the flame, a hidden caster with the yak's outline facing the lamp, and a
  // cloth turned towards us that receives the shadow. The shadow's size comes from the geometry itself.
  addShadowPlay(L) {
    this.lampObj = this.sprite('lamp', L.lamp.x, L.lamp.y + 26, 110, 6); this.lift.set(L.lamp, { o: this.lampObj, v: 1 });
    this.flame = this.glowSprite(L.lamp.x, L.lamp.y - 64, 200, 0xffb45a, 0.9, 7);
    const fc = document.createElement('canvas'); fc.width = 64; fc.height = 96; const fx = fc.getContext('2d'); const fg = fx.createLinearGradient(0, 0, 0, 96); fg.addColorStop(0, '#fff7d6'); fg.addColorStop(0.5, '#ffc04a'); fg.addColorStop(1, '#e8641c'); fx.fillStyle = fg;
    fx.beginPath(); fx.moveTo(32, 4); fx.bezierCurveTo(56, 44, 54, 80, 32, 92); fx.bezierCurveTo(10, 80, 8, 44, 32, 4); fx.fill(); const ft = own(new THREE.CanvasTexture(fc)); ft.colorSpace = THREE.SRGBColorSpace;
    this.flameCore = new THREE.Mesh(new THREE.PlaneGeometry(20, 32), new THREE.MeshBasicMaterial({ map: ft, transparent: true, depthWrite: false })); this.layer.add(this.flameCore);
    const pu = L.puppet; const stick = new THREE.Mesh(new THREE.PlaneGeometry(6, FLOOR - pu.bot), new THREE.MeshBasicMaterial({ color: 0x6b3d22 })); stick.position.copy(P(pu.x, (FLOOR + pu.bot) / 2, 3)); this.layer.add(stick);
    const yak = this.sprite('yak', pu.x, pu.bot, pu.bot - pu.top, 4);
    if (yak && this.tex.yak) { // invisible caster: same outline, turned to face the lamp
      const h = pu.bot - pu.top, w = h * this.tex.yak.image.width / this.tex.yak.image.height;
      const cast = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: this.tex.yak, alphaTest: 0.5, colorWrite: false, depthWrite: false, side: THREE.DoubleSide }));
      cast.rotation.y = Math.PI / 2; cast.position.copy(P(pu.x, (pu.top + pu.bot) / 2, 0)); cast.castShadow = true; this.layer.add(cast);
    }
    const sc = L.screen, ch = sc.bot - sc.top, mid = (sc.top + sc.bot) / 2;
    const cloth = new THREE.Group(); cloth.position.copy(P(sc.x, mid, 0)); cloth.rotation.y = -1.05;
    const sheet = new THREE.Mesh(new THREE.PlaneGeometry(320, ch), new THREE.MeshLambertMaterial({ color: 0xf3ead8, side: THREE.DoubleSide })); sheet.receiveShadow = true; cloth.add(sheet);
    const frame = new THREE.MeshBasicMaterial({ color: 0x5a2d1c });
    for (const sx of [-164, 164]) { const post = new THREE.Mesh(new THREE.PlaneGeometry(10, ch + 40), frame); post.position.set(sx, -10, 1); cloth.add(post); }
    // The goal: two dashed lines on the cloth where the shadow's top and bottom must reach.
    const fl = L.lamp.y - 64, wt = fl + (L.puppet.top - fl) * L.want, wb = fl + (L.puppet.bot - fl) * L.want;
    const dash = new THREE.LineDashedMaterial({ color: 0xf2a33a, dashSize: 14, gapSize: 10 });
    for (const y of [wt, wb]) { const ln = new THREE.Line(new THREE.BufferGeometry().setFromPoints([new THREE.Vector3(-150, mid - y, 2), new THREE.Vector3(150, mid - y, 2)]), dash); ln.computeLineDistances(); cloth.add(ln); }
    this.layer.add(cloth);
    const shelf = new THREE.Mesh(new THREE.PlaneGeometry(L.lamp.max - L.lamp.min + 160, 6), new THREE.MeshBasicMaterial({ color: 0x5a3a1a })); shelf.position.copy(P((L.lamp.min + L.lamp.max) / 2, L.lamp.y + 30, 1)); this.layer.add(shelf);
    // Three.js lighting divides diffuse by π, hence the numbers. The shadow camera must reach the cloth (~1000 units away).
    const light = this.lampLight = new THREE.PointLight(0xffd39a, 3.4, 0, 0); light.castShadow = true; light.shadow.mapSize.set(512, 512); light.shadow.bias = -0.002; light.shadow.radius = 3; light.shadow.camera.near = 5; light.shadow.camera.far = 4000;
    this.layer.add(light, new THREE.AmbientLight(0xfff0dd, 0.5));
  }
  // Panes (chamber 2): the one in the frame.
  setPane(b) {
    if (this.paneObj) { this.layer.remove(this.paneObj); dispose(this.paneObj); this.paneObj = null; }
    if (b) { const s = this.sprite('pane_' + b.look, b.x, b.y + b.h / 2 + 10, b.h + 40, 8); if (s) { s.material.opacity = b.mat === 'glass' ? 0.8 : 1; this.paneObj = s; } }
  }
  // Move everything to the current state of the chamber.
  place() {
    const L = this.L; if (!L) return;
    for (const [m, o] of this.mirrorObjs) { o.g.position.copy(P(m.x, m.y, 10)); o.disc.rotation.z = -rad(m.ang); o.pole.scale.y = 812 - m.y; if (o.stand) o.stand.position.set(0, -(836 - m.y), -1); }
    for (const [b, g] of this.boardObjs) g.position.copy(P(b.x, b.y, 2));
    if (L.kind === 'shadow') { const lp = L.lamp; if (this.lampObj) this.lampObj.position.copy(P(lp.x, lp.y + 26, 6)); this.flame.position.copy(P(lp.x, lp.y - 64, 7)); this.flameCore.position.copy(P(lp.x, lp.y - 64 - 6, 8)); this.lampLight.position.copy(P(lp.x, lp.y - 64, 0)); }
  }
  // Picked-up things lift a little towards you.
  grab(obj) { this.grabbed = obj; }

  // ---------- light ----------
  beamMesh(i) {
    if (!this.beamPool[i]) { const m = new THREE.Mesh(this.beamGeo, new THREE.ShaderMaterial({ uniforms: { uCol: { value: new THREE.Color() }, uI: { value: 1 }, uSoft: { value: 0 }, uStart: { value: 1 } }, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending, vertexShader: BEAM_VS, fragmentShader: BEAM_FS })); this.beamLayer.add(m); this.beamPool[i] = m; }
    const m = this.beamPool[i]; m.visible = true; return m;
  }
  glowMesh(i) {
    if (!this.glowPool[i]) { const m = new THREE.Mesh(this.glowGeo, new THREE.MeshBasicMaterial({ map: this.glowTex, transparent: true, depthWrite: false, depthTest: false, blending: THREE.AdditiveBlending })); this.beamLayer.add(m); this.glowPool[i] = m; }
    const m = this.glowPool[i]; m.visible = true; return m;
  }
  // opts.depth: show only beams up to this many bounces (prediction hides what happens after the mirror);
  // opts.reveal: show light only up to this distance from the window (the beam travelling out).
  setLight(T, litIds, sg, opts = {}) {
    const L = this.L, maxD = opts.depth == null ? Infinity : opts.depth, rev = opts.reveal == null ? Infinity : opts.reveal;
    const vis = [];
    for (const b of T.beams) { if (b.depth > maxD) continue; const len = Math.hypot(b.x2 - b.x1, b.y2 - b.y1), show = Math.min(len, rev - b.d0); if (show <= 1) continue;
      const f = show / len; vis.push({ ...b, x2: b.x1 + (b.x2 - b.x1) * f, y2: b.y1 + (b.y2 - b.y1) * f, full: f > 0.999 }); }
    let n = 0, g = 0;
    for (const b of vis) {
      const dx = b.x2 - b.x1, dy = b.y2 - b.y1, len = Math.hypot(dx, dy); if (len < 2) continue;
      const m = this.beamMesh(n++), u = m.material.uniforms; u.uCol.value.set(b.name === 'white' ? '#ffe4b0' : b.col); u.uI.value = Math.min(1, b.I) * (b.soft ? 0.9 : 1); u.uSoft.value = b.soft ? 1 : 0; u.uStart.value = b.soft ? 0.3 : 1;
      m.position.copy(P(b.x1, b.y1, 30)); m.rotation.z = -Math.atan2(dy, dx); m.scale.set(len, (b.soft ? 70 : 46) * (b.w || 1), 1);
    }
    const glowAt = (x, y, s, col, op, z = 40) => { const m = this.glowMesh(g++); m.material.color.set(col); m.material.opacity = op; m.scale.setScalar(s); m.position.copy(P(x, y, z)); };
    for (const b of vis) if (b.full) {
      if (b.end === 'mirror') glowAt(b.x2, b.y2, 70, 0xfff4d8, 0.8 * b.I);
      // Where light lands: a small sharp spot for a clear beam, a wide faint wash for scattered light.
      else if (b.end === 'opaque' || b.end === 'none') b.soft ? glowAt(b.x2, b.y2, 260, 0xffe2b0, 0.22 * Math.min(1, b.I * 6)) : glowAt(b.x2, b.y2, 90, b.name === 'white' ? 0xfff0cc : b.col, 0.85 * b.I);
    }
    for (const s of L.sources || []) glowAt(s.x, s.y, 120, 0xfff0cc, 0.7);
    for (let i = n; i < this.beamPool.length; i++) this.beamPool[i].visible = false;
    for (let i = g; i < this.glowPool.length; i++) this.glowPool[i].visible = false;
    for (const c of this.crystals) c.target = litIds.has(c.t.id) ? 1 : 0;
    this.sunBeams = vis.filter(b => !b.soft && b.I > 0.3 && b.name === 'white');
    this.drawLightmap(vis, litIds, sg);
  }
  drawLightmap(vis, litIds, sg) {
    const c = this.lm.getContext('2d'), k = 400 / VW, L = this.L; c.setTransform(1, 0, 0, 1, 0, 0); c.globalCompositeOperation = 'source-over'; c.clearRect(0, 0, 400, 225); c.setTransform(k, 0, 0, k, 0, 0); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round';
    const blob = (x, y, r, a) => { const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, `rgba(255,255,255,${a})`); g.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = g; c.beginPath(); c.arc(x, y, r, 0, 7); c.fill(); };
    if (sg) { // shadow play: the lamp lights the room, the puppet blocks a wedge
      blob(sg.fl.x, sg.fl.y, 900, 0.95);
      c.globalCompositeOperation = 'destination-out'; c.fillStyle = 'rgba(0,0,0,.85)'; c.beginPath(); c.moveTo(L.puppet.x, L.puppet.top); c.lineTo(L.screen.x + 40, sg.top); c.lineTo(L.screen.x + 40, sg.bot); c.lineTo(L.puppet.x, L.puppet.bot); c.closePath(); c.fill();
    } else {
      for (const s of L.sources || []) blob(s.x, s.y, 380, 0.55);
      for (const b of vis) { const a = Math.min(1, b.I) * (b.soft ? 0.55 : 1); for (const [w, al] of [[150, 0.1], [80, 0.16], [34, 0.3]]) { c.strokeStyle = `rgba(255,255,255,${al * a})`; c.lineWidth = w * (b.w || 1) * (b.soft ? 1.6 : 1); c.beginPath(); c.moveTo(b.x1, b.y1); c.lineTo(b.x2, b.y2); c.stroke(); } }
      for (const b of vis) if (b.full && b.end !== 'none' && b.end !== 'edge') blob(b.x2, b.y2, b.soft ? 260 : 140, b.soft ? 0.25 : 0.5 * b.I);
      for (const t of L.targets) if (litIds.has(t.id)) blob(t.x, t.y, t.mural ? 320 : 220, 0.75);
    }
    this.lmTex.needsUpdate = true;
  }
  // ---------- per frame ----------
  frame(dt, guides) {
    this.time += dt; const L = this.L;
    this.cam.position.set(this.rig.x, this.rig.y, this.rig.z);
    if (L) {
      const w = this.walls[this.bayI]; if (w) w.mat.uniforms.uGlow.value = this.glow;
      for (const c of this.crystals) { c.on += ((c.target || 0) - c.on) * Math.min(1, dt * 5); c.mesh.rotation.y += dt * (0.4 + c.on * 1.6); c.glow.material.opacity = c.on * (0.7 + 0.15 * Math.sin(this.time * 4)); c.mesh.material.opacity = 0.85 + c.on * 0.15; }
      if (L.kind === 'shadow' && this.flame) { const fk = 1 + Math.sin(this.time * 13) * 0.05 + Math.sin(this.time * 7.3) * 0.05; this.flame.scale.setScalar(200 * fk); this.flameCore.scale.set(1, fk, 1); this.lampLight.intensity = 3.4 * (0.97 + 0.03 * fk); }
      for (const [obj, s] of this.lift) { const t = this.grabbed === obj ? 1.08 : 1; s.v += (t - s.v) * Math.min(1, dt * 14); s.o.scale.setScalar(s.v); }
    }
    // Kids: sprite-sheet frames (faster while talking), a little bob while walking.
    for (const k of Object.values(this.kids || {})) { if (!k || !k.g.visible) continue; k.ft += dt; if (k.ft > 1 / (k.talking ? 10 : 6)) { k.ft = 0; k.f = (k.f + 1) % k.F.frames; k.map.offset.set((k.f % k.F.cols) / k.F.cols, 1 - (Math.floor(k.f / k.F.cols) + 1) / k.F.rows); }
      k.body.position.y = k.walking ? Math.abs(Math.sin(this.time * 9)) * 8 : 0; }
    this.stepDust(dt);
    if (this.bloomOn) this.composer.render(dt); else this.renderer.render(this.scene, this.cam);
    const o = this.octx, k = this.k, d = this.dpr, s = this.toScreen(0, 0); o.setTransform(1, 0, 0, 1, 0, 0); o.clearRect(0, 0, this.ov.width, this.ov.height);
    o.setTransform(d * k, 0, 0, d * k, d * s.x, d * s.y);
    guides && guides(o, k);
  }
  stepDust(dt) {
    const D2 = this.dust, bs = this.sunBeams || [];
    for (let i = 0; i < D2.n; i++) {
      D2.life[i] -= dt;
      if (D2.life[i] <= 0) { if (!bs.length) { D2.p[i * 3 + 1] = 99999; continue; } const b = bs[(Math.random() * bs.length) | 0], u = Math.random(), off = (Math.random() - 0.5) * 32, nx = -(b.y2 - b.y1), ny = b.x2 - b.x1, l = Math.hypot(nx, ny) || 1;
        D2.p[i * 3] = b.x1 + (b.x2 - b.x1) * u + nx / l * off; D2.p[i * 3 + 1] = -(b.y1 + (b.y2 - b.y1) * u + ny / l * off); D2.p[i * 3 + 2] = 35; D2.v[i] = [(Math.random() - 0.5) * 6, 2 + Math.random() * 5]; D2.life[i] = 2 + Math.random() * 3; }
      else { D2.p[i * 3] += D2.v[i][0] * dt; D2.p[i * 3 + 1] += D2.v[i][1] * dt; }
    }
    this.dustPts.geometry.attributes.position.needsUpdate = true;
  }
}
