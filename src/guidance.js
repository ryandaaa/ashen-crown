import { interaction, objective } from './chapter.js'

const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
const steps = [
  [-1, 0],
  [1, 0],
  [0, -1],
  [0, 1],
  [-1, -1],
  [1, -1],
  [-1, 1],
  [1, 1],
]
function clear(a, b, blocked) {
  const count = Math.ceil(distance(a, b) / 7)
  for (let i = 1; i <= count; i++) {
    const k = i / count
    if (blocked(a.x + (b.x - a.x) * k, a.y + (b.y - a.y) * k)) return false
  }
  return true
}

// Route around buildings and the river. Stop short of solid interaction targets.
export function nextWaypoint(start, goal, blocked) {
  if (clear(start, goal, blocked)) return goal
  const origin = { x: start.x, y: start.y, cost: 0, rank: 0 }
  const frontier = [origin],
    seen = new Map()
  let best = origin
  for (let n = 0; n < 2800 && frontier.length; n++) {
    let j = 0
    for (let k = 1; k < frontier.length; k++) if (frontier[k].rank < frontier[j].rank) j = k
    const current = frontier[j]
    frontier[j] = frontier.at(-1)
    frontier.pop()
    const d = distance(current, goal)
    if (d < distance(best, goal)) best = current
    if (d < 42) break
    for (const [dx, dy] of steps) {
      const x = current.x + 16 * dx,
        y = current.y + 10 * dy
      const cost = current.cost + (dx && dy ? 22.3 : 16)
      const key = (x - start.x) * 4096 + (y - start.y)
      if ((seen.get(key) ?? Infinity) <= cost) continue
      seen.set(key, cost)
      const node = { x, y, cost, parent: current }
      if (!clear(current, node, blocked)) continue
      node.rank = cost + distance(node, goal) * 1.12
      frontier.push(node)
    }
  }
  while (best.parent && best.parent !== origin && !clear(origin, best, blocked)) best = best.parent
  return best
}

export function makeGuide() {
  let route
  return function drawGuide(c, g, time, reduce, arrow, lift = 0) {
    const [_, goal] = objective(g),
      p = g.player
    if (!goal || interaction(g) || (g.enemies.includes(goal) && distance(p, goal) < 275)) return
    if (
      !route ||
      route.g !== g ||
      route.gx !== goal.x ||
      route.gy !== goal.y ||
      distance(route, p) > 23
    ) {
      route = {
        g,
        x: p.x,
        y: p.y,
        gx: goal.x,
        gy: goal.y,
        point: nextWaypoint(p, goal, (x, y) => !g.canStand(x, y, 5)),
      }
    }
    const q = route.point,
      d = distance(p, q)
    if (d < 12) return
    const a = Math.atan2((q.y - p.y) * 1.55, q.x - p.x)
    const base = Math.min(55, d * 0.58)
    c.save()
    c.translate(Math.round(p.x), Math.round(p.y - lift))
    c.scale(1, 1 / 1.55)
    c.rotate(a)
    for (let i = 0; i < 3; i++) {
      const x = base + i * 22
      if (i && x > d - 12) break
      c.globalAlpha =
        (i === 0 ? 1 : 1 - i * 0.12) * (reduce ? 1 : 0.91 + 0.09 * Math.sin(time * 5 - i * 1.25))
      c.drawImage(arrow, x - 12, -16, 24, 32)
    }
    c.restore()
  }
}
