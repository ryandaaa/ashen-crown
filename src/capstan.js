// The cloth-road capstan only turns while Kael walks its sweep.
export const CAPSTAN_RADIUS = 71
export const CAPSTAN_START = Math.PI
export const CAPSTAN_TURN = Math.PI * 2
const signedAngle = (a) => Math.atan2(Math.sin(a), Math.cos(a))

export function capstanPoint(wheel, angle = CAPSTAN_START) {
  return {
    x: wheel.x + Math.cos(angle) * CAPSTAN_RADIUS,
    y: wheel.y + Math.sin(angle) * CAPSTAN_RADIUS,
  }
}

export function capstanTarget(wheel) {
  return capstanPoint(
    wheel,
    CAPSTAN_START + (wheel.engaged ? wheel.turn + 0.37 : 0),
  )
}

export function tickCapstan(wheel, player) {
  const dx = player.x - wheel.x,
    dy = player.y - wheel.y
  const angle = Math.atan2(dy, dx)
  const radius = Math.hypot(dx, dy)
  const staysAtBar =
    Math.abs(radius - CAPSTAN_RADIUS) <= 18 &&
    Math.abs(signedAngle(angle - CAPSTAN_START - wheel.turn)) <= 0.58
  if (!staysAtBar) {
    wheel.previous = null
    return false
  }
  if (wheel.previous !== null) {
    const drag = signedAngle(angle - wheel.previous)
    if (drag > 0 && drag < 0.24) wheel.turn += drag
  }
  wheel.previous = angle
  return wheel.turn >= CAPSTAN_TURN - 0.09
}
