// Opening the sea-lock lets the first wash run west along the sunken road.
// Art and contact detection share the same slanted cross-section.
export const WASH = Object.freeze({
  east: 1976,
  west: 835,
  north: -134,
  south: 146,
  skew: 0.33,
  halfWidth: 21,
  warning: 1.2,
  travel: 2.55,
  interval: 5.8,
})

export const washEdge = (x, y) => x + y * WASH.skew

function touchWasher(game, wave, actor, previous, next, hero, events) {
  if (
    wave.touched.has(actor) ||
    actor.hp <= 0 ||
    actor.y < WASH.north ||
    actor.y > WASH.south
  )
    return
  if (actor.onPlatform || actor.perch || !game.tide.bodyAt(actor.x, actor.y))
    return
  if (
    actor.x < washEdge(next - WASH.halfWidth, actor.y) ||
    actor.x > washEdge(previous + WASH.halfWidth, actor.y)
  )
    return
  wave.touched.add(actor)
  if (hero && (actor.guard || actor.dash > 0)) {
    if (actor.guard) events.push({ type: 'washBrace', x: actor.x, y: actor.y })
    return
  }
  if (hero) actor.mana = Math.max(0, actor.mana - 12)
  game.moveBody(actor, hero ? -66 : -108, 0, 8)
  events.push({ type: 'washSplash', x: actor.x, y: actor.y, hero })
}

export function stepBackwash(game, dt, events) {
  if (game.stage !== 'run' || !game.lockOpen) {
    game.backwash = null
    return
  }
  const player = game.player
  if (!game.backwash) {
    if (player.x > WASH.east + 44 || player.x < WASH.west - 54) return
    game.backwash = {
      elapsed: 0,
      x: WASH.east,
      warning: true,
      resting: false,
      touched: new Set(),
    }
    events.push({
      type: 'notice',
      text: 'Sea-lock surge. Brace or get out of the channel.',
    })
  }
  const wave = game.backwash
  const h = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0))
  wave.elapsed += h
  if (wave.elapsed >= WASH.interval) {
    if (player.x < WASH.west - 54 || player.x > WASH.east + 44) {
      game.backwash = null
      return
    }
    wave.elapsed -= WASH.interval
    wave.x = WASH.east
    wave.touched.clear()
  }
  wave.warning = wave.elapsed < WASH.warning
  wave.resting = wave.elapsed >= WASH.warning + WASH.travel
  if (wave.warning || wave.resting) return

  const wasX = wave.x
  wave.x =
    WASH.east -
    (WASH.east - WASH.west) * ((wave.elapsed - WASH.warning) / WASH.travel)
  touchWasher(game, wave, player, wasX, wave.x, true, events)
  for (const enemy of game.enemies)
    touchWasher(game, wave, enemy, wasX, wave.x, false, events)
}
