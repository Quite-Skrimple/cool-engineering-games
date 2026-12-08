import { $, say, pointOn, levelPicker } from "./common.js";
import { LEVELS, linksFrom, other, newPacket, failure } from "./packet-router.logic.js";

const canvas = $("#board");
const ctx = canvas.getContext("2d");
let level, down, packet, sent, delivered, busy, waiting;

function load(index) {
  level = LEVELS[index];
  down = new Map(); // link index -> hops until it is repaired
  sent = 0;
  delivered = 0;
  busy = false;
  clearTimeout(waiting);
  $("#next").hidden = true;
  say(`Deliver at least ${level.needed} of ${level.packets} packets.`);
  send();
}

const downSet = () => new Set(down.keys());
const router = (id) => level.nodes.find((n) => n.id === id);

function send() {
  packet = newPacket(level, downSet());
  sent++;
  busy = false;
  draw();
}

function draw() {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const next = new Set(linksFrom(level, packet.at, downSet()).map((l) => other(l, packet.at)));
  ctx.font = "600 14px Consolas, monospace";
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  level.links.forEach((l, i) => {
    const a = router(l.a), b = router(l.b);
    ctx.setLineDash(down.has(i) ? [8, 8] : []);
    ctx.strokeStyle = down.has(i) ? "#e5322d" : "#4a4a54";
    ctx.lineWidth = 3;
    ctx.beginPath();
    ctx.moveTo(a.x, a.y);
    ctx.lineTo(b.x, b.y);
    ctx.stroke();
    // labels sit a third of the way along so that crossing links do not share a spot
    const mx = a.x + (b.x - a.x) * 0.38, my = a.y + (b.y - a.y) * 0.38;
    ctx.fillStyle = "#0c0c0e";
    ctx.fillRect(mx - 15, my - 10, 30, 20);
    ctx.fillStyle = down.has(i) ? "#ff5a52" : "#96969f";
    ctx.fillText(down.has(i) ? "✕" : String(l.ms), mx, my);
  });
  ctx.setLineDash([]);
  for (const n of level.nodes) {
    ctx.beginPath();
    ctx.arc(n.x, n.y, 26, 0, 7);
    ctx.fillStyle = n.id === packet.from ? "#2f7d55" : n.id === packet.to ? "#e5322d" : "#1c1c20";
    ctx.fill();
    ctx.lineWidth = next.has(n.id) ? 4 : 2;
    ctx.strokeStyle = next.has(n.id) ? "#ffd84a" : "#6a6a74";
    ctx.stroke();
    ctx.fillStyle = "#efeff2";
    ctx.fillText(n.id, n.x, n.y);
  }
  const here = router(packet.at);
  ctx.fillStyle = "#4aa8ff";
  ctx.beginPath();
  ctx.arc(here.x + 22, here.y - 22, 10, 0, 7);
  ctx.fill();
  $("#hud").innerHTML = `<span>Packet <b>${sent} / ${level.packets}</b></span><span>${packet.from} → <b>${packet.to}</b></span><span>Time used <b>${packet.used} / ${packet.ttl} ms</b></span><span>Delivered <b>${delivered}</b></span>`;
}

function settle(message, kind) {
  busy = true;
  say(message, kind);
  draw();
  if (sent < level.packets) { waiting = setTimeout(() => { say(""); send(); }, 1400); return; }
  const passed = delivered >= level.needed;
  const last = picker.current() >= LEVELS.length - 1;
  say(`${delivered} of ${level.packets} delivered. ${passed ? (last ? "All networks mastered!" : "Network kept up.") : `You need ${level.needed}. Start over to try again.`}`, passed ? "ok" : "err");
  $("#next").hidden = !passed || last;
}

canvas.addEventListener("pointerdown", (event) => {
  if (busy) return;
  const at = pointOn(canvas, event);
  const clicked = level.nodes.find((n) => Math.hypot(n.x - at.x, n.y - at.y) < 55);
  if (!clicked || clicked.id === packet.at) return;
  const link = linksFrom(level, packet.at, downSet()).find((l) => other(l, packet.at) === clicked.id);
  if (!link) { say("There is no working link to that router from here.", "err"); return; }
  say("");
  packet.at = clicked.id;
  packet.used += link.ms;
  for (const [i, hops] of down) hops <= 1 ? down.delete(i) : down.set(i, hops - 1);
  if (packet.used > packet.ttl) return settle(`Time to live ran out: the packet was dropped. The fastest route took ${packet.optimal} ms.`, "err");
  if (packet.at === packet.to) {
    delivered++;
    return settle(`Delivered in ${packet.used} ms (the fastest route at the start was ${packet.optimal} ms).`, "ok");
  }
  const broken = failure(level, downSet(), packet, level.failChance);
  if (broken !== null) {
    down.set(broken, level.repairAfter);
    say(`Link ${level.links[broken].a}–${level.links[broken].b} just failed.`, "err");
  }
  draw();
});

const picker = levelPicker("router", LEVELS.length, load);
$("#again").addEventListener("click", () => load(picker.current()));
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
