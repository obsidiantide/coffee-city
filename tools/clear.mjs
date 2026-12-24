// node tools/clear.mjs — flies the whole path and checks that the camera never enters a building, a bridge or the water,
// and that its speed never jumps from one moment to the next.
import { readFileSync } from 'node:fs';
const read = (f) => JSON.parse(readFileSync(new URL('../src/' + f, import.meta.url)));
const PLAN = read('city.json'), PATH = read('path.json');
const src = readFileSync(new URL('../src/flight.js', import.meta.url), 'utf8');
const body = src.slice(src.indexOf('const KEYS'), src.indexOf('export function createCamera')).replace('export ', '');
const flightAt = new Function('PATH', body + '; return flightAt;')(PATH);

// half-width and height of each kind, a little generous
const SIZE = { cuphouse: [2.4, 3.3], cuptower: [2.4, 7.6], cezve: [2.2, 6.4], moka: [2.2, 9], sugar: [2, 5.8], press: [2, 8.2], armudu: [2.1, 5], wafer2: [1.6, 5.4], wafer3: [1.5, 6.6], choc3: [1.8, 5.5], choc4: [1.7, 6.8], arch3: [1.9, 5.6], arch2: [1.6, 4.4], kiosk: [1.2, 3.4], tree1: [.9, 2.6], tree2: [.9, 2.6], lamp: [.25, 2.7], terrace: [.8, 2] };
const solids = PLAN.items.filter((i) => SIZE[i[0]]).map(([k, x, z, , s]) => ({ k, x, z, r: SIZE[k][0] * s, h: .8 + SIZE[k][1] * s }));
const m = PLAN.marks; solids.push({ k: 'plinth', x: m.plinth[0], z: m.plinth[1], r: 3.7, h: 8.5 }, { k: 'cafe', x: m.cafe[0], z: m.cafe[1], r: 5, h: 6 }, { k: 'clock', x: m.clock[0], z: m.clock[1], r: 1.7, h: 15 });
PLAN.boats.forEach(([x, z]) => solids.push({ k: 'boat', x, z, r: 1.2, h: 2.6 }));
for (const [x, z, a, s] of PLAN.bridges) for (let i = 0; i <= 40; i++) { // the croissants: spheres along the arch
  const q = (i / 40 - .5) * 2.5, u = 6.4 * Math.sin(q) / Math.sin(1.25) * s, y = .8 + 6.6 * (Math.cos(q) - Math.cos(1.25)) / (1 - Math.cos(1.25)) - .5, r = (1.05 * (1 - Math.abs(i / 20 - 1) ** 2.2) + .6) * 1.12;
  solids.push({ k: 'croissant', x: x + Math.cos(a) * u, z: z - Math.sin(a) * u, y, r });
}
const end = PATH.keys.at(-1).t, N = 6000; let worst = { gap: 99 }, bad = 0, low = 99;
// speed is continuous if its largest step halves when the route is sampled twice as finely
const jump = (n) => { let p = null, v = null, most = 0; for (let i = 0; i <= n; i++) { const q = [...flightAt(end * i / n)].slice(0, 6); if (p) { const w = q.map((d, k) => (d - p[k]) * n / end); if (v) most = Math.max(most, Math.hypot(...w.map((d, k) => d - v[k]))); v = w; } p = q; } return most; };
const even = jump(6000) / jump(12000);
for (let i = 0; i <= N; i++) {
  const t = end * i / N, [x, y, z] = flightAt(t), inCity = Math.hypot(x, z) < 50; low = Math.min(low, inCity ? y : 99);
  for (const o of solids) {
    const gap = o.y !== undefined ? Math.hypot(x - o.x, y - o.y, z - o.z) - o.r : Math.max(Math.hypot(x - o.x, z - o.z) - o.r, y - o.h);
    if (gap < worst.gap) worst = { gap: +gap.toFixed(2), what: o.k, t: +t.toFixed(2) }; if (gap < .4) bad++;
  }
}
console.log('closest pass', worst, '| lowest over water', low.toFixed(2), '| speed step ratio (2 = continuous)', even.toFixed(2));
if (bad || low < 1.5 || even < 1.8) { console.log('FAIL', { bad }); process.exit(1); }
console.log('ok');
