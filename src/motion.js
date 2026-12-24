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
