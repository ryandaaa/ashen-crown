// The ship rolls; each unsecured load travels across its own section of deck.
export const SHIP_LOADS = Object.freeze([
  { x: 1955, phase: -.65, name: 'Lash the forward barrel' },
  { x: 2070, phase: 1.7, name: 'Lash the amidships crate' },
  { x: 2190, phase: 3.2, name: 'Lash the aft barrel' },
])
export const ROLL_AMPLITUDE = 62
const speed = 1.7
const dist = (a, b) => Math.hypot(a.x-b.x, a.y-b.y)

export function readLashes(raw) {
  const values = SHIP_LOADS.map((_, i) => Array.isArray(raw) && Number.isInteger(raw[i]) &&
    Math.abs(raw[i]) <= ROLL_AMPLITUDE ? raw[i] : null)
  if (values.every(v => v !== null)) values[values.length - 1] = null
  return values
}
export function makeRolls(lashes, centerY) {
  return SHIP_LOADS.map((mark, i) => {
    const center = centerY(mark.x)
    const tied = lashes[i] !== null
    return { ...mark, id:i, center, phase:mark.phase, tied,
      y:center + (tied ? lashes[i] : Math.sin(mark.phase)*ROLL_AMPLITUDE),
      velocity:tied ? 0 : Math.cos(mark.phase)*ROLL_AMPLITUDE*speed,
      braced:false }
  })
}
export function nearestLoad(loads, player) {
  return loads.filter(l => !l.tied).reduce((best, l) =>
    !best || dist(l,player)<dist(best,player) ? l : best, null)
}
export function lashable(loads, player) {
  const load=nearestLoad(loads,player)
  return load && dist(load,player)<38 &&
    (player.guard || load.braced || Math.abs(load.velocity)<25) ? load : null
}

export function tickRoll(load, player, dt) {
  if (load.tied) return 'tied'
  const touching=dist(load,player)<40
  load.braced=touching && player.guard
  if (load.braced) { load.velocity=0; return 'braced' }
  const previous=load.y
  load.phase += dt * speed
  load.y=load.center + Math.sin(load.phase)*ROLL_AMPLITUDE
  load.velocity= (load.y-previous)/Math.max(dt,1e-6)
  // Test against the swept strip, not just the last rendered position.
  const touched = Math.abs(player.x-load.x)<28 &&
    player.y>Math.min(previous,load.y)-20 && player.y<Math.max(previous,load.y)+20
  return touched && Math.abs(load.velocity)>43 && !player.guard && !player.invuln
    ? 'bump' : 'rolling'
}
