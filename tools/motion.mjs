// node tools/motion.mjs — how uneven is the motion while someone turns a mouse wheel steadily?
// ripple = (fastest - slowest frame) / average, 0 is perfectly even
import { createPlayhead } from '../src/motion.js';
const PX = 945 * 0.64; // pixels per timeline unit at 1512x945
function run(gapMs, follow) {
  let target = 0; const speeds = []; let last = 0, next = 0;
  for (let f = 0; f < 60 * 6; f++) { const t = (f * 1000) / 60; if (t >= next) { target += 100; next += gapMs; } const x = follow(target, 1 / 60); if (t > 3000) speeds.push(x - last); last = x; }
  const avg = speeds.reduce((a, b) => a + b) / speeds.length; return (Math.max(...speeds) - Math.min(...speeds)) / avg;
}
const glide = (lerp) => { let x = 0; return (t, dt) => (x += (t - x) * (1 - Math.exp(-lerp * 60 * dt))); };
const spring = (omega) => { const h = createPlayhead({ omega }); return (t, dt) => h.step(t / PX, dt) * PX; };
for (const gap of [80, 150, 250, 400]) console.log(`notch every ${gap} ms`, 'before', run(gap, glide(.085)).toFixed(2), ...[4, 5, 6, 8].flatMap((o) => ['w' + o, run(gap, spring(o)).toFixed(2)]));
