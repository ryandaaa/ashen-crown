// Eastwatch's river-bank outworks are a real loop between Ember Bridge and the old watchyard.
// Low stone breastworks hide the player from the pickets, not from a pursuing swordsman.
export const OUTWORK_STAGES = Object.freeze([
  'eastwatch-bank',
  'eastwatch-stores',
  'eastwatch-breach',
  'eastwatch-open',
])
export const BANK_ENTRY = { x: 650, y: -75 }
export const BANK_POST = { x: 635, y: -175 }
export const STORES_ENTRY = { x: 636, y: -270 }
export const STORES_POST = { x: 665, y: -352 }
export const BREACH_ENTRY = { x: 704, y: -414 }
export const BARRIER = { x: 795, y: -414, top: -515, bottom: -278, gap: 46 }
const BARRIER_SLOPE = -0.42
export const barrierLineX = (y) => BARRIER.x + (y - BARRIER.y) * BARRIER_SLOPE
export const BREACH_EXIT = { x: 836, y: -414 }
export const COVER = Object.freeze([
  { x: 678, y: -142, rx: 35, ry: 12 },
  { x: 735, y: -221, rx: 32, ry: 13 },
  { x: 626, y: -307, rx: 29, ry: 12 },
  { x: 720, y: -351, rx: 37, ry: 13 },
  { x: 649, y: -446, rx: 34, ry: 12 },
])
const path = [
  BANK_ENTRY,
  { x: 610, y: -210 },
  STORES_ENTRY,
  { x: 675, y: -385 },
  BREACH_ENTRY,
  BREACH_EXIT,
  { x: 805, y: -350 },
  { x: 810, y: -262 },
  { x: 840, y: -200 },
  { x: 839, y: -113 },
]
export const isOutworkStage = (stage) => OUTWORK_STAGES.includes(stage)
export const barrierReleased = (stage) =>
  [
    'eastwatch-open',
    'eastwatch-watch',
    'eastwatch-cart',
    'eastwatch-enter',
    'captain',
    'orders',
  ].includes(stage)
export const outworkGround = (x, y) =>
  x >= 545 && x <= 920 && y >= -540 && y <= -90
export function outworkPathDistance(x, y) {
  if (!outworkGround(x, y)) return Infinity
  let best = Infinity
  for (let i = 1; i < path.length; i++) {
    const a = path[i - 1],
      b = path[i],
      dx = b.x - a.x,
      dy = (b.y - a.y) * 1.55
    const px = x - a.x,
      py = (y - a.y) * 1.55
    const k = Math.max(
      0,
      Math.min(1, (px * dx + py * dy) / (dx * dx + dy * dy)),
    )
    best = Math.min(best, Math.hypot(px - k * dx, py - k * dy))
  }
  return best
}
export function outworkBlocks(stage, x, y) {
  if (COVER.some((o) => Math.abs(x - o.x) < o.rx && Math.abs(y - o.y) < o.ry))
    return true
  if (
    Math.abs(x - barrierLineX(y)) < 9 &&
    y >= BARRIER.top &&
    y <= BARRIER.bottom
  )
    return !barrierReleased(stage) || Math.abs(y - BARRIER.y) > BARRIER.gap
  return false
}
// The locked shot ends at the first actual breastwork, even when the player
// moves behind it after the bowstring was drawn.
export function clipOutworkBolt(stage, e, tx, ty) {
  const walls = [...COVER]
  if (!barrierReleased(stage))
    walls.push({
      x: BARRIER.x,
      y: (BARRIER.top + BARRIER.bottom) / 2,
      rx: 9,
      rail: true,
      ry: (BARRIER.bottom - BARRIER.top) / 2,
    })
  else
    for (const [y0, y1] of [
      [BARRIER.top, BARRIER.y - BARRIER.gap],
      [BARRIER.y + BARRIER.gap, BARRIER.bottom],
    ])
      walls.push({
        x: BARRIER.x,
        y: (y0 + y1) / 2,
        rx: 9,
        rail: true,
        ry: (y1 - y0) / 2,
      })
  let hit = 1
  for (const o of walls) {
    let near = 0,
      far = 1
    const sx = o.rail ? e.x - (e.y - BARRIER.y) * BARRIER_SLOPE : e.x
    const ex = o.rail ? tx - (ty - BARRIER.y) * BARRIER_SLOPE : tx
    for (const [start, d, lo, hi] of [
      [sx, ex - sx, o.x - o.rx, o.x + o.rx],
      [e.y, ty - e.y, o.y - o.ry, o.y + o.ry],
    ]) {
      if (Math.abs(d) < 0.001) {
        if (start < lo || start > hi) {
          near = 2
          break
        }
        continue
      }
      const a = (lo - start) / d,
        b = (hi - start) / d
      near = Math.max(near, Math.min(a, b))
      far = Math.min(far, Math.max(a, b))
    }
    if (near <= far && far >= 0 && near < hit && near >= 0) hit = near
  }
  return {
    x: e.x + (tx - e.x) * hit,
    y: e.y + (ty - e.y) * hit,
    covered: hit < 1,
  }
}
export function canBreach(p, dir) {
  return (
    p.dash > 0 &&
    dir?.x > 0.45 &&
    p.x < barrierLineX(p.y) &&
    barrierLineX(p.y) - p.x <= 32 &&
    Math.abs(p.y - BARRIER.y) <= BARRIER.gap - 12
  )
}
const near = (p, q) => Math.hypot(p.x - q.x, (p.y - q.y) * 1.55)
export function outworkGoal(g) {
  const p = g.player
  if (g.road === 'eastwatch-bank' || g.road === 'eastwatch-stores') {
    const post = g.road === 'eastwatch-bank' ? BANK_POST : STORES_POST
    const foe = g.enemies.reduce(
      (best, e) => (!best || near(e, p) < near(best, p) ? e : best),
      null,
    )
    return foe
      ? [
          g.road === 'eastwatch-bank'
            ? 'Clear the riverbank pickets'
            : 'Clear the supply yard',
          foe,
        ]
      : [
          g.road === 'eastwatch-bank'
            ? 'Reach the riverbank pickets'
            : 'Reach the supply yard',
          post,
        ]
  }
  if (g.road === 'eastwatch-breach')
    return [
      'Flash Step through the cracked stockade',
      { x: BARRIER.x - 22, y: BARRIER.y },
    ]
  return ['Pass through the broken stockade', BREACH_EXIT]
}
export function outworkDrawItems(stage) {
  const items = COVER.map((o) => ({ ...o, outworkStone: true }))
  const open = barrierReleased(stage)
  for (let y = BARRIER.top; y <= BARRIER.bottom; y += 13) {
    const middle = Math.abs(y - BARRIER.y) < BARRIER.gap
    items.push({
      x: barrierLineX(y),
      y,
      outworkRail: true,
      middle,
      broken: open && middle,
    })
  }
  return items
}
export function drawOutworkItem(c, o) {
  const x = Math.round(o.x),
    y = Math.round(o.y)
  const box = (dx, dy, w, h, col) => {
    c.fillStyle = col
    c.fillRect(x + dx, y + dy, w, h)
  }
  if (o.outworkStone) {
    const w = o.rx * 2,
      h = 22
    box(-o.rx - 3, -o.ry - 2, w + 6, 2 * o.ry + 8, '#352b2966')
    box(-o.rx, -h - o.ry, w, h + o.ry, '#524e48')
    for (let row = 0; row < 3; row++)
      for (let col = -o.rx - (row % 2) * 8; col < o.rx; col += 16) {
        const x0 = Math.max(-o.rx, col),
          x1 = Math.min(o.rx, col + 15)
        box(
          x0,
          -h + row * 7 - 4,
          x1 - x0,
          6,
          ['#827b65', '#958975', '#746c59'][(row + Math.abs(col)) % 3],
        )
        box(x0, -h + row * 7 - 4, x1 - x0, 1, '#b2a07c')
      }
    box(-o.rx, -h - o.ry, w, 7, '#b0a080')
    for (let j = -o.rx + 5; j < o.rx; j += 13)
      box(j, -h - o.ry + 2, 7, 2, '#8b826e')
    return
  }
  const poly = (points, fill) => {
    c.fillStyle = fill
    c.beginPath()
    points.forEach(([dx, dy], i) =>
      i ? c.lineTo(x + dx, y + dy) : c.moveTo(x + dx, y + dy),
    )
    c.closePath()
    c.fill()
  }
  if (o.broken) {
    poly(
      [
        [-11, 0],
        [6, -6],
        [16, 0],
        [-2, 8],
      ],
      '#4a362b',
    )
    poly(
      [
        [-9, -3],
        [3, -7],
        [9, -3],
        [-3, 2],
      ],
      '#b58d58',
    )
    box(-8, -10, 5, 7, '#50372d')
    return
  }
  // Slanted row of oak stakes on the ground line; the weakened panel is split,
  // pale exposed wood instead of another gold interaction widget.
  poly(
    [
      [-10, 0],
      [5, -5],
      [15, 4],
      [-1, 11],
    ],
    '#352b296c',
  )
  poly(
    [
      [-10, -31],
      [0, -37],
      [9, -31],
      [9, 4],
      [-10, 6],
    ],
    o.middle ? '#84563c' : '#60452e',
  )
  poly(
    [
      [-10, -31],
      [0, -37],
      [1, 3],
      [-10, 6],
    ],
    o.middle ? '#a2794c' : '#9b7444',
  )
  poly(
    [
      [0, -37],
      [9, -31],
      [1, -27],
      [-10, -31],
    ],
    '#c09760',
  )
  box(-3, -27, 2, 30, '#553e2e')
  box(5, -26, 2, 27, '#46382d')
  poly(
    [
      [-11, -11],
      [9, -16],
      [9, -11],
      [-11, -6],
    ],
    '#3b332c',
  )
  box(-3, -11, 3, 2, '#b7a181')
  if (o.middle) {
    poly(
      [
        [-9, -27],
        [-4, -25],
        [-1, -16],
        [4, -18],
        [7, -7],
        [3, -10],
        [0, -13],
        [-4, -12],
        [-7, -23],
      ],
      '#e2c18c',
    )
    poly(
      [
        [-6, -25],
        [-3, -24],
        [0, -16],
        [4, -17],
        [6, -9],
        [3, -12],
        [1, -13],
        [-2, -14],
      ],
      '#3b2e26',
    )
  }
}
