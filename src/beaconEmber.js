export const LOWER_BEACON = { x: -19, y: 21, name: 'Light the lower beacon' }
export const LEE_BRAZIER = {
  x: -156,
  y: 8,
  name: 'Relight the coals at the lee brazier',
}
export const WIND_REACH = { start: -253, end: -42 }
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)

export function heatAfterCrossing(heat, player, pathY, dt) {
  if (heat <= 0 || player.x < WIND_REACH.start || player.x > WIND_REACH.end)
    return heat
  const lee = player.y - pathY > 47
  return Math.max(0, heat - (player.guard ? 0.12 : lee ? 0.18 : 1.18) * dt)
}

export function emberTarget(heat) {
  return heat > 0 ? LOWER_BEACON : LEE_BRAZIER
}

export function emberPrompt(heat, player) {
  const mark = emberTarget(heat)
  return distance(player, mark) < (heat > 0 ? 35 : 53) ? mark : null
}
