// The old supply road has two cuts. Geometry is expressed relative to the road
// so the actual walkable slit and the painted masonry remain in agreement.
export const NORTH_CUTS = [
  { x: -1190, half: 20, gap: -65, opening: 30, kind: 'wall' },
  { x: -860, half: 29, gap: 62, opening: 28, kind: 'gully' },
]
export const NORTH_BARRIER = -556
export const NORTH_STOPS = [
  { x: -1242, offset: -65, name: 'Follow the wall to its upper opening' },
  { x: -1138, offset: -65, name: 'Pass through the broken windbreak' },
  {
    x: -1042,
    offset: 0,
    name: 'Clear the seized flour yard',
    squad: ['tar', 'guard', 'rod', 'guard'],
  },
  { x: -922, offset: 62, name: 'Find the plank bridge below the washout' },
  { x: -798, offset: 62, name: 'Cross the planks above the frozen stream' },
  {
    x: -691,
    offset: 0,
    name: 'Free the mill’s supply gate',
    squad: ['net', 'hook', 'guard', 'guard'],
  },
  { x: -592, offset: 0, name: 'Lift the supply gate’s bar', latch: true },
]
export function readNorthPass(n) {
  return Number.isInteger(n) && n >= 0 && n < NORTH_STOPS.length ? n : 0
}
export function northPoint(index, yAt) {
  const p = NORTH_STOPS[index]
  return { ...p, y: yAt(p.x) + p.offset }
}
export function northBlocked(x, offset, closed) {
  if (closed && Math.abs(x - NORTH_BARRIER) <= 12) return true
  return NORTH_CUTS.some(
    (c) => Math.abs(x - c.x) <= c.half && Math.abs(offset - c.gap) >= c.opening,
  )
}
