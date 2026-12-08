// Gear arithmetic. The motor turns clockwise. Each pair of meshing gears reverses the direction;
// an idler adds one more mesh without changing the speed.

export const LEVELS = [
  { motor: 1200, target: 600, direction: "CCW", stages: 1, gears: [12, 18, 24, 36], idler: false },
  { motor: 900, target: 300, direction: "CW", stages: 1, gears: [12, 20, 24, 36], idler: true },
  { motor: 1800, target: 200, direction: "CW", stages: 2, gears: [12, 12, 24, 36, 36, 48], idler: true },
  { motor: 300, target: 1200, direction: "CCW", stages: 2, gears: [12, 16, 18, 24, 36, 40], idler: true },
  { motor: 3000, target: 125, direction: "CCW", stages: 3, gears: [12, 12, 16, 20, 30, 36, 40, 48], idler: true },
];

/** pairs is [[driverTeeth, drivenTeeth], ...] */
export function output(level, pairs, idler) {
  const rpm = pairs.reduce((speed, [driver, driven]) => speed * driver / driven, level.motor);
  const meshes = pairs.length + (idler ? 1 : 0);
  return { rpm, direction: meshes % 2 === 0 ? "CW" : "CCW" };
}

/** Each gear in the box can be fitted once. */
export function usesOnlyWhatIsThere(level, pairs) {
  const box = [...level.gears];
  return pairs.flat().every((teeth) => {
    const at = box.indexOf(teeth);
    if (at < 0) return false;
    box.splice(at, 1);
    return true;
  });
}

export function solved(level, pairs, idler) {
  const result = output(level, pairs, idler);
  return usesOnlyWhatIsThere(level, pairs) && Math.abs(result.rpm - level.target) < 0.01 && result.direction === level.direction;
}
