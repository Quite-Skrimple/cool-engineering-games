// A pipe piece is a set of openings: N=1, E=2, S=4, W=8.
// Every puzzle starts as a random tree that reaches all cells, so it can always be solved.

export const LEVELS = [
  { size: 4, seconds: 90 },
  { size: 5, seconds: 120 },
  { size: 6, seconds: 180 },
  { size: 7, seconds: 240 },
];

const SIDES = [
  { bit: 1, dx: 0, dy: -1, back: 4 },
  { bit: 2, dx: 1, dy: 0, back: 8 },
  { bit: 4, dx: 0, dy: 1, back: 1 },
  { bit: 8, dx: -1, dy: 0, back: 2 },
];

export const turn = (mask) => ((mask << 1) | (mask >> 3)) & 15;
export const openings = (mask) => SIDES.filter((side) => mask & side.bit).length;

export function build(size, random = Math.random) {
  const cells = new Array(size * size).fill(0);
  const source = Math.floor(size / 2) * size;
  const seen = new Set([source]);
  // grow the tree from any cell already reached, which gives plenty of branches (and so plenty of tanks)
  for (;;) {
    const edges = [];
    for (const at of seen) {
      if (openings(cells[at]) >= 3) continue; // no four-way pieces: turning one does nothing
      const x = at % size, y = Math.floor(at / size);
      for (const side of SIDES) {
        const nx = x + side.dx, ny = y + side.dy;
        if (nx >= 0 && nx < size && ny >= 0 && ny < size && !seen.has(ny * size + nx)) edges.push({ at, to: ny * size + nx, side });
      }
    }
    if (!edges.length) break;
    const { at, to, side } = edges[Math.floor(random() * edges.length)];
    cells[at] |= side.bit;
    cells[to] |= side.back;
    seen.add(to);
  }
  if (seen.size < size * size) return build(size, random); // the three-way limit boxed some cells in
  const tanks = cells.map((_, i) => i).filter((i) => i !== source && openings(cells[i]) === 1);
  return { size, source, tanks, solution: cells };
}

export function scramble(puzzle, random = Math.random) {
  const cells = puzzle.solution.map((mask) => {
    let turned = mask;
    for (let i = Math.floor(random() * 4); i > 0; i--) turned = turn(turned);
    return turned;
  });
  return flow(puzzle, cells).complete ? scramble(puzzle, random) : cells;
}

/** Which cells have water, and whether the puzzle is finished: everything wet and nothing leaking. */
export function flow(puzzle, cells) {
  const { size, source } = puzzle;
  const wet = new Set([source]);
  const queue = [source];
  let leaks = 0;
  while (queue.length) {
    const at = queue.shift();
    const x = at % size, y = Math.floor(at / size);
    for (const side of SIDES) {
      if (!(cells[at] & side.bit)) continue;
      const nx = x + side.dx, ny = y + side.dy;
      const to = ny * size + nx;
      if (nx < 0 || nx >= size || ny < 0 || ny >= size || !(cells[to] & side.back)) { leaks++; continue; }
      if (!wet.has(to)) { wet.add(to); queue.push(to); }
    }
  }
  return { wet, leaks, complete: wet.size === size * size && leaks === 0 };
}
