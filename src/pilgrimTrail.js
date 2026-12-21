// The king's scouts use the old pilgrims' road before the oath shrine.
// A runner has to physically reach the signal horn; ignoring him is a choice, not a timer.
export const PILGRIM_STAGES = Object.freeze([
  'trail',
  'trail-ridge',
  'trail-descent',
])
export const TRAIL_POST = { x: -465, y: -20 }
export const RUNNER_START = { x: -390, y: -30 }
export const TRAIL_HORN = { x: -328, y: -265 }
export const RIDGE_ENTRY = { x: -322, y: -217 }
export const RIDGE_POST = { x: -145, y: -226 }
export const DESCENT_ENTRY = { x: -103, y: -190 }
export const RUNNER_PATH = [
  { x: -355, y: -112 },
  { x: -355, y: -202 },
  TRAIL_HORN,
]
export const BANK_GUARDS = [
  [-437, 44],
  [-384, 65],
  [-320, 48],
]
export const HORN_GUARDS = [
  [-390, -240],
  [-299, -273],
]
export const RIDGE_GUARDS = [
  [-181, -270],
  [-135, -180],
  [-75, -215],
]
export const RIDGE_BOWS = [
  [-95, -280],
  [-34, -166],
]
const TRACK = [
  { x: -685, y: 4 },
  { x: -550, y: 7 },
  TRAIL_POST,
  { x: -367, y: -125 },
  RIDGE_ENTRY,
  { x: -270, y: -240 },
  { x: -205, y: -245 },
  RIDGE_POST,
  DESCENT_ENTRY,
  { x: -40, y: -112 },
  { x: 13, y: -25 },
  { x: 100, y: -32 },
]
const RIFT = { top: -185, bottom: 317 }
export const riftCenter = (y) =>
  -242 + Math.sin((y + 102) / 55) * 12 + (y + 185) * 0.05
export const riftWidth = (y) => {
  const taper = Math.max(
    0,
    Math.min(1, (y - RIFT.top) / 34, (RIFT.bottom - y) / 34),
  )
  const rock = ((Math.imul(Math.floor(y / 12), 173) >>> 0) % 9) - 4
  return 5 + (23 + 4 * Math.cos(y / 27) + rock) * taper
}
export function pilgrimBlocked(x, y) {
  return (
    y >= RIFT.top &&
    y <= RIFT.bottom &&
    Math.abs(x - riftCenter(y)) < riftWidth(y)
  )
}
const isoDist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.55)
export function trackDistance(x, y) {
  let best = Infinity
  for (let i = 1; i < TRACK.length; i++) {
    const a = TRACK[i - 1],
      b = TRACK[i],
      dx = b.x - a.x,
      dy = (b.y - a.y) * 1.55
    const px = x - a.x,
      py = (y - a.y) * 1.55
    const t = Math.max(
      0,
      Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)),
    )
    best = Math.min(best, Math.hypot(px - t * dx, py - t * dy))
  }
  return best
}
export function clearTrailProp(x, y) {
  return (
    (x > -490 && x < -12 && y < -95 && y > -315) ||
    (y >= RIFT.top - 25 &&
      y <= RIFT.bottom + 22 &&
      Math.abs(x - riftCenter(y)) < riftWidth(y) + 23)
  )
}
export function stepSignalRunner(game, e, m, h) {
  if (m.dead || e.hp <= 0) return false
  e.hit = Math.max(0, e.hit - h)
  e.attack = 0
  e.windup = 0
  m.stagger = Math.max(0, m.stagger - h)
  e.moving = false
  if (m.stagger > 0) return false
  const i = m.signalIndex ?? 0,
    goal = RUNNER_PATH[i]
  if (!goal) return false
  if (isoDist(e, goal) < 12) {
    if (i === RUNNER_PATH.length - 1) return true
    m.signalIndex = i + 1
    return false
  }
  const dx = goal.x - e.x,
    dy = goal.y - e.y,
    len = Math.hypot(dx, dy) || 1,
    angle = Math.atan2(dy, dx)
  const speed = 103
  // Steering is still physical: collisions and knockback can delay the runner.
  // If a sword strike pushes him behind a root, steer around it rather than teleport.
  let best = null
  for (const offset of [0, -0.42, 0.42, -0.86, 0.86, -1.4, 1.4, -2.0, 2.0]) {
    const a = angle + offset,
      vx = Math.cos(a),
      vy = Math.sin(a)
    if (!game.canStand(e.x + vx * 12, e.y + vy * 12, 6)) continue
    const rank = Math.hypot(goal.x - e.x - vx * 15, goal.y - e.y - vy * 15)
    if (!best || rank < best.rank) best = { vx, vy, rank }
  }
  const dir = best ?? { vx: dx / len, vy: dy / len }
  e.moving = game.moveBody(e, dir.vx * speed * h, dir.vy * speed * h, 6) > 1e-3
  e.fx = dir.vx
  e.fy = dir.vy
  return false
}
export function pilgrimGoal(g, shrine) {
  const p = g.player
  const runner = g.enemies.find((e) => e.signalRunner && e.hp > 0)
  if (runner) return ['Stop the runner before the horn', runner]
  if (g.enemies.length) {
    const nearest = g.enemies.reduce((a, b) =>
      isoDist(a, p) < isoDist(b, p) ? a : b,
    )
    return [
      g.stage === 'trail'
        ? 'Clear the pilgrims’ road'
        : 'Clear the ridge sentries',
      nearest,
    ]
  }
  if (g.stage === 'trail')
    return ['Follow the hoofprints to the clearing', TRAIL_POST]
  if (g.stage === 'trail-ridge')
    return ['Follow the hoofprints around the split ridge', RIDGE_POST]
  return ['Follow the hoofprints down to the shrine', shrine]
}
export function drawPilgrimGround(c) {
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.floor(x), Math.floor(y), w, h)
  }
  // Independent coordinate sampling preserves the rest of the forest's seeded scenery.
  const trackColors = ['#2f4059', '#344b62', '#39566c', '#49637b', '#506883']
  for (let y = -305; y < 70; y += 3)
    for (let x = -700; x < 150; x += 3) {
      const n =
        ((Math.imul(x + 800, 73856093) ^ Math.imul(y + 400, 19349663)) >>> 0) %
        97
      if (trackDistance(x, y) < 24 + (n % 12) && !pilgrimBlocked(x, y))
        rect(x, y, 3, 3, trackColors[n % 5])
      if (trackDistance(x, y) < 17 && n % 13 === 0 && !pilgrimBlocked(x, y))
        rect(x, y, 5 + (n % 6), 2, '#73899f')
    }
  // The fissure is opaque, stepped pixel art. Its lip uses exactly the same
  // width and centre as collision, so the north shoulder is readable.
  for (let y = RIFT.top; y <= RIFT.bottom; y += 3) {
    const x = riftCenter(y),
      w = riftWidth(y),
      rock = (Math.imul(y + 1024, 197) >> 2) & 7
    // Broad broken shale on each lip, then the shaded vertical face.
    rect(x - w - 7 - rock / 2, y, w * 2 + 14 + rock, 3, '#34475a')
    rect(x - w, y, w * 2, 3, '#102139')
    rect(x - w, y, Math.min(7, w), 3, '#273f52')
    rect(x - w + 6, y, Math.min(5, w), 3, '#1b3048')
    rect(x + w - 5, y, 5, 3, '#192b42')
    if (y % 4 === 0) {
      rect(x - w - 5 - rock / 2, y, 5 + rock / 2, 2, '#738897')
      rect(x - w - 7, y + 2, 4, 2, '#4b6275')
    }
    if (y % 7 === 0) {
      rect(x + w - 1, y, 6 + rock / 2, 2, '#617b88')
      rect(x + w + 3, y + 2, 4, 1, '#283e51')
    }
    if (y % 11 === 0) rect(x - w + 8, y, Math.min(w, 4 + rock), 1, '#405b6c')
    if (y % 19 === 0) rect(x + w - 9, y, 3, 2, '#2e4359')
  }
  // The rider's paired marks bend around the fissure rather than pointing into a wall.
  for (let i = 1; i < TRACK.length; i++) {
    const a = TRACK[i - 1],
      b = TRACK[i],
      dx = b.x - a.x,
      dy = b.y - a.y,
      L = Math.hypot(dx, dy) || 1
    const u = { x: dx / L, y: dy / L },
      v = { x: -u.y, y: u.x }
    for (let s = 10; s < L; s += 27) {
      for (const side of [-1, 1]) {
        const t = s + (side > 0 ? 7 : 0),
          x = a.x + u.x * t + v.x * side * 6,
          y = a.y + u.y * t + v.y * side * 6
        if (pilgrimBlocked(x, y)) continue
        rect(x - 2, y - 2, 6, 3, '#182a40')
        rect(x - 3, y + 1, 2, 4, '#182a40')
        rect(x + 2, y + 1, 2, 4, '#182a40')
        rect(x - 2, y + 4, 6, 1, '#7d929f')
      }
    }
  }
}
export function drawPilgrimHorn(c, alerted) {
  const { x, y } = TRAIL_HORN
  const box = (dx, dy, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x + dx, y + dy, w, h)
  }
  const poly = (pts, col) => {
    c.fillStyle = col
    c.beginPath()
    pts.forEach(([dx, dy], i) =>
      i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy),
    )
    c.closePath()
    c.fill()
  }
  poly(
    [
      [-21, 0],
      [0, -11],
      [21, 0],
      [0, 11],
    ],
    '#17273c',
  )
  poly(
    [
      [-17, 0],
      [0, -8],
      [17, 0],
      [0, 8],
    ],
    '#657587',
  )
  box(-5, -47, 11, 47, '#2c303a')
  box(-4, -46, 4, 46, '#71624e')
  box(-10, -45, 21, 4, '#a59472')
  // Hanging bronze signal horn and its lashing.
  poly(
    [
      [-18, -42],
      [-5, -44],
      [4, -36],
      [16, -35],
      [16, -22],
      [5, -24],
      [-4, -32],
      [-19, -34],
    ],
    '#523b35',
  )
  poly(
    [
      [-18, -42],
      [-5, -42],
      [4, -34],
      [15, -34],
      [15, -26],
      [4, -28],
      [-5, -35],
      [-18, -36],
    ],
    '#b28652',
  )
  box(13, -35, 6, 12, '#d3af72')
  box(16, -33, 4, 8, '#372d35')
  box(-9, -43, 2, 6, '#37404a')
  if (alerted) {
    poly(
      [
        [0, -48],
        [28, -48],
        [23, -42],
        [28, -35],
        [0, -35],
      ],
      '#9d4e48',
    )
    box(1, -48, 18, 2, '#cf8271')
  } else {
    box(0, -45, 5, 15, '#794d47')
  }
}
export function drawRunnerMark(c, e) {
  const x = Math.round(e.x),
    y = Math.round(e.y)
  // A tiny bronze signal horn over the runner makes the tactical priority
  // distinguishable from the otherwise matching Royal Guard uniforms.
  c.fillStyle = '#172438'
  c.fillRect(x + 7, y - 97, 18, 12)
  c.fillStyle = '#d3af72'
  c.fillRect(x + 11, y - 94, 8, 3)
  c.fillStyle = '#a47849'
  c.fillRect(x + 17, y - 95, 3, 6)
  c.fillStyle = '#e8c68c'
  c.fillRect(x + 20, y - 97, 3, 9)
  c.fillStyle = '#694f3d'
  c.fillRect(x + 22, y - 94, 2, 3)
}
