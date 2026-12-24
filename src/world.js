import * as THREE from 'three';
import { GLTFLoader } from 'three/addons/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/addons/libs/meshopt_decoder.module.js';
import { RoomEnvironment } from 'three/addons/environments/RoomEnvironment.js';
import { U, cityMaterial, cityDepth } from './city-material.js';
import { createWater } from './water.js';
import { createCamera } from './flight.js';
import PLAN from './city.json';

const { clamp, lerp, smoothstep } = THREE.MathUtils;
let seed = 7; const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
const C = (h) => new THREE.Color(h);
const QUAY = .8; // height of the ground above the coffee

function canvasTex(w, h, draw) {
  const c = document.createElement('canvas'); c.width = w; c.height = h; draw(c.getContext('2d'), w, h);
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

/* The day: every value is read off this table by the hour. */
const DAY = [ // hour, zenith, horizon, ambient, sun colour, sun power, environment, night
  [8, '#08301f', '#3f9268', '#fff0d8', '#ffd79c', 3.3, .55, 0],
  [9.2, '#6fae9f', '#f6d9a4', '#fff2dc', '#ffdca6', 3.3, .58, 0],
  [11, '#6fb4cf', '#e9ecd2', '#ffffff', '#fff0d2', 3.4, .62, 0],
  [15, '#6fa9c6', '#f3e2bb', '#fff6e4', '#ffe9c0', 3.3, .6, 0],
  [17.5, '#6d7fa0', '#f7b877', '#ffdcb8', '#ffb066', 3.0, .5, .12],
  [19, '#4a4470', '#e8764a', '#e0a8a0', '#ff7a3c', 1.5, .34, .62],
  [20.2, '#1a2050', '#8a4a62', '#7a78b4', '#9db4ff', .3, .15, .95],
  [22, '#0a1233', '#2a3164', '#5f6db0', '#a9bcff', .45, .1, 1],
  [24, '#080f2a', '#232c58', '#5a68ac', '#a9bcff', .45, .09, 1],
].map((r) => r.map((v) => (typeof v === 'string' ? C(v) : v)));
const now = { zenith: C(), horizon: C(), ambient: C(), sun: C(), power: 1, env: 1, night: 0 };
function readDay(h) {
  let i = DAY.findIndex((r) => r[0] >= h); i = i < 1 ? 1 : i;
  const a = DAY[i - 1], b = DAY[i], k = clamp((h - a[0]) / (b[0] - a[0]), 0, 1);
  now.zenith.lerpColors(a[1], b[1], k); now.horizon.lerpColors(a[2], b[2], k); now.ambient.lerpColors(a[3], b[3], k); now.sun.lerpColors(a[4], b[4], k);
  now.power = lerp(a[5], b[5], k); now.env = lerp(a[6], b[6], k); now.night = lerp(a[7], b[7], k);
  return now;
}

/* one fern frond, after the leaves in the logo */
function frondGeometry() {
  const pos = [], tri = (a, b, c) => pos.push(...a, ...b, ...c);
  const spine = (t) => [t * 3.2, Math.sin(t * 2.2) * .55, Math.sin(t * 3) * .12];
  for (let i = 1; i < 19; i++) {
    const t = i / 20, p = spine(t), q = spine(t + .02), ang = Math.atan2(q[1] - p[1], q[0] - p[0]), len = .85 * Math.sin(Math.PI * (t * .82 + .12)), wid = .13 * (1 - t * .5);
    for (const d of [-1, 1]) {
      const a = ang + d * 1.05, ux = Math.cos(a), uy = Math.sin(a), nx = -uy, ny = ux, at = (l, w, z) => [p[0] + ux * len * l + nx * wid * w, p[1] + uy * len * l + ny * wid * w, p[2] + z];
      const ring = [p, at(.25, .9, .03), at(.6, .75, .02), at(1, 0, -.05), at(.6, -.75, .02), at(.25, -.9, .03)], mid = at(.45, 0, .09);
      for (let k = 0; k < 6; k++) tri(mid, ring[k], ring[(k + 1) % 6]);
    }
  }
  for (let i = 0; i < 20; i++) { const a = spine(i / 20), b = spine((i + 1) / 20), w = .025 * (1 - i / 22);
    tri([a[0], a[1] - w, a[2]], [b[0], b[1] - w, b[2]], [b[0], b[1] + w, b[2]]); tri([a[0], a[1] - w, a[2]], [b[0], b[1] + w, b[2]], [a[0], a[1] + w, a[2]]); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.computeVertexNormals(); return g;
}

export async function createWorld(canvas, base, mark, onStep = () => {}) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  const full = Math.min(devicePixelRatio, 2);
  renderer.setPixelRatio(full); renderer.toneMapping = THREE.ACESFilmicToneMapping; renderer.toneMappingExposure = 1;
  renderer.shadowMap.enabled = true; renderer.shadowMap.type = THREE.PCFShadowMap; renderer.shadowMap.autoUpdate = false;
  renderer.info.autoReset = false;
  const scene = new THREE.Scene(); scene.fog = new THREE.FogExp2('#fff', .003);
  scene.environment = new THREE.PMREMGenerator(renderer).fromScene(new RoomEnvironment(), .04).texture;
  const cam = createCamera(), camera = cam.camera;

  /* ---------- files ---------- */
  const loader = new GLTFLoader().setMeshoptDecoder(MeshoptDecoder), files = ['city', 'bigcup', 'ground', 'bean', 'mark', 'beanlo'];
  const [cityG, cupG, groundG, beanG, markG, beanLoG, map] = await Promise.all([
    ...files.map((n) => loader.loadAsync(base + n + '.glb').then((g) => (onStep(), g.scene))),
    new THREE.TextureLoader().loadAsync(base + 'ground.webp').then((t) => (onStep(), t))]);
  map.flipY = false; map.anisotropy = 4; U.uMap.value = map;
  // compressed files store small integers: unpack them once, so all models can share one buffer
  const unpack = (attr) => { const n = attr.itemSize, a = new Float32Array(attr.count * n); for (let i = 0; i < attr.count; i++) for (let k = 0; k < n; k++) a[i * n + k] = attr.getComponent(i, k); return new THREE.BufferAttribute(a, n); };
  const bytes = (attr) => { const a = new Uint8Array(attr.count * 4); for (let i = 0; i < attr.count; i++) for (let k = 0; k < 4; k++) a[i * 4 + k] = Math.round(attr.getComponent(i, k) * 255); return new THREE.BufferAttribute(a, 4, true); };
  const shapes = (root) => { root.updateMatrixWorld(true); const out = {}; root.traverse((o) => { if (!o.isMesh) return; const s = o.geometry, g = new THREE.BufferGeometry();
    g.setAttribute('position', unpack(s.attributes.position)); g.setAttribute('normal', unpack(s.attributes.normal)); g.setIndex(new THREE.BufferAttribute(new Uint32Array(s.index.array), 1));
    g.applyMatrix4(o.matrixWorld); if (s.attributes._paint) { g.setAttribute('_paint', bytes(s.attributes._paint)); g.setAttribute('_fx', bytes(s.attributes._fx)); }
    out[o.name || o.parent.name] = g; }); return out; };
  const S = shapes(cityG), big = shapes(cupG), ground = shapes(groundG).Ground;

  /* ---------- light ---------- */
  const sun = new THREE.DirectionalLight('#fff', 3); scene.add(sun, sun.target);
  sun.castShadow = true; sun.shadow.mapSize.set(4096, 4096); sun.shadow.bias = -.0006; sun.shadow.normalBias = .05; sun.shadow.radius = 2.2;
  Object.assign(sun.shadow.camera, { left: -56, right: 56, top: 40, bottom: -40, near: 20, far: 260 });
  const sky = new THREE.HemisphereLight('#fff', '#7a5232', .9); scene.add(sky);

  /* ---------- sky ---------- */
  const skyU = { uTop: { value: C() }, uLow: { value: C() }, uSun: { value: new THREE.Vector3(0, 1, 0) }, uSunColor: { value: C() }, uNight: U.uNight };
  const dome = new THREE.Mesh(new THREE.SphereGeometry(700, 48, 24), new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, uniforms: skyU,
    vertexShader: 'varying vec3 d; void main(){ d = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.); }',
    fragmentShader: `uniform vec3 uTop,uLow,uSun,uSunColor; uniform float uNight; varying vec3 d;
      float h3(vec3 p){ p = fract(p*vec3(.1031,.11369,.13787)); p += dot(p,p.yzx+19.19); return fract((p.x+p.y)*p.z); }
      void main(){ vec3 v = normalize(d); float up = max(v.y,0.); vec3 c = mix(uLow,uTop,pow(smoothstep(0.,.62,up),.75)); float s = max(dot(v,uSun),0.);
        c += uSunColor*(pow(s,900.)*1.6 + pow(s,28.)*.16 + pow(s,5.)*.08);
        vec3 q = v*150.; vec3 id = floor(q); float st = h3(id); c += vec3(1.,.95,.85)*step(.986,st)*smoothstep(.36,.05,length(fract(q)-.5))*uNight*smoothstep(.02,.25,v.y)*.9;
        gl_FragColor = vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }` })); dome.frustumCulled = false; dome.renderOrder = 4; scene.add(dome);

  /* ---------- the city: every static building in one batch, culled one by one ---------- */
  const live = cityMaterial(), still = cityMaterial({ live: false }), depth = cityDepth();
  const list = PLAN.items.map(([k, x, z, r, s, t]) => ({ g: k, x, z, r, s, t }));
  for (const k of ['plinth', 'roastery', 'clock', 'wheelbase', 'gantry']) { const [x, z, r] = PLAN.marks[k]; list.push({ g: k, x, z, r, s: 1, t: 'ffffff' }); }
  PLAN.flames.forEach(([x, z, s, r]) => list.push({ g: 'flame', x, z, r, s, t: 'ffffff' }));
  PLAN.bridges.forEach(([x, z, r, s]) => list.push({ g: 'croissant', x, z, r, s, t: 'ffffff' }));
  const kinds = [...new Set(list.map((i) => i.g))].flatMap((k) => [k, k + '_far', k + '_mini'].filter((n) => S[n])), sum = (f) => kinds.reduce((n, k) => n + f(S[k]), 0);
  const city = new THREE.BatchedMesh(list.length, sum((g) => g.attributes.position.count), sum((g) => g.index.count), live);
  const ids = Object.fromEntries(kinds.map((k) => { S[k].computeBoundingSphere(); return [k, city.addGeometry(S[k])]; }));
  const m4 = new THREE.Matrix4(), pos = new THREE.Vector3(), quat = new THREE.Quaternion(), scl = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), eul = new THREE.Euler();
  const place = (x, y, z, r, s) => m4.compose(pos.set(x, y, z), quat.setFromAxisAngle(UP, r), scl.setScalar(s));
  for (const i of list) { const id = city.addInstance(ids[i.g]); city.setMatrixAt(id, place(i.x, QUAY - .02, i.z, i.r, i.s)); city.setColorAt(id, C('#' + i.t)); }
  // far away, the same building without window bars and railings: they are thinner than a pixel there
  const swaps = list.map((i, id) => ({ id, x: i.x, z: i.z, sizes: ['', '_far', '_mini'].map((n) => ids[i.g + n] ?? ids[i.g + '_far']), at: 0 })).filter((i) => i.sizes[1] !== undefined);
  const detail = () => { const c = camera.position; for (const i of swaps) { const d = Math.hypot(i.x - c.x, i.z - c.z, c.y - 3), at = d > (i.at > 1 ? 58 : 61) ? 2 : d > (i.at > 0 ? 26 : 28) ? 1 : 0; if (at !== i.at) city.setGeometryIdAt(i.id, i.sizes[(i.at = at)]); } };
  // what the coffee mirrors: the same city in its far-side version, only what stands close enough to be seen in the ripples
  const mirrored = list.filter((i) => !['bush', 'terrace', 'kiosk'].includes(i.g)), far = (k) => S[k + '_far'] ?? S[k], mk = [...new Set(mirrored.map((i) => i.g))], msum = (f) => mk.reduce((n, k) => n + f(far(k)), 0);
  const twin = new THREE.BatchedMesh(mirrored.length, msum((g) => g.attributes.position.count), msum((g) => g.index.count), live), mids = Object.fromEntries(mk.map((k) => [k, twin.addGeometry(far(k))]));
  mirrored.forEach((i) => { const id = twin.addInstance(mids[i.g]); twin.setMatrixAt(id, place(i.x, QUAY - .02, i.z, i.r, i.s)); twin.setColorAt(id, C('#' + i.t)); i.on = true; }); twin.visible = false; twin.receiveShadow = true; scene.add(twin);
  const nearby = () => mirrored.forEach((i, id) => { const d = Math.hypot(i.x - camera.position.x, i.z - camera.position.z), big = i.g === 'flame' || i.g === 'clock' ? 70 : 30, on = d < (i.on ? big + 2 : big); if (on !== i.on) twin.setVisibleAt(id, (i.on = on)); });
  city.castShadow = city.receiveShadow = true; city.customDepthMaterial = depth; scene.add(city);
  const solid = (g, mat = live, parent = scene, shadow = true) => { const m = new THREE.Mesh(g, mat); m.castShadow = m.receiveShadow = shadow; if (mat === live) m.customDepthMaterial = depth; parent.add(m); return m; };

  /* ground */
  const paving = new THREE.MeshStandardMaterial({ color: '#fff', roughness: .85 });
  paving.onBeforeCompile = (s) => { Object.assign(s.uniforms, U);
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', `#include <common>
      varying vec3 vWorld; uniform sampler2D uMap; uniform float uNight; uniform vec3 uWarm;
      float tile(vec2 p, float w){ vec2 f = abs(fract(p) - .5); float e = max(f.x, f.y), a = fwidth(p.x) + fwidth(p.y); return smoothstep(.5 - w - a, .5 - w + a * .3, e) * smoothstep(.9, .15, a); }
      float hsh(vec2 p){ return fract(sin(dot(floor(p), vec2(12.98, 78.23))) * 43758.5); }`)
      .replace('#include <color_fragment>', `vec3 gmap = texture2D(uMap, vWorld.xz / 104. + .5).rgb; float inland = (gmap.b - .5) * 6.;
        vec2 brick = vWorld.xz * vec2(1.9, 2.6); brick.x += .5 * mod(floor(brick.y), 2.);
        vec3 street = mix(vec3(.80,.66,.43), vec3(.70,.54,.33), hsh(brick) * .6) * (1. - .28 * tile(brick, .05));
        vec2 slab = vWorld.xz * 1.15; vec3 walk = vec3(.92,.83,.63) * (.93 + .1 * hsh(slab)) * (1. - .2 * tile(slab, .03));
        vec3 gc = mix(walk, street, smoothstep(1.32, 1.42, inland)); gc = mix(vec3(.20,.085,.03), gc, smoothstep(.2, .26, inland));
        if (vWorld.y < .6) gc = mix(vec3(.16,.065,.022), vec3(.42,.22,.1), smoothstep(-.1, .7, vWorld.y));
        diffuseColor.rgb = gc;`)
      .replace('#include <emissivemap_fragment>', 'totalEmissiveRadiance += diffuseColor.rgb * uWarm * gmap.g * uNight * 1.9;')
      .replace('#include <aomap_fragment>', 'reflectedLight.indirectDiffuse *= gmap.r; reflectedLight.indirectSpecular *= gmap.r; reflectedLight.directDiffuse *= mix(1., gmap.r, .5);');
  };
  solid(ground, paving, scene, true);

  /* café: its own mesh, because it is lit from inside */
  const cafe = new THREE.Group(); { const [x, z, r] = PLAN.marks.cafe; cafe.position.set(x, QUAY - .02, z); cafe.rotation.y = r; } scene.add(cafe);
  solid(S.cafe, cityMaterial({ live: false, cafe: true }), cafe);

  /* ---------- the world outside: cup, saucer, table, title, ferns ---------- */
  const outside = new THREE.Group(); scene.add(outside);
  const cup = solid(big.bigcup, cityMaterial({ live: false, cup: true }), scene, false), saucer = solid(big.bigsaucer, still, outside, false), title = solid(big.letters, still, outside, false);
  cup.receiveShadow = true; cup.rotation.y = -.32; saucer.position.y = 0;
  const TITLE = { x: 0, y: -45.4, z: 105 }; title.scale.setScalar(1.25); title.position.set(TITLE.x, TITLE.y, TITLE.z);
  const lit = new THREE.MeshStandardMaterial({ color: '#fdf0cc', roughness: .35, emissive: '#ffb45e', emissiveIntensity: 0 }), signText = new THREE.Mesh(big.letters, lit); cafe.add(signText);
  const roofMark = markG.clone(true); roofMark.scale.setScalar(1.25); roofMark.position.set(0, 6.05, 2.2); cafe.add(roofMark);
  const neon = []; roofMark.traverse((o) => { if (o.isMesh) { o.material = o.material.clone(); o.material.emissive.copy(o.material.color); neon.push(o.material); } }); signText.scale.setScalar(.0415); signText.scale.z = .03; signText.position.set(0, 3.34, 3.06);
  const decalTex = canvasTex(2048, 1504, (c) => { c.fillStyle = '#5f2d10'; for (const poly of mark.brown) { c.beginPath(); poly.forEach(([x, y], i) => c[i ? 'lineTo' : 'moveTo'](1024 + x * 680, 752 - y * 680)); c.fill(); } }); decalTex.anisotropy = 8;
  const wall = (y) => { const P = [[29.5, -42], [30.5, -39.5], [41, -31], [49.5, -18], [54, -3], [55.8, 8]]; for (let i = 1; i < P.length; i++) if (y <= P[i][1]) { const k = (y - P[i - 1][1]) / (P[i][1] - P[i - 1][1]); return lerp(P[i - 1][0], P[i][0], k); } return 55.8; };
  const decalPts = []; for (let i = 0; i <= 14; i++) { const y = lerp(-27, 5, i / 14); decalPts.push(new THREE.Vector2(wall(y) + .12, y)); }
  const decal = new THREE.Mesh(new THREE.LatheGeometry(decalPts, 48, -.42, .84), new THREE.MeshStandardMaterial({ map: decalTex, transparent: true, roughness: .3 })); outside.add(decal);
  const table = new THREE.Mesh(new THREE.CircleGeometry(690, 80).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: '#184f31', roughness: .75 })); table.position.y = -46.1; outside.add(table);
  table.material.onBeforeCompile = (s) => {
    s.vertexShader = s.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <project_vertex>', '#include <project_vertex>\nvWorld = (modelMatrix * vec4(transformed,1.)).xyz;');
    s.fragmentShader = s.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vWorld;').replace('#include <aomap_fragment>', `
      float shade = 1. - .72 * smoothstep(112., 52., length(vWorld.xz + vec2(-9., 6.)));
      vec2 b = abs(vWorld.xz - vec2(1., ${TITLE.z - 2}.)) - vec2(87., 1.5); shade *= 1. - .62 * exp(-length(max(b, 0.)) * .22);
      reflectedLight.indirectDiffuse *= shade; reflectedLight.directDiffuse *= shade; reflectedLight.indirectSpecular *= shade;`); };
  const frond = frondGeometry(), leafMat = new THREE.MeshStandardMaterial({ roughness: .62, side: THREE.DoubleSide }), leaves = [];
  const crown = (x, z, s, n = 9, tilt = .75) => { for (let i = 0; i < n; i++) leaves.push({ x, z, s: s * (.8 + rnd() * .4), a: (i / n) * 6.283 + rnd() * .4, t: tilt + (rnd() - .5) * .45 }); };
  for (const [x, z, s] of [[-122, 74, 17], [-138, 26, 24], [-120, -36, 26], [124, 70, 17], [140, 22, 24], [124, -44, 26], [-86, -94, 24], [86, -98, 24], [0, -120, 22], [-122, 128, 9], [124, 130, 9]]) crown(x, z, s);
  const ferns = new THREE.InstancedMesh(frond, leafMat, leaves.length); outside.add(ferns); const greens = ['#2f7a3b', '#1f5c2e', '#4d9550', '#276b38'].map(C);
  leaves.forEach((l, i) => ferns.setColorAt(i, greens[i % 4])); ferns.frustumCulled = false;
  const qa = new THREE.Quaternion(), ZA = new THREE.Vector3(0, 0, 1);
  const sway = (t) => { leaves.forEach((l, i) => { quat.setFromAxisAngle(UP, l.a); qa.setFromAxisAngle(ZA, l.t + Math.sin(t * .6 + i) * .025); quat.multiply(qa); m4.compose(pos.set(l.x, -46, l.z), quat, scl.setScalar(l.s)); ferns.setMatrixAt(i, m4); }); ferns.instanceMatrix.needsUpdate = true; }; sway(0);

  /* ---------- water ---------- */
  const water = createWater(renderer, scene);

  /* ---------- things that move ---------- */
  // wheel
  const wheel = new THREE.Group(); { const [x, z, r] = PLAN.marks.wheelbase; wheel.position.set(x, QUAY + 9.2, z); wheel.rotation.y = r; } scene.add(wheel);
  const donut = solid(S.donut, live, wheel), gondolas = new THREE.InstancedMesh(S.gondola_far, live, 9); wheel.add(gondolas); gondolas.frustumCulled = false;
  ['2f7048', 'c96a45', 'e3b25f', 'fdf6e0', '7fa877', 'c96a45', 'e3b25f', '2f7048', 'fdf6e0'].forEach((c, i) => gondolas.setColorAt(i, C('#' + c)));
  let turn = 0, turnSpeed = .12;
  // boats
  const boats = new THREE.InstancedMesh(S.boat, live, PLAN.boats.length); boats.frustumCulled = false; boats.castShadow = false; boats.receiveShadow = true; scene.add(boats);
  PLAN.boats.forEach((b, i) => boats.setColorAt(i, C('#' + b[3])));
  // clock
  const hands = []; { const [x, z, r] = PLAN.marks.clock, tower = new THREE.Group(); tower.position.set(x, QUAY + 9.35, z); tower.rotation.y = r; scene.add(tower);
    for (let i = 0; i < 4; i++) { const f = new THREE.Group(); f.rotation.y = i * Math.PI / 2; tower.add(f); const h = solid(S.hourhand, live, f, false), m = solid(S.minutehand, live, f, false); h.position.z = 1.78; m.position.z = 1.84; hands.push([h, m]); } }
  // pouring cezve
  const [gx, gz] = PLAN.marks.gantry, pour = new THREE.Group(); pour.position.set(gx, QUAY + 7, gz); scene.add(pour); const pot = solid(S.pourer, live, pour); pot.position.y = -3.2;
  const TILT = 1.12, lip = new THREE.Vector3(-2.3, 1.42, 0).applyAxisAngle(ZA, TILT).add(pour.position), fall = [];
  for (let i = 0; i <= 12; i++) { const k = i / 12; fall.push(new THREE.Vector3(lip.x - 2.1 * k, lip.y - (lip.y + .1) * k * k * .9 - (lip.y + .1) * k * .1, gz)); }
  const SPLASH = fall[12].clone().setY(0);
  const streamU = { uTime: U.uTime, uColor: { value: C('#6b3311') }, uLight: { value: C() } };
  const stream = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(fall), 40, .34, 14), new THREE.ShaderMaterial({ uniforms: streamU,
    vertexShader: 'uniform float uTime; varying vec2 vUv; varying float vF; void main(){ vUv = uv; vec3 p = position + normal*(sin(uv.x*22.-uTime*13.)*.05 + sin(uv.x*9.-uTime*8.+uv.y*6.28)*.06 - uv.x*.06); vec4 v = modelViewMatrix*vec4(p,1.); vF = 1.-abs(dot(normalize(normalMatrix*normal),normalize(-v.xyz))); gl_Position = projectionMatrix*v; }',
    fragmentShader: 'uniform vec3 uColor,uLight; uniform float uTime; varying vec2 vUv; varying float vF; void main(){ float s = sin(vUv.x*16.-uTime*13.+sin(vUv.y*12.56)*1.6)*.5+.5; vec3 c = uColor*(.75+.5*s) + vec3(1.,.9,.7)*pow(vF,2.5)*.55; gl_FragColor = vec4(c*uLight,1.);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); scene.add(stream);
  // giant bean on its square, the mark inside
  const speckle = canvasTex(256, 256, (g, w, h) => { g.fillStyle = '#808080'; g.fillRect(0, 0, w, h); for (let i = 0; i < 2600; i++) { const v = 70 + rnd() * 120; g.fillStyle = `rgba(${v},${v},${v},.55)`; g.beginPath(); g.arc(rnd() * w, rnd() * h, rnd() * 2.6, 0, 7); g.fill(); } }); speckle.colorSpace = THREE.NoColorSpace;
  const skin = () => new THREE.MeshStandardMaterial({ color: '#5a2c12', roughness: .32, bumpMap: speckle, bumpScale: 2 }), flesh = () => new THREE.MeshStandardMaterial({ color: '#a8713f', roughness: .75, bumpMap: speckle, bumpScale: 3 });
  beanG.traverse((o) => { if (!o.isMesh) return; const p = o.geometry.attributes.position, uv = new Float32Array(p.count * 2); for (let i = 0; i < p.count; i++) uv.set([p.getX(i) * .9 + p.getZ(i) * .5, p.getY(i) * .9 + p.getZ(i) * .5], i * 2); o.geometry.setAttribute('uv', new THREE.BufferAttribute(uv, 2)); });
  const makeBean = (a, b) => { const root = beanG.clone(true); root.traverse((o) => { if (o.isMesh) { o.material = o.material.name === 'Cut' ? b : a; o.castShadow = false; } }); const lo = beanLoG.clone(true), l = root.getObjectByName('BeanL'), r = root.getObjectByName('BeanR'); lo.traverse((o) => { if (o.isMesh) o.material = a; }); root.add(lo);
    return { root, l, r, a, b, detail(open) { const whole = open < .001 && camera.position.distanceTo(root.position) > 95; lo.visible = whole; l.visible = r.visible = !whole; } }; };
  const bean = makeBean(skin(), flesh()); const [px, pz] = PLAN.marks.plinth; bean.root.position.set(px, 5.2, pz); bean.root.scale.setScalar(2.9); scene.add(bean.root);
  const inside = new THREE.Group(); inside.add(markG.clone(true)); inside.position.copy(bean.root.position); scene.add(inside);
  // roast: one bean in the spotlight, a spiral of others from the hopper into the tray
  const [rx, rz] = PLAN.marks.roastery, TRAY = new THREE.Vector3(rx + 2.6, 1.9, rz + 2.95);
  const roastBean = makeBean(skin(), flesh()); roastBean.root.scale.setScalar(1.35); scene.add(roastBean.root);
  let loGeo; beanLoG.traverse((o) => { if (o.isMesh) loGeo = o.geometry; }); const SPIN = 46;
  const spiral = new THREE.InstancedMesh(loGeo, new THREE.MeshStandardMaterial({ roughness: .38 }), SPIN); spiral.frustumCulled = false; scene.add(spiral);
  const roasts = ['#c79a5e', '#80491f', '#2a130a'].map(C), roastAt = (k, out) => (k < .5 ? out.lerpColors(roasts[0], roasts[1], k * 2) : out.lerpColors(roasts[1], roasts[2], k * 2 - 1));
  spiral.setColorAt(0, roasts[0]);

  /* ---------- steam ---------- */
  const puffTex = canvasTex(256, 256, (g) => { for (let i = 0; i < 46; i++) { const a = rnd() * 6.283, q = rnd() * 62, r = 26 + rnd() * 40, x = 128 + Math.cos(a) * q, y = 128 + Math.sin(a) * q, gr = g.createRadialGradient(x, y, 0, x, y, r); gr.addColorStop(0, 'rgba(255,255,255,.13)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256); } });
  const steam = []; const vent = (x, y, z, n, size, rise, a = .5, drift = 1) => { for (let i = 0; i < n; i++) steam.push([x, y, z, i / n + rnd() * .05, size, rise, a, drift]); };
  for (const i of list) { if (i.g === 'cuphouse') vent(i.x, 4, i.z, 3, .9, 3.6, .42); if (i.g === 'cuptower') vent(i.x, 8, i.z, 3, .9, 3.6, .4); if (i.g === 'cezve') vent(i.x, 5.8, i.z, 3, .8, 3.4, .36); if (i.g === 'moka') vent(i.x, 9.4, i.z, 2, .7, 3, .3); }
  { const [x, z] = PLAN.marks.roastery; vent(x - 5.5, 9.6, z - 3.2, 7, 1.7, 9, .5, 3); vent(TRAY.x, TRAY.y, TRAY.z, 5, .8, 3.5, .22); } vent(SPLASH.x, .1, SPLASH.z, 6, 1.4, 2.6, .5, .6);
  for (let i = 0; i < 9; i++) { const a = i * 2.4, q = 14 + (i % 3) * 11; vent(Math.cos(a) * q, 15, Math.sin(a) * q - 8, 2, 13, 46, .26, 9); }
  const quad = new THREE.InstancedBufferGeometry(); quad.setIndex([0, 1, 2, 0, 2, 3]); quad.setAttribute('position', new THREE.Float32BufferAttribute([-1, -1, 0, 1, -1, 0, 1, 1, 0, -1, 1, 0], 3));
  quad.setAttribute('a', new THREE.InstancedBufferAttribute(new Float32Array(steam.flatMap((s) => s.slice(0, 4))), 4)); quad.setAttribute('b', new THREE.InstancedBufferAttribute(new Float32Array(steam.flatMap((s) => s.slice(4))), 4)); quad.instanceCount = steam.length;
  const steamU = { uTime: U.uTime, uGrow: U.uGrow, uTex: { value: puffTex }, uTint: { value: C() } };
  const vapour = new THREE.Mesh(quad, new THREE.ShaderMaterial({ uniforms: steamU, transparent: true, depthWrite: false,
    vertexShader: `attribute vec4 a,b; uniform float uTime,uGrow; varying vec2 vUv; varying float vA; void main(){ float k = fract(a.w + uTime*.075*(1.+a.w*.1)); float s = b.x*(.45+k*1.5); vec3 p = a.xyz + vec3(sin(k*5.+a.w*20.)*b.w*.35 + k*k*b.w*.8, k*b.y, cos(k*4.+a.w*13.)*b.w*.3);
      vec4 v = viewMatrix*vec4(p,1.); float r = a.w*20.+k*1.4; v.xy += mat2(cos(r),-sin(r),sin(r),cos(r))*position.xy*s; vUv = position.xy*.5+.5; vA = sin(3.1416*k)*b.z*smoothstep(.75,1.,uGrow)*smoothstep(s*1.2,s*3.2,-v.z); gl_Position = vA < .004 ? vec4(2.,2.,2.,1.) : projectionMatrix*v; }`,
    fragmentShader: 'uniform sampler2D uTex; uniform vec3 uTint; varying vec2 vUv; varying float vA; void main(){ gl_FragColor = vec4(uTint, texture2D(uTex,vUv).a*vA);\n#include <tonemapping_fragment>\n#include <colorspace_fragment>\n}' })); vapour.frustumCulled = false; vapour.renderOrder = 5; scene.add(vapour);

  /* halos of the street lamps */
  const lampAt = PLAN.items.filter((i) => i[0] === 'lamp'), haloGeo = new THREE.BufferGeometry(), hp = lampAt.flatMap(([, x, z]) => [x, QUAY + 2.3, z]);
  haloGeo.setAttribute('position', new THREE.Float32BufferAttribute(hp, 3));
  const haloU = { uNight: U.uNight, uH: { value: 900 }, uWarm: U.uWarm };
  const halos = new THREE.Points(haloGeo, new THREE.ShaderMaterial({ uniforms: haloU, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending,
    vertexShader: 'uniform float uH,uNight; varying float vK; void main(){ vec4 v = modelViewMatrix*vec4(position,1.); gl_Position = uNight < .02 ? vec4(2.,2.,2.,1.) : projectionMatrix*v; gl_PointSize = min(260., uH*2.3/-v.z); vK = smoothstep(1.5,5.,-v.z)*smoothstep(130.,30.,-v.z); }',
    fragmentShader: 'uniform vec3 uWarm; uniform float uNight; varying float vK; void main(){ float d = length(gl_PointCoord-.5)*2.; float g = pow(max(0.,1.-d),2.6)*.5 + pow(max(0.,1.-d*3.2),2.)*.7; gl_FragColor = vec4(uWarm*g*uNight*vK,1.); }' })); halos.frustumCulled = false; scene.add(halos);

  /* ---------- playthings: beans from a click, sprinkles, sugar ---------- */
  const dummy = new THREE.Object3D(), N = 90, G = 110;
  const pool = (geo, mat, n, tints) => { const mesh = new THREE.InstancedMesh(geo, mat, n), d = Array.from({ length: n }, () => ({ life: 0, p: new THREE.Vector3(), v: new THREE.Vector3(), r: 0, w: 0, s: 0, g: 9 })); mesh.frustumCulled = false; mesh.visible = false; tints.length && d.forEach((_, i) => mesh.setColorAt(i, C(tints[i % tints.length]))); scene.add(mesh);
    let next = 0, on = 0; return { mesh, throw(p, v, s, g = 9, life = 2.2) { const q = d[next++ % n]; q.p.copy(p); q.v.copy(v); q.s = s; q.g = g; q.life = life; q.r = rnd() * 6; q.w = (rnd() - .5) * 14; on = Math.max(on, life); },
      step(dt) { mesh.visible = on > 0; if (on <= 0) return; on -= dt; d.forEach((q, i) => { if (q.life > 0) { q.life -= dt; q.v.y -= q.g * dt; q.p.addScaledVector(q.v, dt); q.r += q.w * dt; } dummy.position.copy(q.p); dummy.rotation.set(q.r, q.r * .7, q.r * .4); dummy.scale.setScalar(q.life > 0 ? q.s * Math.min(1, q.life * 2.5) : 0); dummy.updateMatrix(); mesh.setMatrixAt(i, dummy.matrix); }); mesh.instanceMatrix.needsUpdate = true; } }; };
  const beans = pool(loGeo, new THREE.MeshStandardMaterial({ roughness: .4 }), N, ['#5a2c12', '#7b421b', '#36180b', '#9a6235']);
  const candy = pool(new THREE.CapsuleGeometry(.09, .42, 3, 8), new THREE.MeshStandardMaterial({ roughness: .4 }), G, ['#fdf6e0', '#e2b04a', '#7fa877', '#b9502c', '#c7813f', '#f0a9a0']);
  const drops = pool(new THREE.SphereGeometry(.16, 8, 6), new THREE.MeshStandardMaterial({ color: '#6b3311', roughness: .15 }), 40, []);
  const ray = new THREE.Vector3(), v3 = new THREE.Vector3(), right = new THREE.Vector3(), upv = new THREE.Vector3(), back = new THREE.Vector3();
  function burst(x, y, count = 16) {
    ray.set((x / innerWidth) * 2 - 1, 1 - (y / innerHeight) * 2, .5).unproject(camera).sub(camera.position).normalize();
    const far = clamp(camera.position.length() * .09, 7, 26), k = far / 9; camera.matrixWorld.extractBasis(right, upv, back);
    for (let i = 0; i < count; i++) { const a = rnd() * 6.283, s = (1.5 + rnd() * 3.5) * k; v3.copy(right).multiplyScalar(Math.cos(a) * s).addScaledVector(upv, Math.sin(a) * s + 2.6 * k).addScaledVector(back, (rnd() - .4) * 2.5 * k); beans.throw(pos.copy(camera.position).addScaledVector(ray, far), v3, (.13 + rnd() * .13) * k, 9.5 * k); }
  }
  const sugarMat = new THREE.MeshStandardMaterial({ color: '#fffdf4', roughness: .85, bumpMap: speckle, bumpScale: 2 }), lumps = Array.from({ length: 6 }, () => { const m = new THREE.Mesh(new THREE.BoxGeometry(1.25, 1, 1.25), sugarMat); m.visible = false; m.userData.t = -1; scene.add(m); return m; });
  let lump = 0, dropAge = 9; const splashAt = (x, z, color, n = 26, k = 1) => { water.uniforms.uDrop.value.set(x, z, 0); dropAge = 0; drops.mesh.material.color.set(color); for (let i = 0; i < n; i++) { const a = rnd() * 6.283, s = (1 + rnd() * 2) * k; drops.throw(pos.set(x, .2, z), v3.set(Math.cos(a) * s, (3.5 + rnd() * 4) * k, Math.sin(a) * s), .6 + rnd() * .9, 11, 1.4); } };
  const sugar = () => { const m = lumps[lump++ % 6]; m.userData = { t: 0, x: 24.5 + rnd() * 4, z: -12.5 - rnd() * 4, w: 2 + rnd() * 3 }; m.visible = true; };
  let party = 0; const sprinkle = () => { party = 1.6; turnSpeed = 1.6; };

  /* ---------- the drink: a wave of colour from under the cezve ---------- */
  const TASTE = { coffee: ['#4a200a', '#c98d55', '#6b3311'], lemonade: ['#e0a010', '#ffe88a', '#f3bb22'] };
  let drink = 'coffee', wave = { r: -99, on: false };
  function serve(next, instant) {
    const u = water.uniforms, [body, foam, jet] = TASTE[next]; if (next === drink && !instant) return;
    u.uFrom.value.set(TASTE[drink][0]); u.uFoamA.value.set(TASTE[drink][1]); u.uTo.value.set(body); u.uFoamB.value.set(foam); streamU.uColor.value.set(jet); drink = next;
    wave = { r: instant ? 200 : 0, on: !instant }; U.uWave.value.set(SPLASH.x, SPLASH.z, wave.r, 0);
  }
  serve('coffee', true);
  function ripple(x = 0, z = 0) { U.uWave.value.x = x; U.uWave.value.y = z; } void ripple;

  /* ---------- size ---------- */
  let zoom = 1, ratio = full, odd = false, reflecting = false;
  function resize(k = zoom) { zoom = k; reflecting = false; renderer.setPixelRatio(ratio); renderer.setSize(innerWidth, innerHeight, false); cam.resize(k); haloU.uH.value = innerHeight * ratio; water.resize(innerWidth * ratio * .42, innerHeight * ratio * .42); }
  resize();

  /* ---------- frame ---------- */
  const sunDir = new THREE.Vector3(), lastSun = new THREE.Vector3(9, 9, 9), tint = C(); let last = 0, lastGrow = -1, first = true;
  const hidden = [vapour, halos, outside, beans.mesh, candy.mesh, spiral, city, inside];
  function render(s, t) {
    const dt = clamp(t - last, 0, .05); last = t; U.uTime.value = t;
    renderer.info.reset();
    cam.update(s, t); detail();
    /* hour */
    const d = readDay(s.hour), dusk = s.hour > 19.35, sweep = clamp((s.hour - 16.2) / 3.15, 0, 1);
    U.uNight.value = d.night; scene.fog.color.copy(d.horizon); water.uniforms.uFog.value.copy(d.horizon); scene.fog.density = water.uniforms.uFogDensity.value = lerp(.0052, .0014, smoothstep(camera.position.length(), 60, 190));
    if (dusk) sunDir.set(.45, .8, .5); else { const e = lerp(.92, .16, sweep), a = lerp(.95, -1.75, sweep * sweep * (3 - 2 * sweep)); sunDir.set(Math.sin(a) * Math.cos(e), Math.sin(e), Math.cos(a) * Math.cos(e)); } sunDir.normalize();
    const fade = smoothstep(Math.abs(s.hour - 19.35), .02, .7); sun.color.copy(d.sun); sun.intensity = d.power * fade; sun.position.copy(sunDir).multiplyScalar(130);
    sky.color.copy(d.ambient); sky.intensity = lerp(1.05, .38, d.night); sky.groundColor.set('#8a5c36').multiplyScalar(lerp(1, .35, d.night)); scene.environmentIntensity = d.env;
    skyU.uTop.value.copy(d.zenith); skyU.uLow.value.copy(d.horizon); skyU.uSun.value.copy(sunDir); skyU.uSunColor.value.copy(d.sun).multiplyScalar(fade); dome.position.copy(camera.position);
    const w = water.uniforms; w.uSun.value.copy(sunDir); w.uSunColor.value.copy(d.sun).multiplyScalar(d.power * fade * .5); w.uAmbient.value.copy(d.ambient).multiplyScalar(lerp(.95, .3, d.night));
    steamU.uTint.value.copy(d.ambient).lerp(tint.copy(d.horizon), .35).multiplyScalar(lerp(1.1, .55, d.night)); streamU.uLight.value.copy(d.ambient).multiplyScalar(lerp(1.25, .7, d.night));
    outside.visible = camera.position.length() > 44 || camera.position.y > 9;
    cafe.scale.setScalar(Math.max(.001, smoothstep(s.grow, .45, .8)));
    lit.emissiveIntensity = d.night * .55; for (const m of neon) m.emissiveIntensity = d.night * .5;
    /* growth and shadows */
    U.uGrow.value = s.grow; const still = s.hour < 17 ? 1 - smoothstep(s.hour, 15.2, 16.2) : smoothstep(s.hour, 19.6, 20.6); sun.shadow.intensity = smoothstep(s.grow, .9, 1) * still;
    if (first || (s.grow === 1 && lastGrow !== 1) || (still > 0 && sunDir.distanceToSquared(lastSun) > 4e-6)) { renderer.shadowMap.needsUpdate = true; lastSun.copy(sunDir); first = false; } lastGrow = s.grow;
    /* movers */
    turnSpeed += (.12 - turnSpeed) * Math.min(1, dt * .5); turn += turnSpeed * dt; donut.rotation.z = -turn;
    for (let i = 0; i < 9; i++) { const a = -turn + (i / 9) * 6.283; dummy.position.set(Math.cos(a) * 6.55, Math.sin(a) * 6.55, 0); dummy.rotation.set(0, 0, Math.sin(t * 1.3 + i) * .06 - (turnSpeed - .12) * .12); dummy.scale.setScalar(1); dummy.updateMatrix(); gondolas.setMatrixAt(i, dummy.matrix); } gondolas.instanceMatrix.needsUpdate = true;
    PLAN.boats.forEach(([x, z, r], i) => { const g = Math.sin(t * .13 + i * 2.1) * .7; eul.set(Math.sin(t * .8 + i) * .04, r + Math.sin(t * .3 + i) * .08, Math.sin(t * 1.1 + i * 1.7) * .05); m4.compose(pos.set(x + Math.sin(r) * g, -.16 + Math.sin(t * 1.2 + i) * .04, z + Math.cos(r) * g), quat.setFromEuler(eul), scl.setScalar(1)); boats.setMatrixAt(i, m4); }); boats.instanceMatrix.needsUpdate = true;
    for (const [h, m] of hands) { m.rotation.z = -(s.hour % 1) * Math.PI * 2; h.rotation.z = -((s.hour % 12) / 12) * Math.PI * 2; }
    /* bean */
    const p1 = s.p[1], open = smoothstep(p1, .34, .72), go = smoothstep(p1, -.2, .5), B = bean.root;
    B.position.y = 5.25 + Math.sin(t * .9) * .1; B.rotation.set(0, lerp(-2.9, -.68, go) + Math.sin(t * .5) * .06, -.16 * (1 - open));
    for (const [half, q] of [[bean.l, -1], [bean.r, 1]]) { half.position.set(q * open * 1.08, 0, -open * .3); half.rotation.set(0, q * open * 1.0, q * open * .15); }
    bean.detail(open); roastBean.detail(0); inside.visible = open > .02; inside.scale.setScalar(.01 + open * 2.35); inside.position.set(px, B.position.y, pz); inside.rotation.y = -.68 + (1 - open) * -2.6 + Math.sin(t * .7) * .12; inside.position.x += Math.sin(-.68) * open * 1.1; inside.position.z += Math.cos(-.68) * open * 1.1;
    /* roast */
    const p2 = s.p[2], k = smoothstep(p2, .12, .85); roastAt(k, roastBean.a.color); roastBean.b.color.copy(roastBean.a.color).offsetHSL(0, 0, .1); roastBean.a.roughness = lerp(.62, .2, k);
    roastBean.root.position.set(TRAY.x, TRAY.y + 2.5 + Math.sin(t) * .1, TRAY.z); roastBean.root.rotation.set(.12, p2 * 6.283 + t * .15 - .6, -.32); roastBean.root.visible = s.section >= 1 && s.section <= 3;
    spiral.visible = p2 > -.45 && p2 < 1.4; if (spiral.visible) { for (let i = 0; i < SPIN; i++) { const q = (i / SPIN + t * .035 + p2 * .5) % 1, a = q * 13 + i * .02, r = lerp(.35, 1.75, Math.sin(Math.min(1, q * 1.3) * 1.5708)); dummy.position.set(TRAY.x + Math.cos(a) * r, lerp(TRAY.y + 5.6, TRAY.y - .95, q), TRAY.z + Math.sin(a) * r); dummy.rotation.set(a * 2, a, i); dummy.scale.setScalar(.17 * Math.min(1, q * 9, (1 - q) * 14)); dummy.updateMatrix(); spiral.setMatrixAt(i, dummy.matrix); spiral.setColorAt(i, roastAt(clamp(k * .75 + q * .3, 0, 1), tint)); } spiral.instanceMatrix.needsUpdate = spiral.instanceColor.needsUpdate = true; }
    /* pour */
    pour.rotation.z = lerp(.15, TILT, s.pour) + Math.sin(t * .8) * .012; stream.visible = s.pour > .92;
    if (wave.on) { wave.r += dt * (9 + wave.r * .32); U.uWave.value.z = wave.r; U.uWave.value.w = smoothstep(wave.r, 0, 6) * (1 - smoothstep(wave.r, 62, 92)); if (wave.r > 95) { wave.on = false; U.uWave.value.w = 0; } }
    dropAge += dt; w.uDrop.value.z = dropAge;
    for (const m of lumps) { const u = m.userData; if (u.t < 0) continue; u.t += dt; const y = 15 - 9 * u.t * u.t; if (y > -.3) { m.position.set(u.x, y, u.z); m.rotation.set(u.t * u.w, u.t * u.w * .7, .3); } else { u.t = -1; m.visible = false; splashAt(u.x, u.z, TASTE[drink][2]); } }
    if (party > 0) { party -= dt; for (let i = 0; i < 2; i++) { const a = rnd() * 6.283, c = Math.cos(a), q = Math.sin(a); v3.set(c * 5.5, q * 5.5, 1.6).applyAxisAngle(UP, wheel.rotation.y); candy.throw(pos.copy(wheel.position).add(v3), v3.multiplyScalar(.9).setY(q * 5 + 4), .75 + rnd() * .5, 7, 3); } }
    beans.step(dt); candy.step(dt); drops.step(dt);
    if (outside.visible) sway(t);
    /* draw */
    const high = Math.max(camera.position.length() - 52, (camera.position.y - 11) * 3), mirror = 1 - smoothstep(high, 0, 14); // from far above the coffee is too small to mirror anything
    w.uReflect.value = mirror; if (mirror > 0 && (ratio === full || !reflecting || (odd = !odd))) { nearby(); twin.visible = true; water.reflect(camera, hidden); twin.visible = false; } reflecting = mirror > 0; // a slow card refreshes the ripples' picture every other frame
    renderer.render(scene, camera);
  }

  // A graphics card that cannot keep up gets slightly fewer pixels, never simpler models. Judged by the frames actually shown.
  const lowest = Math.min(full, Math.max(1, full * .6)), pace = [];
  function keepUp(ms) {
    if (ms > 120 || ratio <= lowest) { pace.length = 0; return; } // a hidden tab or a one-off pause says nothing about the card
    pace.push(ms); if (pace.length < 45) return;
    const typical = pace.sort((a, b) => a - b)[27]; pace.length = 0;
    if (typical > 18.5) { ratio = Math.max(lowest, ratio * (typical > 26 ? .8 : .9)); resize(); }
  }

  /* compile and upload everything while the loader is on screen */
  async function warmUp(s) {
    const pause = () => new Promise((r) => setTimeout(r, 0)), shown = new Map(); scene.traverse((o) => shown.set(o, o.visible));
    scene.traverse((o) => { o.visible = true; }); cam.update(s, 0); await renderer.compileAsync(scene, camera); onStep(); await pause();
    renderer.shadowMap.needsUpdate = true; renderer.render(scene, camera); onStep(); await pause();
    water.reflect(camera, []); onStep(); await pause();
    shown.forEach((v, o) => (o.visible = v)); first = true;
  }
  return { render, resize, keepUp, warmUp, burst, sugar, sprinkle, serve, camera, parts: { renderer, scene, city, twin, water, dome, vapour, sun }, info: () => ({ ratio, programs: renderer.info.programs.length, calls: renderer.info.render.calls, triangles: renderer.info.render.triangles }) };
}
