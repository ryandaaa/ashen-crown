// The waystation's loaded sled follows its towline, not Kael's checkpoint.
// Off-axis wind falls away behind the two snow fences.
export const GRAIN_STOPS = Object.freeze([
  { x: 1135, offset: 62, name: 'Tow to the lee fence' },
  { x: 1450, offset: -65, name: 'Cut across to the stone wall' },
  { x: 1780, offset: 18, name: 'Bring the grain to the loading dock' },
])

const range = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
export const withinGrainStop = (sled, stop) => range(sled, stop) < 58

export function makeGrainSled(x, y) {
  return { x, y, hitched: false, vx: 0, vy: 0, moving: false }
}

export function grainPrompt(player, sled, target, last) {
  if (!sled.hitched && range(player, sled) < 78)
    return { name: 'Hitch the grain sled' }
  if (
    sled.hitched &&
    last &&
    withinGrainStop(sled, target) &&
    range(player, target) < 105
  )
    return { name: 'Unload the winter grain' }
  return null
}

export function tickGrainSled(game, sled, h, centerY) {
  if (!sled.hitched) return
  const p = game.player
  const dx = p.x - sled.x,
    dy = p.y - sled.y
  const gap = Math.hypot(dx, dy)
  const tension = Math.max(0, gap - 38)
  const pull = Math.min(245, tension * 8)
  const exposed = Math.abs(sled.y - centerY) < 55
  const crosswind =
    exposed && sled.x > 975 && sled.x < 1280
      ? -54
      : exposed && sled.x > 1310 && sled.x < 1660
        ? 58
        : 0
  const damping = 1 - Math.exp(-h * (p.guard ? 16 : 6))
  const brake = p.guard ? 0.65 : 1
  const wantX = gap ? (dx / gap) * pull * brake : 0
  const wantY =
    (gap ? (dy / gap) * pull * brake : 0) + crosswind * (p.guard ? 0.16 : 1)
  sled.vx += (wantX - sled.vx) * damping
  sled.vy += (wantY - sled.vy) * damping
  sled.moving = game.moveBody(sled, sled.vx * h, sled.vy * h, 12) > 0.12
}
