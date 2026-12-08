// Circuits for Logic Gate Lab. A gate's inputs name either a switch or an earlier gate.

export const GATES = {
  AND: (a, b) => a & b,
  OR: (a, b) => a | b,
  XOR: (a, b) => a ^ b,
  NAND: (a, b) => 1 - (a & b),
  NOR: (a, b) => 1 - (a | b),
  BUF: (a) => a,
  NOT: (a) => 1 - a,
};

export const choicesFor = (gate) => (gate.in.length === 1 ? ["BUF", "NOT"] : ["AND", "OR", "XOR", "NAND", "NOR"]);

export const LEVELS = [
  { title: "Both switches", goal: "Light the lamp only when A and B are both on.",
    inputs: ["A", "B"], gates: [{ id: "g1", in: ["A", "B"] }], outputs: { Lamp: "g1" },
    target: ([a, b]) => ({ Lamp: a & b }) },
  { title: "Stairway light", goal: "Light the lamp when exactly one switch is on, like a light with a switch at each end of a stair.",
    inputs: ["A", "B"], gates: [{ id: "g1", in: ["A", "B"] }], outputs: { Lamp: "g1" },
    target: ([a, b]) => ({ Lamp: a ^ b }) },
  { title: "Interlock", goal: "B runs the lamp only while the guard switch A is off.",
    inputs: ["A", "B"], gates: [{ id: "n1", in: ["A"] }, { id: "g1", in: ["n1", "B"] }], outputs: { Lamp: "g1" },
    target: ([a, b]) => ({ Lamp: (1 - a) & b }) },
  { title: "Override", goal: "Light the lamp when A and B are both on, or whenever the override C is on.",
    inputs: ["A", "B", "C"], gates: [{ id: "g1", in: ["A", "B"] }, { id: "g2", in: ["g1", "C"] }], outputs: { Lamp: "g2" },
    target: ([a, b, c]) => ({ Lamp: (a & b) | c }) },
  { title: "Majority vote", goal: "Three sensors vote: light the lamp when at least two agree it is on.",
    inputs: ["A", "B", "C"],
    gates: [{ id: "g1", in: ["A", "B"] }, { id: "g2", in: ["A", "B"] }, { id: "g3", in: ["g2", "C"] }, { id: "g4", in: ["g1", "g3"] }],
    outputs: { Lamp: "g4" },
    target: ([a, b, c]) => ({ Lamp: a + b + c >= 2 ? 1 : 0 }) },
  { title: "Half adder", goal: "Add two bits: Sum and Carry.",
    inputs: ["A", "B"], gates: [{ id: "g1", in: ["A", "B"] }, { id: "g2", in: ["A", "B"] }], outputs: { Sum: "g1", Carry: "g2" },
    target: ([a, b]) => ({ Sum: a ^ b, Carry: a & b }) },
  { title: "Full adder", goal: "Add two bits and the carry from the column before.",
    inputs: ["A", "B", "C"],
    gates: [{ id: "g1", in: ["A", "B"] }, { id: "g2", in: ["g1", "C"] }, { id: "g3", in: ["A", "B"] }, { id: "g4", in: ["g1", "C"] }, { id: "g5", in: ["g3", "g4"] }],
    outputs: { Sum: "g2", Carry: "g5" },
    target: ([a, b, c]) => ({ Sum: a ^ b ^ c, Carry: a + b + c >= 2 ? 1 : 0 }) },
];

/** Signal on every switch and gate for one set of switch positions. */
export function run(level, types, switches) {
  const value = Object.fromEntries(level.inputs.map((name, i) => [name, switches[i]]));
  for (const gate of level.gates) value[gate.id] = GATES[types[gate.id]](...gate.in.map((from) => value[from]));
  return value;
}

export function truthTable(level, types) {
  return Array.from({ length: 2 ** level.inputs.length }, (_, row) => {
    const switches = level.inputs.map((_, i) => (row >> (level.inputs.length - 1 - i)) & 1);
    const value = run(level, types, switches);
    const wanted = level.target(switches);
    const got = Object.fromEntries(Object.entries(level.outputs).map(([name, gate]) => [name, value[gate]]));
    return { switches, wanted, got, ok: Object.keys(wanted).every((name) => wanted[name] === got[name]) };
  });
}

export const solved = (level, types) => truthTable(level, types).every((row) => row.ok);

/** A starting choice for every gate that does not already solve the level. */
export function startingTypes(level) {
  const types = Object.fromEntries(level.gates.map((gate) => [gate.id, choicesFor(gate)[0]]));
  if (solved(level, types)) {
    const last = level.gates[level.gates.length - 1];
    types[last.id] = choicesFor(last)[1];
  }
  return types;
}
