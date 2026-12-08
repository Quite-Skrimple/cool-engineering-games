import { $, say, levelPicker } from "./common.js";
import { LEVELS, output, usesOnlyWhatIsThere, solved } from "./gear-train.logic.js";

const canvas = $("#board");
const ctx = canvas.getContext("2d");
const IDLER = 16;
const COLOURS = ["#e5322d", "#4aa8ff", "#ffd84a", "#56c28a"];
let level, pairs, idler;

function load(index) {
  level = LEVELS[index];
  pairs = Array.from({ length: level.stages }, () => [0, 0]);
  idler = false;
  const options = [...new Set(level.gears)].sort((a, b) => a - b).map((t) => {
    const count = level.gears.filter((g) => g === t).length;
    return `<option value="${t}">${t} teeth${count > 1 ? ` (×${count})` : ""}</option>`;
  }).join("");
  const chooser = (stage, side, name) => `<label>${name}<select data-stage="${stage}" data-side="${side}"><option value="0">choose…</option>${options}</select></label>`;
  $("#fit").innerHTML = pairs.map((_, i) => chooser(i, 0, `Pair ${i + 1} driving`) + chooser(i, 1, `Pair ${i + 1} driven`)).join("")
    + (level.idler ? `<label>Idler<select id="idler"><option value="">none</option><option value="yes">fit an idler</option></select></label>` : "");
  refresh();
}

const fitted = () => pairs.every(([a, b]) => a && b);

function refresh() {
  const result = fitted() ? output(level, pairs, idler) : null;
  const rpm = result ? `${Number(result.rpm.toFixed(1))} rpm ${result.direction}` : "—";
  $("#hud").innerHTML = `<span>Motor <b>${level.motor} rpm CW</b></span><span>Target <b>${level.target} rpm ${level.direction}</b></span><span>Your output <b>${rpm}</b></span>`;
  const last = picker.current() >= LEVELS.length - 1;
  let won = false;
  if (!usesOnlyWhatIsThere(level, pairs.flat().filter(Boolean).map((t) => [t]))) say("The box does not hold that many of that gear.", "err");
  else if (!result) say("Choose a gear for every position.");
  else if (solved(level, pairs, idler)) { won = true; say(last ? "Output on target. All levels done!" : "Output on target.", "ok"); }
  else if (Math.abs(result.rpm - level.target) < 0.01) say("Right speed, wrong direction.");
  else say(result.rpm > level.target ? "Too fast." : "Too slow.");
  $("#next").hidden = !won || last;
}

/** Shafts, gears and how fast each gear turns relative to the motor (negative is anticlockwise). */
function layout() {
  const gears = [];
  let x = 0, speed = 1;
  pairs.forEach(([driver, driven], i) => {
    const a = driver || 14, b = driven || 14;
    gears.push({ x, teeth: a, speed, colour: COLOURS[i], label: driver || "?" });
    if (idler && i === pairs.length - 1) {
      x += a + IDLER;
      gears.push({ x, teeth: IDLER, speed: -speed * a / IDLER, colour: "#96969f", label: "idler" });
      x += IDLER + b;
      speed = speed * a / b;
    } else {
      x += a + b;
      speed = -speed * a / b;
    }
    gears.push({ x, teeth: b, speed, colour: COLOURS[i], label: driven || "?" });
  });
  return gears;
}

function gear(cx, cy, radius, teeth, angle, colour) {
  ctx.beginPath();
  for (let i = 0; i < teeth * 4; i++) {
    const r = radius + (i % 4 < 2 ? radius * 1.8 / teeth : -radius * 1.8 / teeth);
    const a = angle + i * Math.PI / (teeth * 2);
    ctx.lineTo(cx + r * Math.cos(a), cy + r * Math.sin(a));
  }
  ctx.closePath();
  ctx.fillStyle = "#1c1c20";
  ctx.fill();
  ctx.strokeStyle = colour;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.beginPath();
  ctx.moveTo(cx, cy);
  ctx.lineTo(cx + radius * 0.8 * Math.cos(angle), cy + radius * 0.8 * Math.sin(angle));
  ctx.stroke();
}

function draw(time) {
  const gears = layout();
  const lowest = Math.min(...gears.map((g) => g.x - g.teeth));
  const highest = Math.max(...gears.map((g) => g.x + g.teeth));
  const scale = Math.min(820 / (highest - lowest), 140 / Math.max(...gears.map((g) => g.teeth)));
  const offset = (canvas.width - (highest - lowest) * scale) / 2 - lowest * scale;
  const moving = fitted();
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  // larger gears first, so a small gear sharing their shaft stays visible
  for (const g of [...gears].sort((a, b) => b.teeth - a.teeth)) {
    const angle = moving ? time / 1000 * 1.6 * g.speed : 0;
    gear(offset + g.x * scale, 170, g.teeth * scale, Math.max(8, g.teeth), angle, g.colour);
  }
  ctx.font = "600 13px Consolas, monospace";
  ctx.textAlign = "center";
  const seen = new Map();
  for (const g of gears) {
    const x = offset + g.x * scale;
    const row = seen.get(g.x) || 0;
    seen.set(g.x, row + 1);
    ctx.fillStyle = g.colour;
    ctx.fillText(String(g.label), x, 322 - row * 16);
  }
  ctx.fillStyle = "#efeff2";
  ctx.fillText("MOTOR", offset + gears[0].x * scale, 22);
  ctx.fillText("OUTPUT", offset + gears[gears.length - 1].x * scale, 22);
  requestAnimationFrame(draw);
}

$("#fit").addEventListener("change", (event) => {
  const { stage, side } = event.target.dataset;
  if (event.target.id === "idler") idler = event.target.value === "yes";
  else pairs[Number(stage)][Number(side)] = Number(event.target.value);
  refresh();
});

const picker = levelPicker("gear", LEVELS.length, load);
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
requestAnimationFrame(draw);
