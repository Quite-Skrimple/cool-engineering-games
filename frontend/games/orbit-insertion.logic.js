// Two-body physics for Orbit Insertion. The planet sits at (0, 0); distances in pixels, time in seconds.

export const MU = 990000;
export const PLANET = 60;
export const ESCAPE = 520;
export const THRUST = 26;

const circularSpeed = (r) => Math.sqrt(MU / r);
/** Speed at radius r on an ellipse whose closest and farthest points are rp and ra. */
const ellipseSpeed = (r, rp, ra) => Math.sqrt(MU * (2 / r - 2 / (rp + ra)));

export const LEVELS = [
  { goal: "Your rocket is climbing but will fall back. Burn prograde near the top (apoapsis) until the low point (periapsis) is inside the green band.",
    band: [125, 230], fuel: 45,
    // on the way up: farthest point 170, closest point inside the planet
    start: () => climbing(170, 40) },
  { goal: "Move from the low orbit to the high one: burn prograde, coast to the top, burn prograde again.",
    band: [210, 240], fuel: 36,
    start: () => ({ x: 110, y: 0, vx: 0, vy: -circularSpeed(110) }) },
  { goal: "Come down to the lower orbit: burn retrograde, coast to the bottom, burn retrograde again.",
    band: [105, 125], fuel: 36,
    start: () => ({ x: 220, y: 0, vx: 0, vy: -circularSpeed(220) }) },
];

function climbing(ra, rp) {
  // run the ellipse backwards from its highest point for a while, so the craft starts on the way up
  let state = { x: -ra, y: 0, vx: 0, vy: -ellipseSpeed(ra, rp, ra) };
  for (let i = 0; i < 576; i++) state = step(state, 1 / 240);
  return { x: state.x, y: state.y, vx: -state.vx, vy: -state.vy };
}

/** Advances by dt seconds. burn is +1 prograde, -1 retrograde, 0 coasting. */
export function step(state, dt, burn = 0) {
  const gravity = (x, y) => { const r = Math.hypot(x, y); return [-MU * x / (r * r * r), -MU * y / (r * r * r)]; };
  let { x, y, vx, vy } = state;
  const speed = Math.hypot(vx, vy) || 1;
  const push = burn * THRUST * dt;
  vx += push * vx / speed;
  vy += push * vy / speed;
  // velocity Verlet keeps orbits from drifting
  const [ax, ay] = gravity(x, y);
  x += vx * dt + ax * dt * dt / 2;
  y += vy * dt + ay * dt * dt / 2;
  const [bx, by] = gravity(x, y);
  vx += (ax + bx) * dt / 2;
  vy += (ay + by) * dt / 2;
  return { x, y, vx, vy };
}

/** The orbit the craft is on if the engine stays off. */
export function orbit({ x, y, vx, vy }) {
  const r = Math.hypot(x, y);
  const v2 = vx * vx + vy * vy;
  const energy = v2 / 2 - MU / r;
  const h = x * vy - y * vx;
  const rv = x * vx + y * vy;
  const ex = ((v2 - MU / r) * x - rv * vx) / MU;
  const ey = ((v2 - MU / r) * y - rv * vy) / MU;
  const e = Math.hypot(ex, ey);
  const p = h * h / MU;
  return { r, speed: Math.sqrt(v2), e, p, argument: Math.atan2(ey, ex), periapsis: p / (1 + e), apoapsis: energy < 0 ? p / (1 - e) : Infinity };
}

export const inBand = (level, o) => o.periapsis >= level.band[0] && o.apoapsis <= level.band[1];
