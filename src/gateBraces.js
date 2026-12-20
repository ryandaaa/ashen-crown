export const WEST_WINCH = { x: -592, y: 102 }
export const WEST_BRACES = [
  { id: 1, x: -662, y: 35, name: 'Seat the north brace' },
  { id: 2, x: -518, y: 129, name: 'Seat the south brace' },
]
export const WEST_BRACED = WEST_BRACES.reduce(
  (mask, brace) => mask | brace.id,
  0,
)
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)

export function nearestBrace(position, mask) {
  return WEST_BRACES.reduce((best, next) => {
    if (mask & next.id) return best
    return !best || distance(position, next) < distance(position, best)
      ? next
      : best
  }, null)
}

export function bracePrompt(position, mask) {
  const brace = nearestBrace(position, mask)
  return brace && distance(position, brace) < 48 ? brace : null
}

export function readBraceMask(mask) {
  return Number.isInteger(mask) && mask >= 0 && mask <= WEST_BRACED ? mask : 0
}
