// Small helpers shared by the game pages.
export const $ = (selector) => document.querySelector(selector);

export function say(text, kind = "") {
  const status = $("#status");
  status.textContent = text;
  status.className = `status ${kind}`;
}

/** Where a pointer event landed, in the canvas's own coordinates (it is scaled to fit the page). */
export function pointOn(canvas, event) {
  const box = canvas.getBoundingClientRect();
  return { x: (event.clientX - box.left) * canvas.width / box.width, y: (event.clientY - box.top) * canvas.height / box.height };
}

/** The level a player had reached, remembered in this browser. */
export function savedLevel(game, count) {
  const value = Number(localStorage.getItem(`ceg_level_${game}`));
  return Number.isInteger(value) && value >= 0 && value < count ? value : 0;
}

export function saveLevel(game, level) {
  localStorage.setItem(`ceg_level_${game}`, String(level));
}

/** Fills a <select> with the levels and calls pick() when the player changes it. */
export function levelPicker(game, count, pick) {
  const select = $("#level");
  select.innerHTML = Array.from({ length: count }, (_, i) => `<option value="${i}">Level ${i + 1}</option>`).join("");
  select.value = String(savedLevel(game, count));
  const go = (level) => { select.value = String(level); saveLevel(game, level); pick(level); };
  select.addEventListener("change", () => go(Number(select.value)));
  return { current: () => Number(select.value), go };
}
