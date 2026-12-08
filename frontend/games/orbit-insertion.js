import { $, say, levelPicker } from "./common.js";
import { LEVELS, PLANET, ESCAPE, THRUST, step, orbit, inBand } from "./orbit-insertion.logic.js";

const canvas = $("#board");
const ctx = canvas.getContext("2d");
const SCALE = 1.2;
const DT = 1 / 240;
let level, craft, fuel, running, over, burn, trail, steady, previous;

function load(index) {
  level = LEVELS[index];
  craft = level.start();
  fuel = level.fuel;
  running = false;
  over = false;
  burn = 0;
  trail = [];
  steady = 0;
  $("#goal").textContent = level.goal;
  $("#go").textContent = "Start";
  $("#next").hidden = true;
  say("Press Start when you are ready.");
}

function toggle() {
  if (over) return;
  running = !running;
  $("#go").textContent = running ? "Pause" : "Resume";
  if (running) say("");
}

function end(message, kind) {
  over = true;
  running = false;
  burn = 0;
  say(message, kind);
}

function advance(seconds) {
  for (let t = 0; t < seconds && !over; t += DT) {
    const engine = fuel > 0 ? burn : 0;
    craft = step(craft, DT, engine);
    fuel = Math.max(0, fuel - Math.abs(engine) * THRUST * DT);
    const r = Math.hypot(craft.x, craft.y);
    if (r <= PLANET) return end("The craft hit the planet. Restart to try again.", "err");
    if (r >= ESCAPE) return end("The craft drifted away. Restart to try again.", "err");
    steady = !engine && inBand(level, orbit(craft)) ? steady + DT : 0;
    if (steady > 1.5) {
      const last = picker.current() >= LEVELS.length - 1;
      $("#next").hidden = last;
      return end(`Orbit achieved with ${Math.round(100 * fuel / level.fuel)}% fuel left.${last ? " All missions flown!" : ""}`, "ok");
    }
  }
}

function ring(radius) {
  ctx.arc(0, 0, radius * SCALE, 0, Math.PI * 2);
}

function draw() {
  const o = orbit(craft);
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  ctx.translate(canvas.width / 2, canvas.height / 2);
  ctx.fillStyle = "rgba(86,194,138,.16)";
  ctx.beginPath();
  ring(level.band[1]);
  ctx.moveTo(level.band[0] * SCALE, 0);
  ctx.arc(0, 0, level.band[0] * SCALE, 0, Math.PI * 2, true);
  ctx.fill();
  ctx.fillStyle = "#2b5d8a";
  ctx.beginPath();
  ring(PLANET);
  ctx.fill();

  // where the craft will go with the engine off
  ctx.setLineDash([6, 6]);
  ctx.strokeStyle = "#efeff2";
  ctx.lineWidth = 1.5;
  ctx.beginPath();
  let pen = false;
  for (let a = 0; a <= Math.PI * 2 + 0.01; a += Math.PI / 180) {
    const bottom = 1 + o.e * Math.cos(a - o.argument);
    const r = o.p / bottom;
    if (bottom <= 0 || r > ESCAPE) { pen = false; continue; }
    const x = r * Math.cos(a) * SCALE, y = r * Math.sin(a) * SCALE;
    pen ? ctx.lineTo(x, y) : ctx.moveTo(x, y);
    pen = true;
  }
  ctx.stroke();
  ctx.setLineDash([]);

  ctx.fillStyle = "rgba(255,90,82,.55)";
  for (const p of trail) ctx.fillRect(p.x * SCALE - 1, p.y * SCALE - 1, 2, 2);

  const heading = Math.atan2(craft.vy, craft.vx);
  ctx.translate(craft.x * SCALE, craft.y * SCALE);
  ctx.rotate(heading);
  ctx.fillStyle = "#ffd84a";
  ctx.beginPath();
  ctx.moveTo(11, 0);
  ctx.lineTo(-8, -7);
  ctx.lineTo(-8, 7);
  ctx.closePath();
  ctx.fill();
  if (burn && fuel > 0 && !over) {
    ctx.fillStyle = "#ff5a52";
    ctx.fillRect(burn > 0 ? -22 : 12, -3, 12, 6);
  }

  const height = (r) => (r === Infinity || r > 999 ? "escaping" : Math.round(r - PLANET));
  $("#hud").innerHTML = `<span>Altitude <b>${Math.round(o.r - PLANET)}</b></span><span>Speed <b>${Math.round(o.speed)}</b></span><span>Apoapsis <b>${height(o.apoapsis)}</b></span><span>Periapsis <b>${height(o.periapsis)}</b></span><span>Target <b>${level.band[0] - PLANET}–${level.band[1] - PLANET}</b></span><span>Fuel <b>${Math.round(100 * fuel / level.fuel)}%</b></span>`;
}

function frame(time) {
  const elapsed = Math.min((time - (previous ?? time)) / 1000, 0.05);
  previous = time;
  if (running) {
    // burns always run in real time so they can be controlled
    advance(elapsed * (burn ? Math.min(1, Number($("#warp").value)) : Number($("#warp").value)));
    trail.push({ x: craft.x, y: craft.y });
    if (trail.length > 240) trail.shift();
  }
  draw();
  requestAnimationFrame(frame);
}

function engine(direction) {
  if (over) return;
  burn = direction;
  if (direction && !running) toggle();
}

for (const [id, direction] of [["#pro", 1], ["#retro", -1]]) {
  const button = $(id);
  button.addEventListener("pointerdown", (event) => { button.setPointerCapture(event.pointerId); engine(direction); });
  for (const type of ["pointerup", "pointercancel", "lostpointercapture"]) button.addEventListener(type, () => engine(0));
}

const KEYS = { w: 1, ArrowUp: 1, s: -1, ArrowDown: -1 };
window.addEventListener("keydown", (event) => {
  if (event.target.closest?.("select")) return;
  if (event.key === " ") { event.preventDefault(); if (!event.repeat) toggle(); return; }
  const direction = KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key];
  if (direction) { event.preventDefault(); engine(direction); }
});
window.addEventListener("keyup", (event) => {
  if (KEYS[event.key.length === 1 ? event.key.toLowerCase() : event.key]) engine(0);
});
window.addEventListener("blur", () => engine(0));

const picker = levelPicker("orbit", LEVELS.length, load);
$("#go").addEventListener("click", (event) => { event.currentTarget.blur(); toggle(); });
$("#again").addEventListener("click", () => load(picker.current()));
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
requestAnimationFrame(frame);
