// Hadda carries the standard between two sheltered hollows; she needs Kael nearby.
export const BANNER_STOPS = Object.freeze([
  { x: 224, offset: -65, name: 'Escort Hadda to the low furrow' },
  { x: 405, offset: 48, name: 'Escort Hadda to the wagon shelter' },
])
export const BANNER_LEASH = 150
export const BANNER_DANGER = 98
const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)

export function bannerPoint(stop, centerY) {
  return { ...stop, y: centerY + stop.offset }
}

export function bannerStatus(carrier, player, enemies, destination) {
  if (enemies.some(e => e.hp > 0 && dist(e, carrier) < BANNER_DANGER)) return 'blocked'
  if (dist(carrier, player) > BANNER_LEASH) return 'separated'
  if (dist(carrier, destination) < 9) return 'arrived'
  return 'walking'
}

export function stepBanner(carrier, player, enemies, destination, dt, moveBody) {
  const status = bannerStatus(carrier, player, enemies, destination)
  carrier.moving = status === 'walking'
  carrier.bannerLow = status === 'blocked' || status === 'separated'
  if (!carrier.moving) return status
  const dx = destination.x - carrier.x, dy = destination.y - carrier.y
  const distance = Math.hypot(dx, dy)
  const travel = Math.min(distance, 122 * dt)
  carrier.fx = dx / distance
  carrier.fy = dy / distance
  moveBody(carrier, carrier.fx * travel, carrier.fy * travel, 8)
  return bannerStatus(carrier, player, enemies, destination)
}
