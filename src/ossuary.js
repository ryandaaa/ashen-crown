// A single lamp moves from the fallen bracket through the burial aisles.
// The stone screens, grilles and their gaps share one collision and drawing definition.
export const OSSUARY_SCREENS = [
  { x: -1290, half: 16, gap: 54, opening: 32 },
  { x: -850, half: 19, gap: -54, opening: 32 },
]
export const OSSUARY_GRILLES = [
  { x: -965, opens: 5 }, { x: -460, opens: 10 },
]
const mark = (x, offset, name, action, squad) => ({ x, offset, name, action, squad })
export const OSSUARY_STOPS = [
  mark(-1430, 0, 'Take the freed lamp', 'take'),
  mark(-1332, 54, 'Find the south opening', 'walk'),
  mark(-1244, 54, 'Pass the stone screen', 'walk'),
  mark(-1160, 26, 'Hang the lamp in the bone aisle', 'hang'),
  mark(-1115, 16, 'Clear the bone aisle', 'fight', [
    ['guard', -1092, -35], ['tar', -1058, 36], ['net', -1010, -17],
  ]),
  mark(-1160, 26, 'Take the lamp from the bracket', 'take'),
  mark(-894, -54, 'Find the north opening', 'walk'),
  mark(-804, -54, 'Pass the burial screen', 'walk'),
  mark(-730, -27, 'Hang the lamp beside the tombs', 'hang'),
  mark(-683, -12, 'Clear the burial aisle', 'fight', [
    ['hook', -661, 28], ['guard', -620, -40], ['rod', -569, 26], ['crossbow', -510, -53],
  ]),
  mark(-730, -27, 'Take the lamp from the tomb bracket', 'take'),
  mark(-350, 0, 'Set the lamp beside the choir stair', 'hang'),
]
export const readOssuary = raw => Number.isInteger(raw) && raw >= 0 && raw < OSSUARY_STOPS.length ? raw : 0
export const lampCarried = phase => [1,2,3,6,7,8,11].includes(phase)
export function ossuaryPoint(phase, yAt) {
  const stop = OSSUARY_STOPS[phase]
  return { ...stop, y: yAt(stop.x) + stop.offset }
}
export function ossuaryLamp(phase, player, yAt) {
  if (lampCarried(phase)) return { x: player.x + 13, y: player.y - 23, carried: true }
  return ossuaryPoint(phase === 0 ? 0 : phase <= 5 ? 3 : 8, yAt)
}
export function ossuaryBlocked(x, offset, phase) {
  return OSSUARY_SCREENS.some(s => Math.abs(x-s.x) <= s.half && Math.abs(offset-s.gap) >= s.opening) ||
    OSSUARY_GRILLES.some(g => phase < g.opens && Math.abs(x-g.x) <= 11)
}
