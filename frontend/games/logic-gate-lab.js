import { $, say, levelPicker } from "./common.js";
import { LEVELS, choicesFor, run, truthTable, startingTypes } from "./logic-gate-lab.logic.js";

const svg = $("#board");
let level, types, switches;

function load(index) {
  level = LEVELS[index];
  types = startingTypes(level);
  switches = level.inputs.map(() => 0);
  say("");
  render();
}

/** Gates are laid out in columns: a gate sits one column right of its furthest input. */
function layout() {
  const column = Object.fromEntries(level.inputs.map((name) => [name, 0]));
  for (const gate of level.gates) column[gate.id] = 1 + Math.max(...gate.in.map((from) => column[from]));
  const columns = Math.max(...level.gates.map((gate) => column[gate.id]));
  const place = {};
  const spread = (names, x) => names.forEach((name, i) => { place[name] = { x, y: 400 * (i + 1) / (names.length + 1) }; });
  spread(level.inputs, 70);
  for (let c = 1; c <= columns; c++) spread(level.gates.filter((g) => column[g.id] === c).map((g) => g.id), 70 + c * 660 / columns);
  Object.keys(level.outputs).forEach((name, i, all) => { place[`out:${name}`] = { x: 870, y: 400 * (i + 1) / (all.length + 1) }; });
  return place;
}

function wire(a, b, on) {
  const middle = (a.x + b.x) / 2;
  return `<path d="M${a.x} ${a.y} C${middle} ${a.y} ${middle} ${b.y} ${b.x} ${b.y}" fill="none" stroke="${on ? "#ff5a52" : "#4a4a54"}" stroke-width="${on ? 4 : 3}"/>`;
}

function render() {
  const value = run(level, types, switches);
  const place = layout();
  let wires = "";
  for (const gate of level.gates) {
    gate.in.forEach((from, i) => {
      const end = { x: place[gate.id].x - 45, y: place[gate.id].y + (gate.in.length === 1 ? 0 : i === 0 ? -11 : 11) };
      wires += wire(place[from], end, value[from]);
    });
  }
  for (const [name, gate] of Object.entries(level.outputs)) wires += wire(place[gate], place[`out:${name}`], value[gate]);

  const inputs = level.inputs.map((name, i) => `<g class="node" data-switch="${i}" tabindex="0" role="button" aria-label="Switch ${name}, ${switches[i] ? "on" : "off"}">
      <circle cx="${place[name].x}" cy="${place[name].y}" r="38" fill="transparent"/>
      <circle cx="${place[name].x}" cy="${place[name].y}" r="24" fill="${switches[i] ? "#e5322d" : "#1c1c20"}" stroke="#efeff2"/>
      <text x="${place[name].x}" y="${place[name].y + 5}" text-anchor="middle">${name}=${switches[i]}</text></g>`).join("");
  const gates = level.gates.map((gate) => `<g class="node" data-gate="${gate.id}" tabindex="0" role="button" aria-label="Gate, now ${types[gate.id]}">
      <rect x="${place[gate.id].x - 58}" y="${place[gate.id].y - 36}" width="116" height="72" fill="transparent"/>
      <rect x="${place[gate.id].x - 45}" y="${place[gate.id].y - 24}" width="90" height="48" rx="6" fill="#1c1c20" stroke="#ff5a52"/>
      <text x="${place[gate.id].x}" y="${place[gate.id].y + 5}" text-anchor="middle">${types[gate.id]}</text></g>`).join("");
  const lamps = Object.entries(level.outputs).map(([name, gate]) => {
    const p = place[`out:${name}`];
    return `<circle cx="${p.x}" cy="${p.y}" r="24" fill="${value[gate] ? "#ffd84a" : "#1c1c20"}" stroke="#efeff2"/>
      <text x="${p.x}" y="${p.y + 46}" text-anchor="middle">${name}</text>`;
  }).join("");
  svg.innerHTML = wires + inputs + gates + lamps;

  const rows = truthTable(level, types);
  const names = Object.keys(level.outputs);
  $("#hud").innerHTML = `<span><b>${level.title}.</b> ${level.goal}</span>`;
  $("#table").innerHTML = `<thead><tr>${level.inputs.map((n) => `<th>${n}</th>`).join("")}${names.map((n) => `<th>${n} wanted</th><th>${n} yours</th>`).join("")}<th></th></tr></thead>
    <tbody>${rows.map((row) => `<tr>${row.switches.map((v) => `<td>${v}</td>`).join("")}${names.map((n) => `<td>${row.wanted[n]}</td><td class="${row.wanted[n] === row.got[n] ? "good" : "bad"}">${row.got[n]}</td>`).join("")}<td class="${row.ok ? "good" : "bad"}">${row.ok ? "✓" : "✗"}</td></tr>`).join("")}</tbody>`;

  const won = rows.every((row) => row.ok);
  const last = picker.current() >= LEVELS.length - 1;
  $("#next").hidden = !won || last;
  if (won) say(last ? "Every circuit works. You built a full adder!" : "The circuit works.", "ok");
  else say(`${rows.filter((r) => r.ok).length} of ${rows.length} rows correct.`);
}

function use(target) {
  const node = target.closest("[data-switch], [data-gate]");
  if (!node) return;
  const focus = node.dataset.switch !== undefined ? `[data-switch="${node.dataset.switch}"]` : `[data-gate="${node.dataset.gate}"]`;
  if (node.dataset.switch !== undefined) switches[Number(node.dataset.switch)] ^= 1;
  else {
    const gate = level.gates.find((g) => g.id === node.dataset.gate);
    const choices = choicesFor(gate);
    types[gate.id] = choices[(choices.indexOf(types[gate.id]) + 1) % choices.length];
  }
  render();
  svg.querySelector(focus).focus();
}

svg.addEventListener("click", (event) => use(event.target));
svg.addEventListener("keydown", (event) => {
  if (event.key !== "Enter" && event.key !== " ") return;
  event.preventDefault();
  use(event.target);
});

const picker = levelPicker("logic", LEVELS.length, load);
$("#next").addEventListener("click", () => picker.go(picker.current() + 1));
load(picker.current());
