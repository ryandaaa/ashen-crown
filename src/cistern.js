// Return-water channels in the ash quarter. Geometry is in corridor-relative y.
export const CISTERN_GATES = [
  {
    x: 365,
    half: 13,
    gap: -45,
    opening: 30,
    valve: 210,
    offset: -73,
    opens: 2,
  },
  { x: 835, half: 13, gap: 45, opening: 30, valve: 690, offset: 72, opens: 6 },
];
export const CISTERN_STOPS = [
  {
    x: 124,
    offset: 5,
    action: "fight",
    name: "Clear the cistern intake",
    squad: [
      ["tar", 111, -37],
      ["guard", 161, 32],
      ["rod", 181, -22],
    ],
  },
  { x: 210, offset: -73, action: "turn", name: "Open the north water sluice" },
  { x: 313, offset: -45, action: "walk", name: "Follow the wet north channel" },
  { x: 418, offset: -45, action: "walk", name: "Cross the quenched hearth" },
  {
    x: 565,
    offset: 0,
    action: "fight",
    name: "Free the dye court",
    squad: [
      ["net", 534, 42],
      ["hook", 588, -39],
      ["guard", 620, 41],
    ],
  },
  {
    x: 690,
    offset: 72,
    action: "cut",
    name: "Cut the sluice rope with your sword",
  },
  { x: 782, offset: 45, action: "walk", name: "Follow the wet south channel" },
  { x: 887, offset: 45, action: "walk", name: "Cross the cooled dye trench" },
  { x: 1129, offset: 0, action: "walk", name: "Reach the winch house return" },
];
export const readCistern = (value) =>
  Number.isInteger(value) && value >= 0 && value < CISTERN_STOPS.length
    ? value
    : 0;
export const cisternPoint = (phase, yAt) => {
  const mark = CISTERN_STOPS[phase];
  return { ...mark, y: yAt(mark.x) + mark.offset };
};
export function cisternBlocked(x, offset, phase) {
  return CISTERN_GATES.some(
    (gate) =>
      Math.abs(x - gate.x) <= gate.half &&
      (Math.abs(offset - gate.gap) >= gate.opening || phase < gate.opens),
  );
}
// A real sword sweep must reach the rope at the post, not just a button
// press from anywhere. A generous arc permits keyboard and touch facing.
export function ropeCut(slash, point) {
  if (slash.type !== "slash") return false;
  const dx = point.x - slash.x,
    dy = point.y - slash.y;
  const reach = Math.hypot(slash.tx - slash.x, slash.ty - slash.y);
  if (Math.hypot(dx, dy * 1.4) > reach) return false;
  const d = Math.hypot(dx, dy);
  return (
    d < 6 ||
    (dx * (slash.tx - slash.x) + dy * (slash.ty - slash.y)) / (d * reach) > 0.5
  );
}
