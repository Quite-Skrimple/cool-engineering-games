import { $, say, pointOn, levelPicker } from "./common.js";
import { LEVELS, DEPTH, MAX_LENGTH, key, length, deck, isAnchor, analyse } from "./bridge-builder.logic.js";

const canvas = $("#board");
const ctx = canvas.getContext("2d");
let level, beams, selected, run;

const cell = () => Math.min(800 / level.span, 120);
const left = () => (canvas.width - cell() * level.span) / 2;
const TOP = 130;
const px = (p, moved) => ({ x: left() + (p.x + (moved?.x || 0)) * cell(), y: TOP + (p.y + (moved?.y || 0)) * cell() });
const points = () => Array.from({ length: level.span + 1 }, (_, x) => Array.from({ length: DEPTH + 1 }, (_, y) => ({ x, y }))).flat();
const same = (m, a, b) => (key(m.a) === key(a) && key(m.b) === key(b)) || (key(m.a) === key(b) && key(m.b) === key(a));

function load(index) {
  level = LEVELS[index];
  beams = [];
  selected = null;
  stop();
  $("#next").hidden = true;
  say("The road is not holding itself up yet. Add beams underneath.");
  draw();
}

function hud() {
  $("#hud").innerHTML = `<span>Beams <b>${beams.length} / ${level.budget}</b></span><span>Truck <b>${level.truck} kN</b></span><span>Supports <b>${level.cliffAnchors ? "banks and cliff faces" : "top of the banks only"}</b></span>`;
}

function stop() {
  if (run) cancelAnimationFrame(run.frame);
  run = null;
}

function colour(use) {
  if (use === undefined) return "#8d8d98";
  const t = Math.min(use, 1);
  return `hsl(${Math.round(130 - 130 * t)} 70% 55%)`;
}

function line(a, b, style, width) {
  ctx.strokeStyle = style;
  ctx.lineWidth = width;
  ctx.beginPath();
  ctx.moveTo(a.x, a.y);
  ctx.lineTo(b.x, b.y);
  ctx.stroke();
}

function ground() {
  ctx.fillStyle = "#2a2226";
  ctx.fillRect(0, TOP, left(), canvas.height - TOP);
  ctx.fillRect(px({ x: level.span, y: 0 }).x, TOP, canvas.width, canvas.height - TOP);
  ctx.fillStyle = "#14222e";
  ctx.fillRect(left(), canvas.height - 26, cell() * level.span, 26);
}

function truck(x, moved) {
  const p = px({ x, y: 0 }, moved);
  ctx.fillStyle = "#e5322d";
  ctx.fillRect(p.x - 34, p.y - 38, 46, 28);
  ctx.fillRect(p.x + 14, p.y - 30, 20, 20);
  ctx.fillStyle = "#efeff2";
  for (const dx of [-22, 0, 24]) { ctx.beginPath(); ctx.arc(p.x + dx, p.y - 8, 7, 0, 7); ctx.fill(); }
}

/** shift(point) returns how far a joint has moved; use(member) how loaded it is. */
function draw(shift = () => null, use = () => undefined, truckX = -0.4, broken = null) {
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ground();
  for (const m of [...deck(level), ...beams]) {
    if (broken && same(m, broken.a, broken.b)) continue;
    line(px(m.a, shift(m.a)), px(m.b, shift(m.b)), colour(use(m)), m.road ? 7 : 5);
  }
  for (const p of points()) {
    const at = px(p, shift(p));
    if (isAnchor(level, p)) {
      ctx.fillStyle = "#efeff2";
      ctx.fillRect(at.x - 7, at.y - 7, 14, 14);
    } else {
      ctx.fillStyle = selected && key(selected) === key(p) ? "#ff5a52" : "#6a6a74";
      ctx.beginPath();
      ctx.arc(at.x, at.y, selected && key(selected) === key(p) ? 9 : 6, 0, 7);
      ctx.fill();
    }
  }
  const bank = truckX < 0 || truckX > level.span;
  truck(truckX, bank ? null : shift({ x: Math.round(truckX), y: 0 }));
  hud();
}

function distanceToBeam(p, m) {
  const a = px(m.a), b = px(m.b);
  const t = Math.max(0, Math.min(1, ((p.x - a.x) * (b.x - a.x) + (p.y - a.y) * (b.y - a.y)) / ((b.x - a.x) ** 2 + (b.y - a.y) ** 2)));
  return Math.hypot(p.x - a.x - t * (b.x - a.x), p.y - a.y - t * (b.y - a.y));
}

canvas.addEventListener("pointerdown", (event) => {
  if (run) return;
  const at = pointOn(canvas, event);
  const point = points().find((p) => Math.hypot(px(p).x - at.x, px(p).y - at.y) < cell() * 0.4);
  if (point) {
    if (!selected) selected = point;
    else if (key(selected) === key(point)) selected = null;
    else {
      const beam = { a: selected, b: point };
      if (length(beam) > MAX_LENGTH) say("That beam would be too long.", "err");
      else if ([...deck(level), ...beams].some((m) => same(m, beam.a, beam.b))) say("There is already a beam there.", "err");
      else if (beams.length >= level.budget) say("No beams left. Remove one first.", "err");
      else { beams.push(beam); say(""); }
      selected = null;
    }
  } else if (!selected) {
    const hit = beams.findIndex((m) => distanceToBeam(at, m) < 16);
    if (hit >= 0) beams.splice(hit, 1);
  } else selected = null;
  draw();
});

function collapse(state, truckX, broken, message) {
  const start = performance.now();
  const shift = (p) => {
    const t = Math.min((performance.now() - start) / 1000, 1.2);
    if (isAnchor(level, p)) return null;
    const settled = state.displacement?.get(key(p)) || { x: 0, y: 0 };
    return { x: settled.x, y: settled.y + 2.2 * t * t * Math.sin(Math.PI * p.x / level.span) };
  };
  const tick = () => {
    draw(shift, () => 1, truckX, broken);
    if (performance.now() - start < 1200) run = { frame: requestAnimationFrame(tick) };
    else { run = null; say(message, "err"); }
  };
  run = { frame: requestAnimationFrame(tick) };
}

$("#test").addEventListener("click", () => {
  if (run) return;
  selected = null;
  $("#next").hidden = true;
  say("Crossing…");
  const start = performance.now();
  let worst = 0;
  const tick = () => {
    const x = -0.4 + (performance.now() - start) / 4000 * (level.span + 0.8);
    const state = analyse(level, beams, Math.max(0, Math.min(level.span, x)));
    if (!state.stable) return collapse(state, x, null, "The bridge folded: a joint can move freely. Brace squares into triangles.");
    const uses = new Map(state.results.map((r) => [`${key(r.member.a)}|${key(r.member.b)}`, r.use]));
    const failed = state.results.find((r) => r.use > 1);
    if (failed) return collapse(state, x, failed.member, `A beam ${failed.force > 0 ? "snapped under tension" : "buckled under compression"}. Share the load between more members.`);
    worst = Math.max(worst, ...uses.values());
    draw((p) => state.displacement.get(key(p)), (m) => uses.get(`${key(m.a)}|${key(m.b)}`), x);
    if (x < level.span + 0.4) run = { frame: requestAnimationFrame(tick) };
    else {
      run = null;
      say(`The truck made it with ${beams.length} beams. The hardest working one reached ${Math.round(worst * 100)}% of its limit.`, "ok");
      $("#next").hidden = picker.current() >= LEVELS.length - 1;
    }
  };
  run = { frame: requestAnimationFrame(tick) };
});

$("#undo").addEventListener("click", () => { stop(); beams.pop(); selected = null; say(""); draw(); });
$("#clear").addEventListener("click", () => { stop(); beams = []; selected = null; say(""); draw(); });
const picker = levelPicker("bridge", LEVELS.length, load);
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
