// Truss analysis for Bridge Builder (direct stiffness method). Units: grid squares and kilonewtons.
// The road runs along y = 0 from x = 0 to x = span; y grows downwards.

export const LEVELS = [
  { span: 4, truck: 80, budget: 11, cliffAnchors: true },
  { span: 6, truck: 90, budget: 17, cliffAnchors: true },
  { span: 6, truck: 90, budget: 19, cliffAnchors: false },
  { span: 8, truck: 100, budget: 23, cliffAnchors: true },
];

export const DEPTH = 2;
export const MAX_LENGTH = 2.3;
const TENSION_LIMIT = 220;
const COMPRESSION_LIMIT = 220;
const WEIGHT_PER_UNIT = 2;

export const key = (p) => `${p.x},${p.y}`;
export const length = (m) => Math.hypot(m.b.x - m.a.x, m.b.y - m.a.y);

export function deck(level) {
  return Array.from({ length: level.span }, (_, x) => ({ a: { x, y: 0 }, b: { x: x + 1, y: 0 }, road: true }));
}

export function isAnchor(level, p) {
  const onBank = p.x === 0 || p.x === level.span;
  return onBank && (p.y === 0 || (level.cliffAnchors && p.y === DEPTH));
}

/** Long thin members buckle sooner when squeezed than they snap when stretched. */
export function capacity(member, force) {
  if (force >= 0) return TENSION_LIMIT;
  const l = length(member);
  return l <= 1 ? COMPRESSION_LIMIT : COMPRESSION_LIMIT / (l * l * 0.75);
}

/** Beams with a free end carry nothing, so they are left out of the analysis. */
function pruneLooseEnds(level, members) {
  let kept = members;
  for (;;) {
    const degree = new Map();
    for (const m of kept) for (const p of [m.a, m.b]) degree.set(key(p), (degree.get(key(p)) || 0) + 1);
    const loose = (p) => degree.get(key(p)) === 1 && !isAnchor(level, p);
    const next = kept.filter((m) => m.road || (!loose(m.a) && !loose(m.b)));
    if (next.length === kept.length) return kept;
    kept = next;
  }
}

function solve(matrix, vector) {
  const n = vector.length;
  const largest = matrix.reduce((most, row, i) => Math.max(most, Math.abs(row[i])), 1);
  for (let col = 0; col < n; col++) {
    let pivot = col;
    for (let r = col + 1; r < n; r++) if (Math.abs(matrix[r][col]) > Math.abs(matrix[pivot][col])) pivot = r;
    if (Math.abs(matrix[pivot][col]) < largest * 1e-9) return null; // something can move freely
    [matrix[col], matrix[pivot]] = [matrix[pivot], matrix[col]];
    [vector[col], vector[pivot]] = [vector[pivot], vector[col]];
    for (let r = col + 1; r < n; r++) {
      const f = matrix[r][col] / matrix[col][col];
      if (!f) continue;
      for (let c = col; c < n; c++) matrix[r][c] -= f * matrix[col][c];
      vector[r] -= f * vector[col];
    }
  }
  const out = new Array(n).fill(0);
  for (let r = n - 1; r >= 0; r--) {
    let sum = vector[r];
    for (let c = r + 1; c < n; c++) sum -= matrix[r][c] * out[c];
    out[r] = sum / matrix[r][r];
  }
  return out;
}

/**
 * Forces in every member with the truck at truckX.
 * Returns { stable: false } if the structure is a mechanism, otherwise
 * { stable: true, results: [{ member, force, use }], displacement: Map }.
 */
export function analyse(level, beams, truckX) {
  const members = pruneLooseEnds(level, [...deck(level), ...beams]);
  const index = new Map();
  for (const m of members) for (const p of [m.a, m.b]) if (!isAnchor(level, p) && !index.has(key(p))) index.set(key(p), index.size);

  const size = index.size * 2;
  const stiffness = Array.from({ length: size }, () => new Array(size).fill(0));
  const load = new Array(size).fill(0);
  const push = (p, down) => { const i = index.get(key(p)); if (i !== undefined) load[2 * i + 1] += down; };

  for (const m of members) {
    const l = length(m);
    const c = (m.b.x - m.a.x) / l, s = (m.b.y - m.a.y) / l;
    const k = 1000 / l;
    const direction = [-c, -s, c, s];
    const ia = index.get(key(m.a)), ib = index.get(key(m.b));
    const dof = [ia === undefined ? -1 : 2 * ia, ia === undefined ? -1 : 2 * ia + 1, ib === undefined ? -1 : 2 * ib, ib === undefined ? -1 : 2 * ib + 1];
    for (let r = 0; r < 4; r++) for (let q = 0; q < 4; q++) if (dof[r] >= 0 && dof[q] >= 0) stiffness[dof[r]][dof[q]] += k * direction[r] * direction[q];
    push(m.a, WEIGHT_PER_UNIT * l / 2);
    push(m.b, WEIGHT_PER_UNIT * l / 2);
  }

  if (truckX >= 0 && truckX <= level.span) {
    const left = Math.min(Math.floor(truckX), level.span - 1);
    const share = truckX - left;
    push({ x: left, y: 0 }, level.truck * (1 - share));
    push({ x: left + 1, y: 0 }, level.truck * share);
  }

  const u = solve(stiffness, load);
  if (!u) return { stable: false };

  const displacement = new Map();
  for (const [k, i] of index) displacement.set(k, { x: u[2 * i], y: u[2 * i + 1] });
  const at = (p) => displacement.get(key(p)) || { x: 0, y: 0 };
  const results = members.map((member) => {
    const l = length(member);
    const c = (member.b.x - member.a.x) / l, s = (member.b.y - member.a.y) / l;
    const force = (1000 / l) * ((at(member.b).x - at(member.a).x) * c + (at(member.b).y - at(member.a).y) * s);
    return { member, force, use: Math.abs(force) / capacity(member, force) };
  });
  return { stable: true, results, displacement };
}

/** Drives the truck across in small steps. */
export function crossing(level, beams) {
  let worst = 0;
  for (let x = 0; x <= level.span; x += 0.25) {
    const state = analyse(level, beams, x);
    if (!state.stable) return { passed: false, reason: "unstable", at: x };
    for (const r of state.results) {
      worst = Math.max(worst, r.use);
      if (r.use > 1) return { passed: false, reason: r.force > 0 ? "snapped" : "buckled", at: x, member: r.member };
    }
  }
  return { passed: true, worst };
}
