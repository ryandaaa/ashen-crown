// A washed-out cut in the old pilgrims' road. Two actual traversable paths
// remain: an exposed plank span to the north and a broad, bent stone ford.
export const FORD = { west: 665, east: 785, bridgeY: -74, stonesY: 146 }
export const WOOD_STAGES = [
  'trail',
  'trail-ridge',
  'trail-descent',
  'shrine',
  'oath-crossing',
  'oath-yard',
  'awakened',
  'fallen',
  'complete',
]
export const stoneCenter = (x) => FORD.stonesY + 18 * Math.sin(((x - FORD.west) / 120) * Math.PI)
export function streamBlocked(x, y) {
  if (x < FORD.west || x > FORD.east) return false
  return Math.abs(y - FORD.bridgeY) > 24 && Math.abs(y - stoneCenter(x)) > 30
}
export function fordGoal(p) {
  // Guide to the approach the player has actually chosen.
  const y =
    Math.abs(p.y - FORD.bridgeY) <= Math.abs(p.y - FORD.stonesY) ? FORD.bridgeY : FORD.stonesY
  return { x: 835, y }
}
export function drawWoodFord(c, left, right, top = -832, bottom = 832) {
  if (right < 600 || left > 850) return
  const { west, east, bridgeY } = FORD
  c.save()
  c.fillStyle = '#192a3c'
  c.fillRect(west - 6, top, east - west + 12, bottom - top)
  c.fillStyle = '#254d61'
  c.fillRect(west, top, east - west, bottom - top)
  const shade = ['#254d61', '#2a5263', '#2f5968', '#21465b']
  for (let y = Math.floor(top / 8) * 8; y < bottom; y += 8) {
    const n = Math.abs(Math.imul(y, 173)) % 11
    // Uneven banks lean into the shore; the navigable gap still matches the crossing.
    c.fillStyle = '#344b58'
    c.fillRect(west - 4 - n, y, n + 5, 8)
    c.fillRect(east, y, n + 5, 8)
    c.fillStyle = '#587681'
    c.fillRect(west - 4 - n, y + 1, n + 5, 2)
    c.fillRect(east + 2, y + 1, n + 3, 2)
    for (let x = west + 4; x < east - 4; x += 12) {
      c.fillStyle = shade[((Math.imul(x, 93841) ^ Math.imul(y, 374761393)) >>> 7) % 4]
      c.fillRect(x, y, 12, 8)
    }
    c.fillStyle = '#51818d'
    c.fillRect(west + 8 + ((y * 3 + 30000) % 78), y + 4, 10 + n, 1)
  }
  // The planks genuinely span exactly the collision opening.
  c.fillStyle = '#1a2633'
  c.fillRect(west - 15, bridgeY - 27, east - west + 30, 54)
  c.fillStyle = '#4a3e3e'
  c.fillRect(west - 12, bridgeY - 24, east - west + 24, 48)
  for (let x = west - 12; x < east + 12; x += 9) {
    c.fillStyle = x % 3 === 0 ? '#83736a' : '#726259'
    c.fillRect(x, bridgeY - 23, 8, 46)
    c.fillStyle = '#4f4845'
    c.fillRect(x + 2, bridgeY - 16, 1, 31)
  }
  for (const y of [bridgeY - 24, bridgeY + 22]) {
    c.fillStyle = '#c1a88a'
    c.fillRect(west - 12, y, east - west + 24, 2)
  }
  // Worn blocks overlap across the bent, walkable southern ford.
  for (let x = west - 8; x < east + 12; x += 16) {
    const y = stoneCenter(Math.max(west, Math.min(east, x)))
    c.fillStyle = '#253342'
    c.fillRect(x - 1, y - 30, 18, 60)
    c.fillStyle = '#657e85'
    c.fillRect(x, y - 26, 16, 52)
    c.fillRect(x + 2, y - 29, 12, 58)
    c.fillStyle = '#8eaaa9'
    c.fillRect(x + 2, y - 28, 12, 3)
    c.fillRect(x, y - 24, 2, 10)
    c.fillStyle = '#4c636d'
    c.fillRect(x + 3, y + 17, 10, 6)
    c.fillStyle = '#638675'
    c.fillRect(x + 5, y + 13 + (x % 5), 5, 4)
  }
  c.restore()
}

// Only moving water highlights are drawn each frame; the banks and crossings
// are baked into the existing woodland ground, like the flagstones.
export function drawFordRipples(c, time, left, right, top, bottom) {
  if (right < 640 || left > 820) return
  c.save()
  c.fillStyle = '#8bbbc166'
  for (let y = Math.floor(top / 24) * 24; y < bottom; y += 24) {
    const x = FORD.west + 10 + ((Math.floor(time * 11) + y * 3 + 30000) % 91)
    if (streamBlocked(x, y) && streamBlocked(x + 6, y)) c.fillRect(x, y, 6, 1)
  }
  c.restore()
}
