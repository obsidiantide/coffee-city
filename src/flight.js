import * as THREE from 'three';
import PATH from './path.json';

// One uninterrupted flight. Each key is a moment on the timeline: where the camera is, what it looks at,
// how far the subject stands aside for the text (s), and the lens (f). Cubic Hermite with limited
// tangents: position and speed never jump, and it never overshoots between two keys.
const KEYS = PATH.keys, LANES = 8, rows = KEYS.map((k) => [...k.p, ...k.l, k.s ?? 0, k.f ?? 46]);
const slopes = rows.map((r, i) => r.map((v, n) => {
  if (!i || i === rows.length - 1) return 0;
  const h0 = KEYS[i].t - KEYS[i - 1].t, h1 = KEYS[i + 1].t - KEYS[i].t, d0 = (v - rows[i - 1][n]) / h0, d1 = (rows[i + 1][n] - v) / h1;
  if (d0 * d1 <= 0) return 0;
  const w0 = 2 * h1 + h0, w1 = h1 + 2 * h0; return (w0 + w1) / (w0 / d0 + w1 / d1);
}));
function keyed(t, row) {
  let i = 1; while (i < KEYS.length - 1 && KEYS[i].t < t) i++;
  const a = KEYS[i - 1], h = KEYS[i].t - a.t, u = Math.min(1, Math.max(0, (t - a.t) / h)), u2 = u * u, u3 = u2 * u;
  for (let n = 0; n < LANES; n++) row[n] = (2 * u3 - 3 * u2 + 1) * rows[i - 1][n] + (u3 - 2 * u2 + u) * h * slopes[i - 1][n] + (3 * u2 - 2 * u3) * rows[i][n] + (u3 - u2) * h * slopes[i][n];
  return row;
}
// The route is flown once in advance and rounded off with two running averages,
// so that turning and braking are as gradual as the movement itself.
const DT = 1 / 64, END = KEYS[KEYS.length - 1].t, COUNT = Math.ceil(END / DT) + 1;
let route = Array.from({ length: COUNT }, (_, i) => keyed(i * DT, new Float64Array(LANES)));
for (const half of [16, 16]) {
  const at = (i) => route[Math.min(COUNT - 1, Math.max(0, i))], acc = new Float64Array(LANES), next = [];
  for (let i = -half; i <= half; i++) for (let n = 0; n < LANES; n++) acc[n] += at(i)[n];
  for (let i = 0; i < COUNT; i++) { next.push(acc.map((v) => v / (2 * half + 1))); for (let n = 0; n < LANES; n++) acc[n] += at(i + half + 1)[n] - at(i - half)[n]; }
  route = next;
}
const out = new Float64Array(LANES);
export function flightAt(t) {
  const x = Math.min(COUNT - 1.001, Math.max(0, t / DT)), i = Math.floor(x), u = x - i;
  const a = route[Math.max(0, i - 1)], b = route[i], c = route[i + 1], d = route[Math.min(COUNT - 1, i + 2)];
  for (let n = 0; n < LANES; n++) out[n] = b[n] + .5 * u * (c[n] - a[n] + u * (2 * a[n] - 5 * b[n] + 4 * c[n] - d[n] + u * (3 * (b[n] - c[n]) + d[n] - a[n])));
  return out;
}

export function createCamera() {
  const camera = new THREE.PerspectiveCamera(46, 1.6, .35, 1500), eye = new THREE.Vector3(), aim = new THREE.Vector3(), side = new THREE.Vector3(), UP = new THREE.Vector3(0, 1, 0), dir = new THREE.Vector3();
  let k = 1;
  function update(s, t) {
    const f = flightAt(s.at); eye.set(f[0], f[1], f[2]); aim.set(f[3], f[4], f[5]);
    const reach = eye.distanceTo(aim); dir.subVectors(aim, eye).normalize(); side.crossVectors(dir, UP).normalize();
    // the pointer leans the camera around what it looks at; a drag looks around from where you are
    const lean = reach * .045; eye.addScaledVector(side, s.mouse.x * lean); eye.y += s.mouse.y * lean * .45 + Math.sin(t * .5) * reach * .0016; eye.y = Math.max(eye.y, eye.length() < 50 ? 1.5 : -44);
    dir.subVectors(aim, eye).applyAxisAngle(UP, -s.look.x).addScaledVector(UP, s.look.y * reach); camera.position.copy(eye); camera.lookAt(aim.copy(eye).add(dir));
    camera.fov = 2 * THREE.MathUtils.radToDeg(Math.atan(Math.tan(THREE.MathUtils.degToRad(f[7] / 2)) * (innerHeight / k) / 945)); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix();
    camera.projectionMatrix.elements[8] = -f[6] * Math.min(1, (1512 * k) / innerWidth); camera.projectionMatrixInverse.copy(camera.projectionMatrix).invert(); camera.updateMatrixWorld();
  }
  return { camera, update, resize: (zoom) => (k = zoom) };
}
