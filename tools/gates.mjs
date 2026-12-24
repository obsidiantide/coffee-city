// node tools/gates.mjs — stopping inside a transition must always finish it, in both directions
import assert from 'node:assert/strict';
import { createPlayhead, createGates } from '../src/motion.js';
for (const hz of [30, 60, 144]) {
  const rest = (from, raw) => { const h = createPlayhead(), g = createGates([[3, 4.3], [7.3, 8.6]]); g(from); h.jump(from); for (let i = 0; i < hz * 4; i++) h.step(g(raw), 1 / hz); return +h.x.toFixed(2); };
  assert.equal(rest(6, 7.4), 7.3);   // barely touched: goes back
  assert.equal(rest(6, 7.8), 8.6);   // committed: plays to the end
  assert.equal(rest(9, 8.5), 8.6);
  assert.equal(rest(9, 8.0), 7.3);   // same on the way up
  assert.equal(rest(0, 6), 6);
}
console.log('gates ok');
