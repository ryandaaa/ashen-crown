// When the storm bell rings, the street actually empties. The two residents
// take the open southern lane to the sixth door; Mira waits for the last one.
// Only real enemy position obstructs their retreat. There is no escort HP,
// countdown, or penalty for stepping out of the ward to clear the way.
const door = { x: -533, y: 86 }
const path = [{ x: -189, y: 94 }, { x: -350, y: 94 }, { x: -533, y: 94 }, door]
const makeResident = (x, y, coat) => ({
  x, y, coat, leg: 0, sheltered: false, waiting: false, stride: 0,
})
export const shelterDoor = door
export function startShelter() {
  return {
    residents: [makeResident(-72, 90, 'ochre'), makeResident(-24, 96, 'indigo')],
    mira: { x: -189, y: 49, leg: -1, returning: 0, returned: false, stride: 0, waiting: false },
  }
}
const nearThreat = (a, enemies) =>
  enemies.some(e => e.hp > 0 && Math.hypot(e.x - a.x, (e.y - a.y) * 1.55) < 108)

function walk(g, a, target, dt) {
  const dx = target.x - a.x, dy = target.y - a.y
  const d = Math.hypot(dx, dy)
  if (d < 0.5) return true
  const step = Math.min(d, 124 * dt)
  const travelled = g.moveBody(a, dx / d * step, dy / d * step, 5)
  a.stride += travelled / 15
  return Math.hypot(target.x - a.x, target.y - a.y) < 0.5
}
export function shelterCount(s) {
  return s?.residents.filter(a => a.sheltered).length ?? 0
}
export function shelterDone(s) {
  return !!s && s.residents.every(a => a.sheltered)
}
export function stepShelter(g, dt, events) {
  const s = g.shelter
  if (!s) return
  for (const a of s.residents) {
    if (a.sheltered) continue
    a.waiting = nearThreat(a, g.enemies)
    if (a.waiting) continue
    if (walk(g, a, path[a.leg], dt)) {
      a.leg++
      if (a.leg === path.length) {
        a.sheltered = true
        events.push({ type: 'residentSheltered', x: door.x, y: door.y, count: shelterCount(s) })
      }
    }
  }
  // Mira leads from the near end of the street, then stays at the door as
  // the last resident enters. Once it is safe she walks back to her old post.
  const m = s.mira
  if (m.returned) return
  m.waiting = nearThreat(m, g.enemies)
  if (m.waiting) return
  if (m.leg < 0) {
    if (walk(g, m, path[0], dt)) m.leg++
  } else if (m.leg < path.length - 1) {
    if (walk(g, m, path[m.leg + 1], dt)) m.leg++
  } else if (shelterDone(s)) {
    const back = [{ x: -533, y: 94 }, { x: -350, y: 94 }, { x: -189, y: 94 }, { x: -189, y: 49 }]
    if (walk(g, m, back[m.returning], dt)) {
      m.returning++
      m.returned = m.returning === back.length
    }
  }

}
export function shelterGoal(s) {
  return s?.residents.find(a => !a.sheltered && a.waiting) ??
    s?.residents.find(a => !a.sheltered)
}
