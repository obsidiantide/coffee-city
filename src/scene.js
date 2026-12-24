import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
const ease = (x, a, b) => smoothstep(x, a, b);
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;

/* ---------- generated textures ---------- */
function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}
const puff = (inner, outer) => canvasTex(128, 128, (g) => {
  const r = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  r.addColorStop(0, inner); r.addColorStop(1, outer); g.fillStyle = r; g.fillRect(0, 0, 128, 128);
});
const speckle = canvasTex(256, 256, (g, w, h) => {
  g.fillStyle = '#808080'; g.fillRect(0, 0, w, h);
  for (let i = 0; i < 2600; i++) { const v = 70 + rnd() * 120; g.fillStyle = `rgba(${v},${v},${v},.55)`;
    g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 2.6, 0, 7); g.fill(); }
});
const crema = canvasTex(512, 512, (g) => {
  g.fillStyle = '#6b3512'; g.fillRect(0, 0, 512, 512);
  const r = g.createRadialGradient(256, 256, 20, 256, 256, 256);
  r.addColorStop(0, '#b97c3f'); r.addColorStop(.75, '#8a4c1f'); r.addColorStop(1, '#4a230b'); g.fillStyle = r; g.fillRect(0, 0, 512, 512);
  g.strokeStyle = '#f3dcae'; g.lineCap = 'round';                       // latte-art fern, after the logo's leaves
  g.lineWidth = 9; g.beginPath(); g.moveTo(256, 420); g.lineTo(256, 110); g.stroke();
  for (let i = 0; i < 9; i++) { const y = 390 - i * 32, s = 118 - i * 11;
    for (const d of [-1, 1]) { g.lineWidth = 17 - i; g.beginPath(); g.moveTo(256, y); g.quadraticCurveTo(256 + d * s * .7, y + 6, 256 + d * s, y - 46); g.stroke(); } }
});

/* ---------- procedural fern frond ---------- */
function frondGeometry() {
  const pos = [];
  const tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const spine = (t) => [t * 3.2, Math.sin(t * 2.2) * .55, Math.sin(t * 3) * .12];
  for (let i = 1; i < 19; i++) {
    const t = i / 20, p = spine(t), q = spine(t + .02), ang = Math.atan2(q[1] - p[1], q[0] - p[0]);
    const len = .85 * Math.sin(Math.PI * (t * .82 + .12)), wid = .13 * (1 - t * .5);
    for (const d of [-1, 1]) {
      const a = ang + d * 1.05, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux;
      const at = (l, w, z) => [p[0] + ux * len * l + nx * wid * w, p[1] + uy * len * l + ny * wid * w, p[2] + z];
      const ring = [p, at(.25, .9, .03), at(.6, .75, .02), at(1, 0, -.05), at(.6, -.75, .02), at(.25, -.9, .03)];
      const mid = at(.45, 0, .09);
      for (let k = 0; k < 6; k++) tri(mid, ring[k], ring[(k + 1) % 6]);
    }
  }
  for (let i = 0; i < 20; i++) { const a = spine(i / 20), b = spine((i + 1) / 20), w = .025 * (1 - i / 22);
    tri([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]]); tri([a[0], a[1] - w, a[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export async function createScene(canvas, models, mark, onStep = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, alpha: true, powerPreference: 'high-performance' });
  let ratio = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(ratio);
  renderer.toneMapping = THREE.NeutralToneMapping;
  renderer.toneMappingExposure = 1;
  const scene = new THREE.Scene();
  const camera = new THREE.PerspectiveCamera(30, 1.6, .1, 100); camera.position.z = 12;
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  scene.environmentIntensity = .55;
  const key = new THREE.DirectionalLight('#fff1d6', 2.1); key.position.set(-4, 6, 7); scene.add(key);
  const rim = new THREE.DirectionalLight('#9fd6a8', 1.1); rim.position.set(6, 2, -4); scene.add(rim);

  const loader = new GLTFLoader();
  const [bean, cupG, saucerG, markG, beanLo] = await Promise.all(['bean', 'cup', 'saucer', 'mark', 'beanlo'].map((n) => loader.loadAsync(models + n + '.glb').then((g) => (onStep(), g.scene))));
  const groups = Array.from({ length: 6 }, () => { const g = new THREE.Group(); g.visible = false; scene.add(g); return g; });
  const [g1, g2, g3, g4, g5, g6] = groups;
  const M = (o) => new THREE.MeshStandardMaterial(o);

  /* bean materials */
  const skin = new THREE.MeshPhysicalMaterial({ color: '#4a2410', roughness: .38, clearcoat: .35, clearcoatRoughness: .35, bumpMap: speckle, bumpScale: 1.4 });
  const flesh = M({ color: '#a06a3c', roughness: .75, bumpMap: speckle, bumpScale: 3 });
  const dressBean = (root, a, b) => root.traverse((o) => {
    if (!o.isMesh) return;
    const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2);
    for (let i = 0; i < p.count; i++) uv.set([p.getX(i) * .9 + p.getZ(i) * .5, p.getY(i) * .9 + p.getZ(i) * .5], i * 2);
    o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2));
    o.material = o.material.name === 'Cut' ? b : a;
  });
  dressBean(bean, skin, flesh);
  const makeBean = () => { const root = bean.clone(true), find = (n) => root.getObjectByName(n); return { root, l: find('BeanL'), r: find('BeanR') }; };

  /* mark */
  const makeMark = () => { const m = markG.clone(true); const wrap = new THREE.Group(); wrap.add(m); return wrap; };

  /* steam */
  const steamTex = puff('rgba(255,250,230,.55)', 'rgba(255,250,230,0)');
  const makeSteam = (n, spread, height, size) => {
    const g = new THREE.Group();
    for (let i = 0; i < n; i++) g.add(new THREE.Sprite(new THREE.SpriteMaterial({ map: steamTex, transparent: true, depthWrite: false })));
    g.userData.tick = (t, strength = 1) => g.children.forEach((s, i) => {
      const k = (t * .16 + i / n) % 1, lane = (i % 3) - 1;
      s.position.set(lane * spread + Math.sin(k * 7 + i) * .14 * k, k * height, .2);
      s.scale.set(size * (.35 + k), size * (.9 + k * 1.6), 1);
      s.material.opacity = Math.sin(Math.PI * k) * .5 * strength;
    });
    return g;
  };

  /* ferns for sections 1 and 6 */
  const frond = frondGeometry();
  const greens = ['#1f5c2e', '#2f7a3b', '#17462a', '#3d8a45'].map((c) => M({ color: c, roughness: .62, side: THREE.DoubleSide }));
  const ferns = (spots) => spots.map(([x, y, z, rot, s], i) => {
    const m = new THREE.Mesh(frond, greens[i % 4]); m.position.set(x, y, z); m.rotation.set((rnd() - .5) * .6, (rnd() - .5) * .5, rot); m.scale.setScalar(s);
    m.userData = { rot, x, y }; return m;
  });
  const ringSpots = [
    [-6.2, -3.4, -.6, .55, 1.15], [-6.4, -2.0, -1.6, .15, 1.2], [-5.0, -4.2, -.2, 1.15, 1.0], [-6.3, 1.6, -2, -.35, 1.05], [-5.8, 3.6, -1.2, -.8, 1.0],
    [6.2, -3.4, -.6, 2.6, 1.15], [6.5, -1.7, -1.8, 3.0, 1.25], [4.9, -4.3, -.2, 2.0, 1.0], [6.4, 1.8, -2, 3.45, 1.05], [5.7, 3.7, -1.2, 3.95, 1.0],
    [-3.6, -5.4, -1.4, 1.5, .9], [3.5, -5.4, -1.4, 1.75, .9]];
  const ferns1 = ferns(ringSpots); g1.add(...ferns1);

  /* 1: hero */
  const mark1 = makeMark(); g1.add(mark1);
  const steam1 = makeSteam(12, .28, 1.9, .42); g1.add(steam1);

  /* 2: bean opens */
  const bean2 = makeBean(); g2.add(bean2.root);
  const mark2 = makeMark(); g2.add(mark2);
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: puff('rgba(199,129,63,.55)', 'rgba(199,129,63,0)'), transparent: true, depthWrite: false })); halo.position.z = -1.5; g2.add(halo);

  /* 3: roast */
  const bean3 = makeBean(); g3.add(bean3.root);
  let loGeo; beanLo.traverse((o) => { if (o.isMesh) loGeo = o.geometry; });
  const satellites = Array.from({ length: 14 }, (_, i) => ({ a: (i / 14) * Math.PI * 2, r: 2.1 + rnd() * .7, y: (rnd() - .5) * 3.6, s: .14 + rnd() * .2, w: rnd() * 6 }));
  // the full-quality bean, instanced: 14 copies cost one draw call per part
  const flock = []; bean.traverse((o) => { if (o.isMesh) { const m = new THREE.InstancedMesh(o.geometry, o.material, satellites.length); m.frustumCulled = false; flock.push(m); g3.add(m); } });
  const dummy = new THREE.Object3D();
  const smoke = makeSteam(16, .5, 3.6, .9); smoke.position.set(-1.6, .2, -.5); g3.add(smoke);
  const roasts = ['#c2935a', '#7c4a22', '#24100a'].map((c) => new THREE.Color(c));

  /* 4: cup */
  const glaze = new THREE.MeshPhysicalMaterial({ color: '#f4e9c4', roughness: .2, clearcoat: .8, clearcoatRoughness: .15 });
  const inkMat = M({ color: '#6a3413', roughness: .35 });
  [cupG, saucerG].forEach((r) => r.traverse((o) => { if (o.isMesh) o.material = glaze; }));
  const decalTex = canvasTex(1024, 752, (c) => {
    c.fillStyle = '#6a3413';
    for (const poly of mark.brown) { c.beginPath(); poly.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](512 + x * 340, 376 - y * 340)); c.fill(); }
  });
  decalTex.anisotropy = 8;
  const decalGeo = new THREE.LatheGeometry([[.875, .36], [.915, .46], [.950, .57], [.974, .68], [.985, .80], [.997, .92], [1.006, 1.02]].map(([r, y]) => new THREE.Vector2(r + .006, y)), 48, -.47, .94);
  const decalMat = new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, roughness: .3, envMapIntensity: .6 });
  const makeCup = () => {
    const g = new THREE.Group(); g.add(cupG.clone(true));
    g.add(new THREE.Mesh(decalGeo, decalMat));
    const lip = new THREE.Mesh(new THREE.TorusGeometry(.985, .017, 8, 128), inkMat); lip.rotation.x = Math.PI / 2; lip.position.y = 1.253; g.add(lip);
    return g;
  };
  const set4 = new THREE.Group(); g4.add(set4);
  const cup4 = makeCup(), saucer4 = saucerG.clone(true); saucer4.position.y = .02; set4.add(saucer4, cup4);
  const inside = [[.15, .05], [.19, .58], [.36, .78], [.70, .895], [1.20, .945]];
  const radiusAt = (h) => { for (let i = 1; i < inside.length; i++) if (h <= inside[i][0]) { const [h0, r0] = inside[i - 1], [h1, r1] = inside[i]; return lerp(r0, r1, clamp((h - h0) / (h1 - h0), 0, 1)); } return .945; };
  const coffeeMat = M({ map: crema, roughness: .35, envMapIntensity: .5 });
  const lemonMat = M({ color: '#f2c53d', roughness: .08, emissive: '#6b4a00', emissiveIntensity: .25 });
  const liquid = new THREE.Mesh(new THREE.CircleGeometry(1, 96), coffeeMat); liquid.rotation.x = -Math.PI / 2; cup4.add(liquid);
  const extras = new THREE.Group(); cup4.add(extras);
  const ice = new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: .05, transparent: true, opacity: .55, clearcoat: 1 });
  for (let i = 0; i < 4; i++) { const c = new THREE.Mesh(new THREE.BoxGeometry(.3, .22, .3), ice); c.position.set(Math.cos(i * 1.7) * .42, .02, Math.sin(i * 1.7) * .42); c.rotation.set(rnd() * .4, rnd() * 3, rnd() * .4); extras.add(c); }
  const slice = new THREE.Group();
  const disc = new THREE.Mesh(new THREE.CylinderGeometry(.34, .34, .055, 48), M({ color: '#fbe88a', roughness: .3 }));
  const peel = new THREE.Mesh(new THREE.TorusGeometry(.34, .04, 10, 48), M({ color: '#f0b400', roughness: .4 })); peel.rotation.x = Math.PI / 2;
  slice.add(disc, peel);
  for (let i = 0; i < 8; i++) { const s = new THREE.Mesh(new THREE.BoxGeometry(.3, .062, .018), M({ color: '#fff8d8' })); s.rotation.y = i * Math.PI / 4; s.position.set(Math.cos(i * Math.PI / 4) * .15, 0, -Math.sin(i * Math.PI / 4) * .15); slice.add(s); }
  slice.position.set(.9, .14, .1); slice.rotation.set(1.0, -.3, .7); extras.add(slice);
  const stream = new THREE.Mesh(new THREE.CylinderGeometry(.05, .065, 1, 20, 1, true), M({ color: '#5b2b0d', roughness: .15 })); cup4.add(stream);
  const steam4 = makeSteam(10, .22, 1.7, .45); steam4.position.y = 1.35; set4.add(steam4);
  const donut = new THREE.Group();
  const dough = new THREE.Mesh(new THREE.TorusGeometry(.42, .2, 24, 64), M({ color: '#c98a43', roughness: .7, bumpMap: speckle, bumpScale: 1 }));
  const icing = new THREE.Mesh(new THREE.TorusGeometry(.42, .185, 24, 64), M({ color: '#4d2410', roughness: .25 })); icing.position.z = .055; icing.scale.z = .85;
  donut.add(dough, icing);
  for (let i = 0; i < 46; i++) { const a = rnd() * 6.28, r = .42 + (rnd() - .5) * .2, s = new THREE.Mesh(new THREE.CapsuleGeometry(.012, .06, 3, 6), M({ color: ['#fbf3d0', '#7bbf6a', '#e8a04c'][i % 3] })); s.position.set(Math.cos(a) * r, Math.sin(a) * r, .215); s.rotation.z = rnd() * 3; donut.add(s); }
  donut.rotation.x = -Math.PI / 2;
  const plate = saucerG.clone(true); plate.scale.setScalar(.62);
  const sweet = new THREE.Group(); donut.position.y = .24; sweet.add(plate, donut); sweet.position.set(1.95, 0, .7); set4.add(sweet);

  const shadowTex = puff('rgba(40,18,4,.5)', 'rgba(40,18,4,0)');
  const shadow = (w) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, w), new THREE.MeshBasicMaterial({ map: shadowTex, transparent: true, depthWrite: false })); m.rotation.x = -Math.PI / 2; m.position.y = -.12; return m; };
  set4.add(shadow(4.6));

  /* 5: the shop window */
  const shop = new THREE.Group(); g5.add(shop); shop.position.set(1.3, -.4, 0); shop.scale.setScalar(.9);
  const box = (w, h, d, mat, x, y, z, parent = shop) => { const m = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), mat); m.position.set(x, y, z); parent.add(m); return m; };
  const wood = M({ color: '#4a240e', roughness: .5 }), stone = M({ color: '#143320', roughness: .85 }), creamM = M({ color: '#f4e9c4', roughness: .6 }), leafM = M({ color: '#2f6b3a', roughness: .6 });
  const room = M({ color: '#20130b', roughness: 1, emissive: '#ffb45c', emissiveIntensity: .1 });
  box(5.4, 3.5, .1, room, 0, 0, -1.3);
  box(.75, 4.6, .5, stone, -3.05, .25, 0); box(.75, 4.6, .5, stone, 3.05, .25, 0); box(6.85, .8, .5, stone, 0, -2.15, 0); box(6.85, .5, .5, stone, 0, 2.3, 0);
  for (const x of [-2.62, -.9, .9, 2.62]) box(.1, 3.5, .14, wood, x, 0, .2);
  for (const y of [-1.75, 1.75]) box(5.34, .12, .2, wood, 0, y, .2);
  box(7.3, .14, .9, wood, 0, -1.75, .25);
  for (let i = 0; i < 12; i++) { const x = -3.025 + i * .55, m = i % 2 ? creamM : leafM;
    const flap = box(.55, .06, 1.0, m, x, 2.05, .65); flap.rotation.x = .5;
    const tip = new THREE.Mesh(new THREE.CircleGeometry(.275, 24, Math.PI, Math.PI), m); tip.position.set(x, 1.8, 1.09); shop.add(tip); }
  const sign = makeMark(); sign.scale.setScalar(.42); sign.position.set(0, 3.0, .4); shop.add(sign);
  box(4.6, .14, .8, wood, 0, -.95, -.6); box(4.6, .65, .1, M({ color: '#6b3515', roughness: .55 }), 0, -1.36, -.25);
  for (const [x, s] of [[-1.75, .34], [-.15, .4], [1.7, .34]]) { const c = makeCup(); c.scale.setScalar(s); c.position.set(x, -.87, -.45); shop.add(c); }
  for (const y of [.15, .95]) { box(4.6, .07, .35, wood, 0, y, -1.1);
    for (let i = 0; i < 11; i++) { const h = .24 + rnd() * .28; const jar = new THREE.Mesh(new THREE.CylinderGeometry(.11, .11, h, 16), i % 3 ? creamM : leafM); jar.position.set(-2.1 + i * .42, y + .04 + h / 2, -1.1); shop.add(jar); } }
  const bulbs = [], glowTex = puff('rgba(255,196,112,.85)', 'rgba(255,170,80,0)');
  for (const x of [-1.75, 0, 1.75]) {
    box(.02, .75, .02, wood, x, 1.55, -.1);
    const shade = new THREE.Mesh(new THREE.ConeGeometry(.3, .28, 32, 1, true), M({ color: '#1d4a2b', roughness: .4, side: THREE.DoubleSide })); shade.position.set(x, 1.12, -.1); shop.add(shade);
    const bulb = new THREE.Mesh(new THREE.SphereGeometry(.09, 16, 16), M({ color: '#fff3d0', emissive: '#ffc066' })); bulb.position.set(x, .98, -.1); shop.add(bulb);
    const glow = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending })); glow.position.set(x, .9, .05); glow.scale.setScalar(1.9); shop.add(glow);
    const light = new THREE.PointLight('#ffb866', 0, 5); light.position.set(x, .75, -.2); shop.add(light);
    bulbs.push({ bulb, glow, light });
  }
  const sun = new THREE.Mesh(new THREE.SphereGeometry(.34, 32, 32), new THREE.MeshBasicMaterial({ color: '#ffe3a0' })); sun.position.z = -3; g5.add(sun);
  const starPos = []; for (let i = 0; i < 160; i++) starPos.push((rnd() - .5) * 16, rnd() * 5 - .8, -4);
  const stars = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(starPos, 3)), new THREE.PointsMaterial({ color: '#fff6dc', size: 2.2, sizeAttenuation: false, transparent: true })); g5.add(stars);

  /* 6: the cup lands on the saucer */
  const set6 = new THREE.Group(); g6.add(set6);
  const saucer6 = saucerG.clone(true), cup6 = makeCup(), steam6 = makeSteam(10, .2, 1.6, .45), sh6 = shadow(4.4);
  set6.add(saucer6, cup6, steam6, sh6);
  const ferns6 = ferns(ringSpots.filter((s) => s[1] < -3)); ferns6.forEach((f) => { f.position.z -= 1; f.position.y -= 1.1; }); g6.add(...ferns6);

  /* trick 1: a handful of beans from wherever you click */
  const N = 90, rain = new THREE.InstancedMesh(loGeo, M({ color: '#ffffff', roughness: .4 }), N); rain.frustumCulled = false; scene.add(rain);
  const drops = Array.from({ length: N }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: new THREE.Vector3(), s: 0, w: 0 }));
  const tint = ['#4a2410', '#6b3816', '#2c1409', '#8a5530'].map((c) => new THREE.Color(c));
  drops.forEach((d, i) => { dummy.scale.setScalar(0); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix); rain.setColorAt(i, tint[i % 4]); });
  let next = 0, flying = 0, spinMark = 0;
  function burst(px, py, count = 16) {
    const x = (px - W / 2) / ppu, y = (H / 2 - py) / ppu, k = (camera.position.z - 1.5) / camera.position.z;
    for (let i = 0; i < count; i++) { const d = drops[next++ % N], a = rnd() * Math.PI * 2, v = 1.5 + rnd() * 3.5;
      d.life = 2.2; d.p.set(x * k, y * k, 1.5); d.v.set(Math.cos(a) * v, Math.sin(a) * v + 2.5, (rnd() - .3) * 2.5); d.r.set(rnd() * 6, rnd() * 6, rnd() * 6); d.s = .11 + rnd() * .12; d.w = (rnd() - .5) * 14; }
    flying = 2.3;
  }
  const spin = () => (spinMark = 1);

  /* trick 2: sugar cubes into the cup */
  const sugarMat = M({ color: '#fffdf4', roughness: .85, bumpMap: speckle, bumpScale: 2 });
  const cubes = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(.26, .2, .26), sugarMat); m.visible = false; m.userData.t = -1; cup4.add(m); return m; });
  const dropMat = M({ color: '#8a4c1f', roughness: .2 });
  const splash = Array.from({ length: 22 }, (_, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(.035 + (i % 3) * .012, 8, 8), dropMat); m.visible = false; cup4.add(m); return m; });
  const ripple = new THREE.Mesh(new THREE.TorusGeometry(1, .02, 6, 64), M({ color: '#f3dcae', roughness: .3, transparent: true })); ripple.rotation.x = -Math.PI / 2; ripple.visible = false; cup4.add(ripple);
  let cube = 0, hit = 9;
  const sugar = () => { const m = cubes[cube++ % cubes.length]; m.userData = { t: 0, x: (rnd() - .5) * .7, z: (rnd() - .5) * .7, w: 3 + rnd() * 5 }; m.visible = true; };
  function stepSugar(dt, level, lemon) {
    for (const m of cubes) { const u = m.userData; if (u.t < 0) continue; u.t += dt;
      const y = level + 2.6 - 7 * u.t * u.t;
      if (y > level - .2) { m.position.set(u.x, y, u.z); m.rotation.set(u.t * u.w, u.t * u.w * .7, .3); }
      else { u.t = -1; m.visible = false; hit = 0; splash.forEach((d, i) => { const a = (i / splash.length) * 6.283; d.userData = { x: u.x, z: u.z, vx: Math.cos(a) * (.35 + rnd() * .5), vz: Math.sin(a) * (.35 + rnd() * .5), vy: 1.6 + rnd() * 1.8 }; }); }
    }
    hit += dt;
    dropMat.color.set(lemon ? '#f7cf52' : '#8a4c1f');
    for (const d of splash) { const u = d.userData, y = level + (u.vy || 0) * hit - 5 * hit * hit; d.visible = hit < .8 && y > level - .05; if (d.visible) d.position.set(u.x + u.vx * hit, y, u.z + u.vz * hit); }
    ripple.visible = hit < .7; if (ripple.visible) { ripple.position.y = level + .012; ripple.scale.setScalar(.1 + hit * 1.05); ripple.material.opacity = 1 - hit / .7; }
  }

  /* trick 3: the city from the logo grows out of the last cup */
  const windows = canvasTex(64, 128, (g) => { g.fillStyle = '#000'; g.fillRect(0, 0, 64, 128); for (let y = 6; y < 124; y += 11) for (let x = 6; x < 60; x += 13) if (rnd() > .35) { g.fillStyle = '#ffd68a'; g.fillRect(x, y, 6, 6); } });
  const tower = M({ color: '#6a3413', roughness: .35, emissive: '#ffffff', emissiveMap: windows, emissiveIntensity: .9 });
  const city = new THREE.Group(); cup6.add(city);
  const addTower = (geo, x, z, h, lag) => { const m = new THREE.Mesh(geo, tower); m.position.set(x, 1.02, z); m.userData = { h, lag }; city.add(m); return m; };
  for (const [x, z, w, h] of [[-.62, .1, .16, .5], [-.46, -.28, .15, .78], [-.3, .3, .14, .42], [-.14, -.46, .16, .7], [.02, .42, .13, .36], [.42, .28, .15, .55], [.6, -.08, .16, .46], [.34, -.44, .14, .64], [-.52, .36, .12, .3], [.18, .05, .12, .9]])
    addTower(new THREE.BoxGeometry(w, 1, w).translate(0, .5, 0), x, z, h, rnd() * .35);
  const flame = new THREE.LatheGeometry([[.001, 0], [.12, .02], [.145, .25], [.125, .55], [.07, .84], [.001, 1]].map(([r, y]) => new THREE.Vector2(r, y)), 20);
  { const p = flame.attributes.position; for (let i = 0; i < p.count; i++) p.setX(i, p.getX(i) + .13 * p.getY(i) ** 2); flame.computeVertexNormals(); }
  [[-.2, -.08, 1.15], [.12, -.3, 1.0], [.36, -.02, .9]].forEach(([x, z, h], i) => (addTower(flame, x, z, h, .15 + i * .08).rotation.y = i * 2.1));
  const brew = new THREE.Mesh(new THREE.CircleGeometry(.93, 64), coffeeMat); brew.rotation.x = -Math.PI / 2; brew.position.y = 1.03; cup6.add(brew);

  let ppu = 1, W = 1, H = 1, last = 0;
  // k is the page zoom; the view keeps the same framing as the scaled layout
  const resize = (k = 1) => { W = innerWidth; H = innerHeight; renderer.setPixelRatio(ratio); renderer.setSize(W, H, false); camera.aspect = W / H;
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(15)) * (H / k) / 945)); camera.updateProjectionMatrix();
    ppu = H / (2 * camera.position.z * Math.tan(THREE.MathUtils.degToRad(camera.fov / 2))); };
  resize();
  // Compile and upload every section before the page opens, each with the lights it really uses,
  // so nothing is built in the middle of a scroll. Yields between steps to keep the loader moving.
  async function warmUp() {
    const pause = () => new Promise((r) => setTimeout(r, 0));
    const vis = new Map(); scene.traverse((o) => vis.set(o, o.visible));
    for (let i = 0; i < groups.length; i++) {
      scene.traverse((o) => (o.visible = true)); groups.forEach((g, k) => (g.visible = k === i));
      for (const mat of i === 3 ? [lemonMat, coffeeMat] : [coffeeMat]) { liquid.material = mat; await renderer.compileAsync(scene, camera); renderer.render(scene, camera); await pause(); }
      onStep();
    }
    vis.forEach((v, o) => (o.visible = v));
  }

  /* s: { section, p[6], mouse{x,y}, spin, fill, drink, sweet, hour, slot } ; t: seconds */
  function render(s, t) {
    const dt = clamp(t - last, 0, .05); last = t;
    groups.forEach((g, i) => (g.visible = i === s.section));
    spinMark = Math.max(0, spinMark - dt * .9);
    rain.visible = flying > 0;
    if (flying > 0) { flying -= dt;
      drops.forEach((d, i) => { if (d.life > 0) { d.life -= dt; d.v.y -= 9.5 * dt; d.p.addScaledVector(d.v, dt); d.r.x += d.w * dt; d.r.y += d.w * .6 * dt; }
        dummy.position.copy(d.p); dummy.rotation.set(d.r.x, d.r.y, d.r.z); dummy.scale.setScalar(d.life > 0 ? d.s * Math.min(1, d.life * 2) : 0); dummy.updateMatrix(); rain.setMatrixAt(i, dummy.matrix); });
      rain.instanceMatrix.needsUpdate = true; }
    const { x: mx, y: my } = s.mouse, p = s.p[s.section];
    if (s.section === 0) {
      const r = s.slot, x = (r.x - W / 2) / ppu, y = (H / 2 - r.y) / ppu, near = Math.max(0, 1 - Math.hypot(mx - (r.x / W * 2 - 1), my - (1 - r.y / H * 2)) * 1.6);
      const inn = s.intro, late = 1 - inn;
      mark1.position.set(x, y + Math.sin(t * 1.1) * .035 + late * .9, .3 + late * 2);
      mark1.scale.setScalar((r.w / ppu / 2.98) * (1 + near * .09));
      mark1.rotation.set(-my * .28 + p * .4, mx * .5 + Math.sin(t * .6) * .08 + p * 1.2 - late * 2.6 + (spinMark ? (1 - ease(1 - spinMark, 0, 1)) * Math.PI * 2 : 0), 0);
      steam1.position.set(x, y + .7, 0); steam1.userData.tick(t, inn);
      ferns1.forEach((f, i) => { const u = f.userData, out = 1 + p * .12 + late * .55; f.position.x = u.x * out - mx * .08 * (i % 3 + 1); f.position.y = u.y * out - my * .06 * (i % 3 + 1); f.rotation.z = u.rot + Math.sin(t * .7 + i) * .035; });
    } else if (s.section === 1) {
      const spin = ease(p, 0, .55), open = ease(p, .52, .86), B = bean2.root;
      B.position.set(1.55, -.05, 0); B.scale.setScalar(1.9);
      B.position.y = -.05 + Math.sin(t * .9) * .06;
      B.rotation.set(Math.sin(spin * Math.PI) * .4, spin * Math.PI * 2 + (mx * .12 + Math.sin(t * .55) * .14) * (1 - open), -.38 * (1 - open) + Math.sin(t * .4) * .02);
      for (const [half, d] of [[bean2.l, -1], [bean2.r, 1]]) { half.position.set(d * open * 1.12, 0, -open * .35); half.rotation.set(0, d * open * 1.05, d * open * .16); }
      mark2.position.set(1.55, 0, -.2 + open * .7); mark2.scale.setScalar(.001 + open * .86); mark2.rotation.set(-my * .15, (1 - open) * -2.4 + mx * .25 + Math.sin(t * .7) * .1, 0); mark2.visible = open > .01;
      halo.position.set(1.55, 0, -1.5); halo.scale.setScalar(2 + open * 6);
    } else if (s.section === 2) {
      const k = ease(p, .08, .88), c = k < .5 ? roasts[0].clone().lerp(roasts[1], k * 2) : roasts[1].clone().lerp(roasts[2], k * 2 - 1);
      skin.color.copy(c); flesh.color.copy(c).offsetHSL(0, 0, .1); skin.roughness = lerp(.62, .2, k); skin.clearcoat = lerp(.001, .8, k); // never exactly 0: that would build another shader mid-scroll
      const B = bean3.root; B.position.set(-1.7, Math.sin(t * .9) * .08, 0); B.scale.setScalar(2.05); B.rotation.set(.1 - my * .15, p * Math.PI * 2 - .25 + mx * .25, -.35);
      satellites.forEach((u, i) => { const a = u.a + p * 2.4 + t * .08; dummy.position.set(-1.7 + Math.cos(a) * u.r, u.y + Math.sin(t + i) * .1, Math.sin(a) * u.r - 1); dummy.scale.setScalar(u.s); dummy.rotation.set(t * .4 + u.w, a, u.w); dummy.updateMatrix(); for (const m of flock) m.setMatrixAt(i, dummy.matrix); });
      for (const m of flock) m.instanceMatrix.needsUpdate = true;
      smoke.userData.tick(t, k * .65);
    } else {
      skin.color.set('#4a2410'); flesh.color.set('#8a5530'); skin.roughness = .38; skin.clearcoat = .35;
    }
    if (s.section === 3) {
      set4.position.set(1.0 - (s.sweet * .6), -1.15, 0); set4.scale.setScalar(1.42); set4.rotation.x = .5 - my * .06;
      cup4.rotation.y = -.35 + s.spin + mx * .12 + Math.sin(t * .5) * .07; cup4.position.y = .02;
      const f = s.fill, h = lerp(.17, 1.1, f);
      liquid.visible = f > .01; liquid.position.y = h; liquid.scale.setScalar(radiusAt(h) * .995);
      const lemon = s.drink === 'lemonade';
      liquid.material = lemon ? lemonMat : coffeeMat; extras.visible = lemon && f > .2; extras.position.y = h; slice.visible = lemon && f > .75;
      const pouring = f > .01 && f < .97; stream.visible = pouring; stream.material.color.set(lemon ? '#f0bc2c' : '#5b2b0d'); stream.position.set(0, h + 1.2, 0); stream.scale.set(1, 2.4, 1);
      steam4.userData.tick(t, lemon ? 0 : f);
      stepSugar(dt, h, lemon);
      sweet.visible = s.sweet > .01; sweet.scale.setScalar(.001 + s.sweet * .9);
    }
    if (s.section === 4) {
      const h = s.hour, night = ease(h, 17, 20.5), day = (h - 8) / 16;
      room.emissiveIntensity = .06 + night * .2;
      for (const b of bulbs) { b.light.intensity = .4 + night * 5.5; b.glow.material.opacity = .12 + night * .72; b.bulb.material.emissiveIntensity = .5 + night * 2.4; }
      key.intensity = lerp(2.4, .55, night); key.color.set('#fff1d6').lerp(new THREE.Color('#8fa6d8'), night); key.position.set(lerp(-7, 7, day), 3 + Math.sin(day * Math.PI) * 5, 7);
      scene.environmentIntensity = lerp(.55, .2, night);
      sun.position.x = lerp(-6.6, 7.2, day); sun.position.y = .6 + Math.sin(day * Math.PI) * 2.9; sun.material.color.set('#ffd27a').lerp(new THREE.Color('#e8efff'), night);
      stars.material.opacity = ease(h, 19, 22);
      shop.rotation.y = -.13 + mx * .07; sign.rotation.y = Math.sin(t * .8) * .25;
    } else { key.intensity = 2.1; key.color.set('#fff1d6'); key.position.set(-4, 6, 7); scene.environmentIntensity = .55; }
    if (s.section === 5) {
      const land = ease(p, 0, .6), bounce = Math.sin(ease(p, .6, .8) * Math.PI) * .09;
      set6.position.set(.05, -1.2, 0); set6.scale.setScalar(1.0); set6.rotation.x = .34 - my * .05;
      cup6.position.y = .02 + (1 - land) * 4.2 + bounce; cup6.rotation.set((1 - land) * .5, -.45 + (1 - land) * 3 + mx * .2 + Math.sin(t * .5) * .06, (1 - land) * -.35);
      sh6.scale.setScalar(.4 + land * .6);
      const grow = ease(p, .58, .95); brew.visible = grow > 0; city.visible = grow > 0;
      for (const m of city.children) { const k = clamp((grow - m.userData.lag) / (1 - m.userData.lag), 0, 1); m.scale.y = Math.max(.001, m.userData.h * (k + Math.sin(k * Math.PI) * .18)); }
      steam6.position.y = cup6.position.y + 2.1; steam6.userData.tick(t, ease(p, .55, .85) * .7);
      ferns6.forEach((f, i) => { f.rotation.z = f.userData.rot + Math.sin(t * .7 + i) * .035; });
    }
    renderer.render(scene, camera);
  }
  return { render, resize, warmUp, burst, spin, sugar, info: () => ({ ratio, programs: renderer.info.programs.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }) };
}
