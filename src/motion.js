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
// It changes its mind only when the scroll really turns back, not while it rests or jitters.
export function createGates(zones, commit = 0.25) {
  const gates = zones.map(([a, b]) => ({ a, b, edge: (b - a) * commit, far: false, turn: a }));
  return (raw) => {
    let goal = raw;
    for (const g of gates) {
      if (raw <= g.a) { g.far = false; g.turn = g.a; continue; }
      if (raw >= g.b) { g.far = true; g.turn = g.b; continue; }
      g.turn = g.far ? Math.max(g.turn, raw) : Math.min(g.turn, raw);
      if (g.far ? raw < g.b - g.edge && raw < g.turn - g.edge / 2 : raw > g.a + g.edge && raw > g.turn + g.edge / 2) { g.far = !g.far; g.turn = raw; }
      goal = g.far ? g.b : g.a;
    }
    return goal;
  };
}
