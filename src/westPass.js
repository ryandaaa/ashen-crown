// A collapsed guardhouse divides two lanes. The old gate is beyond it;
// all dimensions remain relative to the authored centreline.
export const WEST_KEEP = { left: -465, right: -105, half: 49 }
export const WEST_PASS_EXIT = -55
export const WEST_PORTCULLIS = 400
const ENTRY_X = -516
const CHAIN_START = 318
const CHAIN_END = 158
const CHAIN_OFFSET = 82
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
const side = (n) => (n === 1 || n === 3 ? -1 : 1)
const pt = (x, offset, yAt) => ({ x, y: yAt(x) + offset })
export function readWestLane(raw) {
  return Number.isInteger(raw) && raw >= 0 && raw <= 4 ? raw : 0
}
export function westEntry(n, yAt) {
  return pt(ENTRY_X, side(n) * 96, yAt)
}
export function westLaneTarget(n, p, yAt) {
  if (!n) {
    const upper = westEntry(1, yAt),
      lower = westEntry(2, yAt)
    const lane = distance(p, upper) <= distance(p, lower) ? 1 : 2
    return {
      ...westEntry(lane, yAt),
      lane,
      name: 'Choose the upper firing lane or lower guard lane',
    }
  }
  if (n < 3)
    return {
      ...pt(-282, side(n) * 96, yAt),
      name: n === 1 ? 'Clear the crossbow gallery' : 'Clear the shield lane',
    }
  return {
    ...pt(WEST_PASS_EXIT, side(n) * 96, yAt),
    name: 'Pass around the ruined guardhouse',
  }
}
export function westGeometryBlocked(x, offset, closed) {
  return (
    (x > WEST_KEEP.left &&
      x < WEST_KEEP.right &&
      Math.abs(offset) < WEST_KEEP.half) ||
    (closed && Math.abs(x - WEST_PORTCULLIS) <= 12)
  )
}
// Crossbow warnings and impacts both stop at the first solid masonry.
export function clipWestShot(e, x, y, blocked) {
  const dx = x - e.x,
    dy = y - e.y
  const count = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 3))
  for (let i = 1; i <= count; i++) {
    const k = i / count,
      px = e.x + dx * k,
      py = e.y + dy * k
    if (blocked(px, py)) return { x: px, y: py, covered: true }
  }
  return { x, y, covered: false }
}
export function makeWestChain(latched = false) {
  return { engaged: false, pull: latched ? 1 : 0, latched }
}
export function chainHandle(c, yAt) {
  return pt(CHAIN_START - (CHAIN_START - CHAIN_END) * c.pull, CHAIN_OFFSET, yAt)
}
export function chainRatchet(yAt) {
  return pt(CHAIN_END, CHAIN_OFFSET, yAt)
}
export function portcullisExit(yAt) {
  return pt(450, 0, yAt)
}
export function chainPrompt(c, p, yAt) {
  return !c.latched && !c.engaged && distance(p, chainHandle(c, yAt)) < 29
    ? { name: 'Take the portcullis chain' }
    : null
}
export function chainTarget(c, yAt) {
  if (c.latched)
    return { ...portcullisExit(yAt), name: 'Pass under the raised portcullis' }
  if (c.engaged)
    return {
      ...chainRatchet(yAt),
      name: 'Hold Guard and draw the chain to the ratchet',
    }
  return { ...chainHandle(c, yAt), name: 'Take the portcullis chain' }
}
export function stepWestChain(c, p, yAt, guard) {
  if (!c.engaged || c.latched) return null
  const handle = chainHandle(c, yAt)
  if (
    Math.abs(p.y - yAt(p.x) - CHAIN_OFFSET) > 24 ||
    (!guard && distance(p, handle) > 34) ||
    p.x > CHAIN_START + 34
  ) {
    c.engaged = false
    c.pull = 0
    return 'released'
  }
  if (!guard) return null
  c.pull = Math.max(
    0,
    Math.min(1, (CHAIN_START - p.x) / (CHAIN_START - CHAIN_END)),
  )
  if (distance(p, chainRatchet(yAt)) < 13 && c.pull >= 0.92) {
    c.pull = 1
    c.latched = true
    c.engaged = false
    return 'latched'
  }
  return null
}
