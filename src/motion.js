// The playhead. Scrolling only says where the story should go; this decides how it gets there.
// A critically damped spring keeps both position AND speed continuous, so separate wheel
// notches blend into one movement. Exact solution: same motion at 30, 60, 144 Hz.
export function createPlayhead({ omega = 5, maxSpeed = 6 } = {}) {
  const reach = (2 * maxSpeed) / omega; // how far ahead the spring may look: caps the speed
  const s = { x: 0, v: 0 };
  s.step = (target, dt) => {
    const goal = s.x + Math.max(-reach, Math.min(reach, target - s.x));
    const d = s.x - goal, e = Math.exp(-omega * dt), k = (s.v + omega * d) * dt;
    s.v = (s.v - omega * k) * e;
    s.x = goal + (d + k) * e;
    if (Math.abs(target - s.x) < 1e-4 && Math.abs(s.v) < 1e-4) { s.x = target; s.v = 0; }
    return s.x;
  };
  s.jump = (x) => { s.x = x; s.v = 0; };
  return s;
}

// Transitions are never left half-way: a quarter of the way in, the playhead is sent to the far side.
export function createGates(zones, commit = 0.25) {
  const side = zones.map(() => 0);
  return (raw) => {
    for (let i = 0; i < zones.length; i++) {
      const [a, b] = zones[i], edge = (b - a) * commit;
      if (raw <= a) side[i] = 0;
      else if (raw >= b) side[i] = 1;
      else { if (!side[i] && raw > a + edge) side[i] = 1; else if (side[i] && raw < b - edge) side[i] = 0; return side[i] ? b : a; }
    }
    return raw;
  };
}
