// Networks and routing for Packet Router. Link latency is in milliseconds.

const node = (id, x, y) => ({ id, x, y });
const link = (a, b, ms) => ({ a, b, ms });

export const LEVELS = [
  { packets: 6, needed: 5, failChance: 0.25, repairAfter: 3,
    nodes: [node("A", 90, 250), node("B", 300, 100), node("C", 300, 400), node("D", 600, 100), node("E", 600, 400), node("F", 840, 250)],
    links: [link("A", "B", 3), link("A", "C", 4), link("B", "C", 2), link("B", "D", 4), link("C", "E", 3), link("D", "E", 2), link("D", "F", 3), link("E", "F", 4)] },
  { packets: 8, needed: 6, failChance: 0.4, repairAfter: 4,
    nodes: [node("A", 80, 250), node("B", 240, 90), node("C", 250, 400), node("D", 440, 240), node("E", 460, 70), node("F", 450, 430), node("G", 660, 120), node("H", 670, 370), node("I", 860, 250)],
    links: [link("A", "B", 4), link("A", "C", 3), link("A", "D", 7), link("B", "E", 3), link("B", "D", 3), link("C", "D", 4), link("C", "F", 3), link("D", "G", 4), link("D", "H", 3), link("E", "G", 3), link("F", "H", 4), link("G", "H", 2), link("G", "I", 4), link("H", "I", 3)] },
  { packets: 10, needed: 8, failChance: 0.55, repairAfter: 5,
    nodes: [node("A", 70, 250), node("B", 200, 90), node("C", 200, 410), node("D", 330, 230), node("E", 420, 80), node("F", 420, 420), node("G", 520, 260), node("H", 640, 100), node("I", 640, 410), node("J", 750, 250), node("K", 880, 120), node("L", 880, 380)],
    links: [link("A", "B", 4), link("A", "C", 4), link("A", "D", 5), link("B", "D", 3), link("B", "E", 4), link("C", "D", 3), link("C", "F", 4), link("D", "G", 3), link("E", "G", 4), link("E", "H", 3), link("F", "G", 3), link("F", "I", 4), link("G", "H", 4), link("G", "I", 3), link("G", "J", 4), link("H", "J", 3), link("H", "K", 4), link("I", "J", 3), link("I", "L", 4), link("J", "K", 3), link("J", "L", 3), link("K", "L", 5)] },
];

export const other = (l, id) => (l.a === id ? l.b : l.a);
export const linksFrom = (network, id, down) => network.links.filter((l, i) => !down.has(i) && (l.a === id || l.b === id));

/** Shortest latency from one router to another over the links that are up (Infinity if cut off). */
export function shortest(network, from, to, down = new Set()) {
  const best = new Map([[from, 0]]);
  const open = new Set([from]);
  while (open.size) {
    const at = [...open].reduce((a, b) => (best.get(a) <= best.get(b) ? a : b));
    open.delete(at);
    if (at === to) return best.get(at);
    for (const l of linksFrom(network, at, down)) {
      const next = other(l, at);
      const cost = best.get(at) + l.ms;
      if (cost < (best.get(next) ?? Infinity)) { best.set(next, cost); open.add(next); }
    }
  }
  return Infinity;
}

export const ttlFor = (optimal) => Math.ceil(optimal * 1.5) + 2;

/** A packet between two routers that are not neighbours. */
export function newPacket(network, down, random = Math.random) {
  for (;;) {
    const from = network.nodes[Math.floor(random() * network.nodes.length)].id;
    const to = network.nodes[Math.floor(random() * network.nodes.length)].id;
    if (from === to || network.links.some((l) => (l.a === from && l.b === to) || (l.a === to && l.b === from))) continue;
    const optimal = shortest(network, from, to, down);
    if (optimal === Infinity) continue;
    return { at: from, from, to, used: 0, optimal, ttl: ttlFor(optimal) };
  }
}

/**
 * Picks a link to break, if any. Only links that still leave this packet a way to arrive in time
 * are candidates, so a failure forces a new route but never makes delivery impossible.
 */
export function failure(network, down, packet, failChance, random = Math.random) {
  if (random() >= failChance) return null;
  const candidates = network.links.map((_, i) => i).filter((i) => !down.has(i))
    .filter((i) => packet.used + shortest(network, packet.at, packet.to, new Set([...down, i])) <= packet.ttl);
  return candidates.length ? candidates[Math.floor(random() * candidates.length)] : null;
}
