import { $, say, pointOn, levelPicker } from "./common.js";
import { LEVELS, turn, build, scramble, flow } from "./pipe-flow.logic.js";

const canvas = $("#board");
const ctx = canvas.getContext("2d");
let level, puzzle, cells, left, timer, over;

function load(index) {
  level = LEVELS[index];
  puzzle = build(level.size);
  cells = scramble(puzzle);
  left = level.seconds;
  over = false;
  clearInterval(timer);
  timer = null;
  $("#next").hidden = true;
  say("The pump is on the left. Turn your first pipe to start the clock.");
  draw();
}

function draw() {
  const { wet } = flow(puzzle, cells);
  const size = canvas.width / puzzle.size;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  cells.forEach((mask, i) => {
    const x = (i % puzzle.size) * size, y = Math.floor(i / puzzle.size) * size;
    const cx = x + size / 2, cy = y + size / 2;
    ctx.fillStyle = "#1c1c20";
    ctx.fillRect(x + 1, y + 1, size - 2, size - 2);
    ctx.strokeStyle = wet.has(i) ? "#4aa8ff" : "#6a6a74";
    ctx.lineWidth = size * 0.18;
    ctx.beginPath();
    [[1, 0, -1], [2, 1, 0], [4, 0, 1], [8, -1, 0]].forEach(([bit, dx, dy]) => {
      if (!(mask & bit)) return;
      ctx.moveTo(cx - dx * size * 0.09, cy - dy * size * 0.09);
      ctx.lineTo(cx + dx * size / 2, cy + dy * size / 2);
    });
    ctx.stroke();
    if (puzzle.tanks.includes(i)) {
      ctx.fillStyle = wet.has(i) ? "#4aa8ff" : "#151517";
      ctx.strokeStyle = "#efeff2";
      ctx.lineWidth = 2;
      ctx.fillRect(cx - size * 0.22, cy - size * 0.22, size * 0.44, size * 0.44);
      ctx.strokeRect(cx - size * 0.22, cy - size * 0.22, size * 0.44, size * 0.44);
    }
    if (i === puzzle.source) {
      ctx.fillStyle = "#e5322d";
      ctx.beginPath();
      ctx.arc(cx, cy, size * 0.24, 0, 7);
      ctx.fill();
    }
  });
  const full = puzzle.tanks.filter((t) => wet.has(t)).length;
  const pressure = Math.round(100 * (level.seconds - left) / level.seconds);
  $("#hud").innerHTML = `<span>Tanks filled <b>${full} / ${puzzle.tanks.length}</b></span><span>Time <b>${left}s</b></span><span>Pressure <b>${pressure}%</b></span>`;
}

function finish() {
  over = true;
  clearInterval(timer);
}

canvas.addEventListener("pointerdown", (event) => {
  if (over) return;
  const at = pointOn(canvas, event);
  const size = canvas.width / puzzle.size;
  const i = Math.floor(at.y / size) * puzzle.size + Math.floor(at.x / size);
  if (i < 0 || i >= cells.length) return;
  if (!timer) {
    say("");
    timer = setInterval(() => {
      left--;
      if (left <= 0) { left = 0; finish(); say("The pressure peaked. Try a new puzzle.", "err"); }
      draw();
    }, 1000);
  }
  cells[i] = turn(cells[i]);
  if (flow(puzzle, cells).complete) {
    finish();
    const last = picker.current() >= LEVELS.length - 1;
    say(`No leaks, with ${left}s to spare.${last ? " All levels done!" : ""}`, "ok");
    $("#next").hidden = last;
  }
  draw();
});

const picker = levelPicker("pipe", LEVELS.length, load);
$("#again").addEventListener("click", () => load(picker.current()));
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
