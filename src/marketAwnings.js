// The slats leave one unlit side at each row. Artwork, navigation and clipping share these bounds.
export const MARKET_AWNINGS = [
  { x: 1124, side: 1, name: 'Take the shade beneath the woven awning' },
  { x: 1194, side: -1, name: 'Cross to the striped awning' },
  { x: 1261, side: 1, name: 'Slip under the last canvas' },
]
export const SHADOW_EDGE = 38
const SHADE_CENTRE = 65
const LIP = 17

export function awningTarget(row) {
  return { x: row.x + LIP, y: row.y + SHADE_CENTRE * row.side }
}

export function crossAwning(row, player) {
  if (player.x < row.x) return 'approach'
  if ((player.y - row.y) * row.side >= SHADOW_EDGE) return 'clear'
  // Stop at the lit boundary, but leave sideways movement entirely free.
  player.x = row.x - 1
  return 'lit'
}
