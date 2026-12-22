// Chapter III: Ironhold — "The Ferryman's Price" (segments A to G).
// Map geometry, tide polygons, chains, perches, winches, sluice, platforms, enemies,
// stages, objectives, interactions and verbatim English dialogue from docs/CHAPTER_3.md.

import {
  CART_STOP, BRIDGE_LEVER, CUSTOMS_CHECKPOINTS,
  customsLand, customsBlocks, readCustomsTasks, pushSaltCart, customsGoal,
} from './customsReach.js'
import { QUAY_CRANK, QUAY_APPROACH, QUAY_STORE_STACKS, inQuayStore, quayCrankState, clipQuayBolt } from './quayStore.js'
import { Game } from './engine.js'
import { WAREHOUSE_LATCHES, WAREHOUSE_APPROACH, WAREHOUSE_STAIR_EXIT, WAREHOUSE_LOFT_ENTRY, WAREHOUSE_LOFT_LANDING, isWarehouseZone, readWarehouseTasks, slashCutsLatch } from './warehouseSluice.js'
import { CRANE_LINES, craneCleat, craneGrip, haulFrame, readCranePhase, isCraneYard } from './craneHaul.js'
import { stepBackwash, WASH } from './backwash.js'
import { Tide, pointInPolygon } from './tide.js'
import {
  createNetter,
  createHookman,
  createSergeant,
  createTarshield,
  createRodbearer,
  createCrossbowman,
  createPerch,
  updatePlayerPerch,
} from './harbor.js'
import {
  createLockkeeper,
  lockkeeperHit,
  updateLockkeeper,
  syncLockkeeperPhase,
  dropPlatform,
  PLATFORM_DROP_DAMAGE,
  PHASE2_HP,
  PHASE3_HP,
} from './lockkeeper.js'

const ISO = 1.55
const near = (a, b, r = 96) => Math.hypot(a.x - b.x, (a.y - b.y) * ISO) < r

export const COAST_ROAD = { x: 1080, y: -390 }
export const IRONHOLD_ENTRY = { x: -2018, y: 0 }

export const IRONHOLD_STAGES = [
  'causeway',
  'wall',
  'ferry',
  'chains',
  'lock',
  'run',
  'boat',
  'complete',
]

// ---------------------------------------------------------------------------
// Landmarks & Layout (scaled up per docs/CHAPTER_3.md "Skala naik")
// Causeway is 2x longer with the toll post in the middle.
// Harbour square & ferry house (x: -360..520) keep original coords.
// Lower harbour is ~1.5x wider (x: 520..2037) so D1/D2/D3 feel distinct.
// Sea-lock basin shifts +512 east to stay on the 256x128 iso lattice period.
// ---------------------------------------------------------------------------

export const WALL_TITLE = "THE KING'S MARTYRS · THEY HELD THE WEST GATE"
export const MEMORIAL_WALL = { x: 190, y: -30, length: 380, pitch: 28 }
export const CHALKED_DOOR = { x: -333, y: -166 }
export const NOTICE_BOARD = { x: 80, y: 100 }
export const CANDLE_SELLER = { x: -48, y: -72 }
export const FERRY_HOUSE = { x: 352, y: -134 }
export const ILSE_SPOT = { x: 345, y: -68 }
export const FERRY_STEPS = { x: 360, y: 192 }
export const BOAT_SPOT = { x: 360, y: 268 }
export const KING_SHIP = { x: 155, y: 410 }

// ---------------------------------------------------------------------------
// Scale-up art placement. The sprites from art/ironhold.md are drawn on the crane's diagonal
// grid: u runs up-left, v runs up-right, z up. isoAt(origin)(u, v, z) gives the world point,
// and world = screen. The ground footprint of a raised deck is its screen polygon plus the
// elevation, because actors on a perch are drawn that much higher than their world position.
// ---------------------------------------------------------------------------
const isoAt = (o) => (u, v, z = 0) => ({ x: Math.round(o.x - u + v), y: Math.round(o.y - 0.5 * (u + v) - z) })
const quad = (at, u0, u1, v0, v1) => [at(u0, v0), at(u1, v0), at(u1, v1), at(u0, v1)]
// A line of small blocks along a polygon edge, to keep walkers on a deck or out from under it.
// `gaps` are {edge, t0, t1} stretches (t from 0 to 1 along edge `edge`) left open, for a stair mouth.
function fenceAlong(name, pts, gaps = [], step = 10, rx = 4, ry = 3) {
  const out = []
  for (let i = 0; i < pts.length; i++) {
    const a = pts[i]
    const b = pts[(i + 1) % pts.length]
    const n = Math.max(1, Math.ceil(Math.hypot(b.x - a.x, (b.y - a.y) * 2) / step))
    for (let k = 0; k <= n; k++) {
      const t = k / n
      const e = k === n ? (i + 1) % pts.length : i // the corner at the end of an edge belongs to the next one
      const tt = k === n ? 0 : t
      if (gaps.some((g) => g.edge === i && t >= g.t0 && t <= g.t1)) continue
      if (k === n && gaps.some((g) => g.edge === e && tt >= g.t0 && tt <= g.t1)) continue
      out.push({ name, x: Math.round(a.x + (b.x - a.x) * t), y: Math.round(a.y + (b.y - a.y) * t), rx, ry })
    }
  }
  return out
}

// Toll post in the middle of the doubled causeway. The gatehouse stands on the north bank, the
// barrier beam lies across the road from its north post to its south catch post.
export const TOLL_POST = Object.freeze({ x: -1230, y: 0, barrierX: -1230 })
export const TOLL_ART = Object.freeze({ gatehouse: { x: -1217, y: -110 }, northPost: { x: -1230, y: -108 }, southPost: { x: -1230, y: 104 } })
const tollAt = isoAt(TOLL_ART.gatehouse)
export const TOLL_WINCHES = Object.freeze([
  { id: 'toll-north', kind: 'toll', x: -1290, y: -56, hold: 3, label: 'Hold to wind the barrier' },
  { id: 'toll-south', kind: 'toll', x: -1290, y: 56, hold: 3, label: 'Hold to wind the barrier' },
])
export const TOLL_FOOT = quad(tollAt, 0, 60, 0, 52)
const TOLL_LANDING = quad(tollAt, 60, 116, 6, 46) // the stair and the ground at its foot
export const TOLL_PERCH = createPerch({
  id: 'toll-roof',
  points: TOLL_FOOT,
  elevation: 54,
  stairs: [{ id: 'toll-stair', ...tollAt(84, 24), radius: 44, to: tollAt(30, 26) }],
})

// D1: Warehouse sluice, loft & west stair
export const WAREHOUSE_ART = Object.freeze({ loft: { x: 904, y: -418 }, sluice: { x: 911, y: -269 } })
const loftAt = isoAt(WAREHOUSE_ART.loft)
const sluiceAt = isoAt(WAREHOUSE_ART.sluice)
export const WAREHOUSE_SLUICE = Object.freeze({ x: 880, y: -305, radius: 125, chargeTime: 20 })
export const SLUICE_FOOT = quad(sluiceAt, 0, 62, 0, 22)
export const LOFT_FOOT = quad(loftAt, 0, 176, 0, 64)
export const WAREHOUSE_LOFT = createPerch({
  id: 'warehouse-loft',
  points: LOFT_FOOT,
  elevation: 62,
  stairs: [{ id: 'warehouse-west-stair', ...loftAt(202, 17), radius: 60, to: loftAt(150, 32) }],
})

// D2: Crane yard, gantry with two stairs & two winches
export const CRANE_BASE = { x: 1120, y: 380 }
export const CRANE_ART = Object.freeze({ x: 1058, y: 393 }) // front foot of the near trestle, ironhold_gantry (330, 262)
const craneAt = isoAt(CRANE_ART)
export const CRANE_GANTRY = Object.freeze([
  { x: 1058, y: 293 },
  { x: 888, y: 208 },
  { x: 916, y: 194 },
  { x: 1086, y: 279 },
])
export const CRANE_PERCH = createPerch({
  id: 'crane-gantry',
  points: [
    { x: 1058, y: 393 },
    { x: 888, y: 308 },
    { x: 916, y: 294 },
    { x: 1086, y: 379 },
  ],
  elevation: 100,
  stairs: [
    { id: 'crane-stair-west', x: 868, y: 292, radius: 46, to: craneAt(150, 14) },
    { id: 'crane-stair-east', ...craneAt(62, -32), radius: 46, to: craneAt(62, 10) },
  ],
})
export const CRANE_WINCHES = Object.freeze([
  { ...CRANE_LINES[0], kind: 'crane', hold: 1, label: 'Take the west winch line' },
  { ...CRANE_LINES[1], kind: 'crane', hold: 1, label: 'Take the east winch line' },
])

// D3: East quay moored ship & gangplank. The ship lies along the up-left diagonal with its lit
// side to a stone jetty that runs out from the west bank; the plank is hinged on the rail.
export const SHIP_BERTH = Object.freeze({ x0: 1550, y0: 232, x1: 1995, y1: 576 })
export const SHIP_ART = Object.freeze({ x: 1917, y: 406 }) // near stern corner of the hull, ironhold_moored (290, 254)
const shipAt = isoAt(SHIP_ART)
export const SHIP_HULL = Object.freeze(quad(shipAt, 0, 250, 0, 56))
// The berth: a channel of water along the hull, cut on the 64x32 lattice so its shores are clean 2:1 diagonals
const berthOrigin = (() => {
  const o = shipAt(-24, -16)
  let i = Math.round(o.x / 32)
  const j = Math.round(o.y / 16)
  if ((i + j) % 2 === 0) i += o.x / 32 >= i ? 1 : -1
  return { x: 32 * i, y: 16 * j }
})()
const berthAt = (m, n) => ({ x: berthOrigin.x - 32 * m + 32 * n, y: berthOrigin.y - 16 * m - 16 * n })
export const SHIP_BERTH_WATER = Object.freeze([berthAt(0, 0), berthAt(10, 0), berthAt(10, 3), berthAt(0, 3)])
export const GANGPLANK_POLY = Object.freeze(quad(shipAt, 104, 138, -34, 9))
export const GANGPLANK_RECT = Object.freeze({ x0: 1700, y0: 330, x1: 1830, y1: 380 }) // bounds of GANGPLANK_POLY, for the old rect checks
export const GANGPLANK_WINCH = Object.freeze({
  id: 'gangplank',
  kind: 'gangplank',
  ...shipAt(129, -44),
  hold: 1,
  label: 'Fit the crank and release the gangplank',
})
export const SHIP_FOOT = quad(shipAt, 50, 238, 4, 54)
export const SHIP_DECK = createPerch({
  id: 'east-ship',
  points: SHIP_FOOT,
  elevation: 26,
  stairs: [{ id: 'ship-gangplank', ...shipAt(121, -14), radius: 52, to: shipAt(121, 26) }],
})
export const SHIP_SPOTS = Object.freeze({ chain: shipAt(150, 28), bow: shipAt(172, 28), stern: shipAt(78, 28), mid: shipAt(118, 30) })

export const ALL_WINCHES = Object.freeze([...TOLL_WINCHES, ...CRANE_WINCHES, GANGPLANK_WINCH])

// Sea-lock basin (shifted +512 east)
export const LOCK_DOOR = Object.freeze({ x: 2154, y: -65 })
export const LOCK_CENTER = { x: 2472, y: 0 }
export const LOCK_TOWER = { x: 2896, y: -52 }
export const LOCK_WINCH = { x: 2852, y: 0 }
export const LOCK_GATE_X = 2037

// Lower harbour yard polygon on the 2:1 isometric diagonal lattice (dy/dx = ±0.5 on every
// exterior diagonal shore edge; interior straight edges join the ferry terrace at x = 520
// and the yard behind the sea-lock basin at x = 2024).
export const HARBOUR_YARD_POLY = Object.freeze([
  { x: 520, y: -220 },  // joins ferry terrace NE corner
  { x: 304, y: -328 },  // NW diagonal (slope +0.5)
  { x: 800, y: -576 },  // NW-north diagonal (slope -0.5)
  { x: 2024, y: -576 }, // north rim (steps diagonally on iso lattice)
  { x: 2024, y: 0 },    // joins yard behind lock basin (interior seam)
  { x: 2472, y: 224 },  // SW face of lock basin (slope +0.5)
  { x: 1768, y: 576 },  // SE quay wrapping moored ship berth (slope -0.5)
  { x: 768, y: 576 },   // south rim (steps diagonally on iso lattice)
  { x: 384, y: 384 },   // SW diagonal (slope +0.5)
  { x: 702, y: 225 },   // boat slip south rim (slope -0.5)
  { x: 520, y: 225 },   // joins ferry terrace SE corner
])

export const BASIN = Object.freeze({ x: 2472, y: -224, size: 448, wall: 44 })
export function basinUV(x, y) {
  const X = x - BASIN.x
  const Y2 = 2 * (y - BASIN.y)
  return [(X + Y2) / 2, (Y2 - X) / 2]
}
export function inBasin(x, y, margin = 14) {
  const [u, v] = basinUV(x, y)
  const hi = BASIN.size - margin
  return u >= margin && u <= hi && v >= margin && v <= hi
}
export const BASIN_DOOR = Object.freeze({ v0: BASIN.size - 130 - 40, v1: BASIN.size - 130 + 40 })
export function inBasinApproach(x, y, open = false) {
  const [u, v] = basinUV(x, y)
  return u >= -270 && u <= (open ? 24 : -14) && v >= BASIN_DOOR.v0 + 14 && v <= BASIN_DOOR.v1 - 14
}
export const basinPoint = (u, v) => ({ x: BASIN.x + u - v, y: BASIN.y + (u + v) / 2 })

export const BASIN_RIM_PERCH = createPerch({
  id: 'basin-rim',
  points: [
    basinPoint(14, 14),
    basinPoint(220, 14),
    basinPoint(220, 56),
    basinPoint(56, 56),
    basinPoint(56, 220),
    basinPoint(14, 220),
  ],
  elevation: 32,
  stairs: [
    { id: 'rim-stair-nw', x: basinPoint(28, 196).x, y: basinPoint(28, 196).y, radius: 34 },
    { id: 'rim-stair-ne', x: basinPoint(196, 28).x, y: basinPoint(196, 28).y, radius: 34 },
  ],
})

export const IRONHOLD_PERCHES = Object.freeze([TOLL_PERCH, WAREHOUSE_LOFT, CRANE_PERCH, SHIP_DECK, BASIN_RIM_PERCH])

// Houses and sheds.
export const BUILDINGS = Object.freeze([
  { id: 'chalked', cell: 3, x: -300, y: -150, a: 66, b: 58 },
  { id: 'office', cell: 0, x: 120, y: 212, a: 104, b: 76 },
  { id: 'ferry', cell: 2, x: 352, y: -134, a: 80, b: 66 },
  { id: 'warehouse', cell: 1, x: 1120, y: -475, a: 124, b: 62 },
  { id: 'harbourhouse', cell: 3, x: 1620, y: -410, a: 66, b: 58 },
])
const footprint = (b) => ({
  name: 'building',
  x: b.x + (b.b - b.a) / 2,
  y: b.y - (b.a + b.b) / 4,
  rx: (b.a + b.b) * 0.3,
  ry: (b.a + b.b) * 0.15,
})

export const CHAIN_SITES = Object.freeze([
  { id: 'warehouse', label: 'Warehouse', x: 1060, y: -310 },
  { id: 'crane', label: 'Crane yard', x: 1295, y: 365 },
  { id: 'east', label: 'East quay', ...SHIP_SPOTS.chain },
])

export const CRANE_METAL = Object.freeze({
  id: 'crane-chain',
  x: 1120,
  y: 385,
  radius: 340,
  damage: 2,
  singleUse: true,
})

// ---------------------------------------------------------------------------
// 2:1 Iso Lattice Water Helpers
// ---------------------------------------------------------------------------

const chamfer = (x0, y0, x1, y1, cy) => [
  { x: x0 + 2 * cy, y: y0 },
  { x: x1 - 2 * cy, y: y0 },
  { x: x1, y: y0 + cy },
  { x: x1, y: y1 - cy },
  { x: x1 - 2 * cy, y: y1 },
  { x: x0 + 2 * cy, y: y1 },
  { x: x0, y: y1 - cy },
  { x: x0, y: y0 + cy },
]

const cellHash = (a, b, seed) => {
  let h = 2166136261
  for (const v of [a, b, seed]) {
    h ^= v | 0
    h = Math.imul(h, 16777619)
    h ^= h >>> 15
  }
  return (h >>> 0) / 4294967296
}
export function isoCells(x0, y0, x1, y1, keep = () => true) {
  const cells = []
  for (let b = Math.ceil((y0 - 16) / 16); b <= Math.floor((y1 - 16) / 16); b++) {
    for (let a = Math.ceil((x0 - 32) / 32); a <= Math.floor((x1 - 32) / 32); a++) {
      if ((a + b) & 1) continue
      if (keep(32 * a + 32, 16 * b + 16, a, b)) cells.push([a, b])
    }
  }
  return cells
}
export function isoCellsInside(poly) {
  const xs = poly.map((q) => q.x)
  const ys = poly.map((q) => q.y)
  return isoCells(Math.min(...xs), Math.min(...ys), Math.max(...xs), Math.max(...ys), (cx, cy) =>
    [
      [cx, cy],
      [cx - 31, cy],
      [cx + 31, cy],
      [cx, cy - 15],
      [cx, cy + 15],
    ].every(([x, y]) => pointInPolygon(x, y, poly)),
  )
}
export function isoBlobCells(cx, cy, rx, ry, seed) {
  return isoCells(cx - rx - 32, cy - ry - 16, cx + rx + 32, cy + ry + 16, (x, y, a, b) => {
    const k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
    return k < 1 + (cellHash(a, b, seed) - 0.5) * 0.7
  })
}
export function isoOutline(cells) {
  const has = new Set(cells.map(([a, b]) => a * 8192 + b))
  const edges = new Map()
  const vk = (x, y) => x * 65536 + y
  const add = (x0, y0, x1, y1) => {
    const k = vk(x0, y0)
    if (!edges.has(k)) edges.set(k, [])
    edges.get(k).push({ x0, y0, x1, y1, used: false })
  }
  for (const [a, b] of cells) {
    const x = 32 * a
    const y = 16 * b
    if (!has.has((a + 1) * 8192 + b - 1)) add(x + 32, y, x + 64, y + 16)
    if (!has.has((a + 1) * 8192 + b + 1)) add(x + 64, y + 16, x + 32, y + 32)
    if (!has.has((a - 1) * 8192 + b + 1)) add(x + 32, y + 32, x, y + 16)
    if (!has.has((a - 1) * 8192 + b - 1)) add(x, y + 16, x + 32, y)
  }
  let best = []
  for (const list of edges.values()) {
    for (const first of list) {
      if (first.used) continue
      const loop = []
      let e = first
      while (e && !e.used) {
        e.used = true
        loop.push({ x: e.x0, y: e.y0 })
        const next = edges.get(vk(e.x1, e.y1)) || []
        e = next.find((n) => !n.used)
      }
      if (loop.length > best.length) best = loop
    }
  }
  return best.filter((q, i) => {
    const p0 = best[(i + best.length - 1) % best.length]
    const p1 = best[(i + 1) % best.length]
    return (q.x - p0.x) * (p1.y - q.y) !== (q.y - p0.y) * (p1.x - q.x)
  })
}
const snap = (poly) => isoOutline(isoCellsInside(poly))
const snapInYard = (poly) =>
  isoOutline(
    isoCellsInside(poly).filter(([a, b]) => {
      const cx = 32 * a + 32
      const cy = 16 * b + 16
      return [
        [cx, cy],
        [cx - 32, cy],
        [cx + 32, cy],
        [cx, cy - 16],
        [cx, cy + 16],
      ].every(([x, y]) => pointInPolygon(x, y, HARBOUR_YARD_POLY))
    }),
  )
const puddle = (cx, cy, rx, ry, seed) => isoOutline(isoBlobCells(cx, cy, rx, ry, seed))

// Tide polygons snapped to whole 64x32 lattice cells at every level.
export const WAREHOUSE_YARD_WATER = {
  id: 'warehouse-yard',
  level: 0,
  points: puddle(940, -310, 175, 92, 11),
}

export const TIDE_LEVELS = Object.freeze({
  // Level 0: separate puddles on the doubled causeway so conduction never crosses between them.
  0: [
    { id: 'causeway-west', level: 0, points: puddle(-1730, 0, 118, 56, 3) },
    { id: 'causeway-mid', level: 0, points: puddle(-1390, 0, 92, 46, 5) },
    { id: 'causeway-east', level: 0, points: puddle(-760, 0, 118, 56, 7) },
  ],
  // Level 1 (1st chain cut): low channel running across the enlarged lower harbour.
  1: [{ id: 'harbor-low', level: 1, points: snapInYard(chamfer(555, -108, 2005, 108, 54)) }],
  // Level 2 (2nd chain cut): spreads across most of the lower harbour floor.
  2: [{ id: 'harbor-mid', level: 2, points: snapInYard(chamfer(530, -455, 2025, 455, 110)) }],
  // Level 3 (3rd chain cut): floods virtually the entire lower harbour basin.
  3: [{ id: 'harbor-high', level: 3, points: snapInYard(chamfer(515, -576, 2037, 576, 140)) }],
})

export const LOCK_CHAMBER_WATER = {
  id: 'lock-chamber',
  level: 0,
  points: [basinPoint(8, 8), basinPoint(440, 8), basinPoint(440, 440), basinPoint(8, 440)],
}

const wallBlocks = []
for (let d = 0; d <= MEMORIAL_WALL.length + 12; d += 12) {
  wallBlocks.push({
    name: 'wall',
    x: MEMORIAL_WALL.x - d + 4,
    y: MEMORIAL_WALL.y - d / 2 - 3,
    rx: 8,
    ry: 8,
  })
}

export const IRONHOLD_OBSTACLES = [
  ...BUILDINGS.map(footprint),
  ...wallBlocks,
  {name:'crate',x:-1167,y:-239,rx:22,ry:18},
  {name:'barrel',x:-846,y:-300,rx:16,ry:12},
  {name:'crate',x:-825,y:315,rx:20,ry:16},
  {name:'barrel',x:-454,y:300,rx:17,ry:12},
  // Warehouse yard crate corridors (south of loft west-stair corridor)
  { name: 'crate', x: 660, y: -355, rx: 32, ry: 22 },
  { name: 'crate', x: 660, y: -225, rx: 32, ry: 22 },
  { name: 'crate', x: 1170, y: -355, rx: 34, ry: 24 },
  { name: 'crate', x: 1170, y: -225, rx: 32, ry: 22 },
  // Gatehouse, loft and ship deck: walkers stay on them or off them, the only ways up are the stairs
  ...fenceAlong('toll_rail', TOLL_FOOT, [{ edge: 1, t0: 0, t1: 0.8 }]),
  ...fenceAlong('loft_rail', LOFT_FOOT, [{ edge: 0, t0: 0.92, t1: 1 }, { edge: 1, t0: 0, t1: 0.8 }]),
  ...fenceAlong('sluice_wall', SLUICE_FOOT),
  ...fenceAlong('ship_rail', SHIP_FOOT, [{ edge: 0, t0: 0.2, t1: 0.6 }]),
  // Crane yard props
  { name: 'crate', x: 700, y: 495, rx: 32, ry: 22 },
  { name: 'barrel', x: 760, y: 510, rx: 18, ry: 14 },
  // The two trestles of the crane gantry (the deck is high enough to walk under; someone up on the
  // deck is not stopped by a trestle below them, see `ground`)
  { name: 'crane_post', x: 1044, y: 382, rx: 22, ry: 14, ground: true },
  { name: 'crane_post', x: 900, y: 316, rx: 22, ry: 14, ground: true },
  // East quay crates and the walkable loading court.
  ...QUAY_STORE_STACKS,
  { name: 'crate', x: 1560, y: -150, rx: 30, ry: 20 },
  { name: 'crate', x: 1470, y: 130, rx: 30, ry: 20 },
]

// 13 memorial plaques.
export const WALL_NAMES = Object.freeze([
  {
    id: 'odile',
    name: 'Odile Brannoc',
    x: -192,
    y: -197,
    line: 'Odile. "Bread first," she\'d say, even with arrows in the wall.',
  },
  {
    id: 'varric',
    name: 'Lord Varric',
    x: -164,
    y: -183,
    line: 'Varric. The stone is wrong about him.',
  },
  {
    id: 'ilse',
    name: 'Ilse Kordo',
    x: -136,
    y: -169,
    line: 'Ilse. Could row a barge through a keyhole.',
  },
  {
    id: 'danek',
    name: 'Danek Osk',
    x: -108,
    y: -155,
    line: 'Danek. Never once lost. Never once on time.',
  },
  {
    id: 'sabin',
    name: 'Sabin Ruel',
    x: -80,
    y: -141,
    line: "Sabin. He'd light a beacon in a flood if I asked.",
  },
  {
    id: 'isidor',
    name: 'Brother Isidor',
    x: -52,
    y: -127,
    line: 'Isidor sang us through two winters on half rations.',
  },
  {
    id: 'corvin',
    name: 'Corvin Daal',
    x: -24,
    y: -113,
    line: 'Corvin counted the coin twice and the men three times.',
  },
  {
    id: 'hadda',
    name: 'Hadda Lusk',
    x: 4,
    y: -99,
    line: 'My banner never touched the ground while Hadda held it.',
  },
  {
    id: 'mathis',
    name: 'Mathis Orrin',
    x: 32,
    y: -85,
    line: 'Mathis once talked a duke out of a war. Bored him out of it, mostly.',
  },
  {
    id: 'brask',
    name: 'Old Brask',
    x: 60,
    y: -71,
    line: 'Brask kept the west gate thirty years. Oiled the winch every Sunday.',
  },
  {
    id: 'lucan',
    name: 'Lucan Thel',
    x: 88,
    y: -57,
    line: 'Lucan read our names at every muster. Someone else read his.',
  },
  {
    id: 'aled',
    name: 'Aled Fenn',
    x: 116,
    y: -43,
    line: "The boy's sword is still on my back.",
  },
  {
    id: 'kael',
    name: 'Kael Veyr · fell in the south',
    x: 144,
    y: -29,
    line: "Fresh paint. That's twice they've buried me.",
  },
])

// ---------------------------------------------------------------------------
// Verbatim dialogue scripts (docs/CHAPTER_3.md "Naskah dialog", A to G)
// ---------------------------------------------------------------------------

export const DIALOGUE = Object.freeze({
  causewayHalt: [
    ['Loyalist', "Halt! Causeway's closed by order of the Crown."],
    ['Kael', 'Whose crown?'],
  ],
  varricFollowup: [
    ['Kael', 'If the stone is wrong about Varric, what else did they carve?'],
  ],
  candles: [
    [
      'Candle seller',
      "For the martyrs, sir? A copper a candle. The king's paying for the wall, not the wax.",
    ],
  ],
  notice: [
    [
      'Notice',
      "MEN WANTED for the Crown's return. Paid in gold from the Paymaster's own chest. Ask at the harbour office.",
    ],
    ['Kael', 'Royal gold, hiring swords against a royal city.'],
  ],
  ferryPart1: [
    ['Ferrywoman', "Causeway's open till the tide turns. After that it's my boat or you swim."],
    ['Kael', "A friend said you'd know this ring."],
    ['Ferrywoman', 'I know a lot of rings. Most of them are pawned by Thursday.'],
  ],
  ferryPart2: [
    [
      'Kael',
      'Left hand, the last finger, short at the joint. A barge chain took it the spring we moved the grain.',
    ],
    ['Ferrywoman', 'You held the lantern while the surgeon cut. Then you were sick in the river.'],
    ['Ilse', 'Hello, Commander.'],
    ['Kael', 'I buried you. Under the north wall, with your sword across your chest.'],
    [
      'Ilse',
      "You buried a gate guard named Perrin with my sword. He'd have liked that. He never got much else.",
    ],
    ['Kael', 'And the others?'],
    ['Ilse', "Ask me in the boat. The king's ship sails on the high tide, and the sea-lock is shut."],
    [
      'Ilse',
      'Three chains hold the outer gate shut. Warehouse, crane yard, east quay. Cut them and the lock tower can wind it open.',
    ],
    [
      'Ilse',
      "Open that gate and I'll bring the boat round to the ferry steps. You'll be alongside before they lift anchor.",
    ],
    ['Kael', 'The lower harbour is full of men in my colours.'],
    ['Ilse', 'Your colours. Not your men.'],
  ],
  harbourBarks: [
    'For the martyr king!',
    'Keep him out of the water!',
    'Net him! Nets!',
    "That's the Commander's blade, that light—",
  ],
  tide2Bark: 'Get to the crates! Off the stones!',
  tide3Line: [['Kael', "They're running out of dry ground."]],
  sergeantIntro: [
    [
      'Guard Sergeant',
      "You taught the whole company that high guard, Commander. Let's see if you still remember it.",
    ],
  ],
  sergeantParry: [
    ['Guard Sergeant', 'Third cut, always the third. You taught us that too.'],
  ],
  sergeantDefeat: [
    ['Guard Sergeant', 'Should have known. You never taught us the counter.'],
    ['Kael', 'I taught it to one man.'],
  ],
  lastChain: [['Kael', "That's the last of them. Now the tower."]],
  lockkeeperIntro: [
    [
      'The Lockkeeper',
      "Commander Veyr. The Crown posted that you died in the south. I'd hate to make a liar of the Crown.",
    ],
    ['Kael', "The Crown's had practice."],
  ],
  lockkeeperPhase2: [['The Lockkeeper', 'Open the sluice! Let him drown in that armour!']],
  lockkeeperDrop: [['Kael', 'You should have kept it dry.']],
  lockkeeperDefeat: [
    ['The Lockkeeper', "You won't reach him. He doesn't come ashore. Not for anyone."],
    ['Kael', "Then I'll go to him."],
  ],
  runLoyalist: [['Loyalist', "He's coming back through the flood!"]],
  runKael: [['Kael', 'Stay in the water. Please.']],
  boat: [
    ['Ilse', "Pull your cloak tight. That isn't rain coming. That's weather."],
    ['Kael', 'Twelve graves, Ilse. Who did I bury?'],
    [
      'Ilse',
      'The men who held the gate beside you. Isidor dressed them in our steel before the sun was up.',
    ],
    ['Kael', "So they'd have names."],
    ['Ilse', "So we wouldn't."],
    ['Kael', 'All of you?'],
    ['Ilse', 'All twelve. Even the boy, though he hated us for it.'],
    ['Kael', 'Bread first.'],
    ['Ilse', 'What?'],
    ['Kael', "A bakehouse in Emberfall. Someone wouldn't open the door."],
    ['Ilse', "Odile never could look at you after she'd done something right."],
    ['Ilse', "There. Three lanterns on the stern. That's him."],
  ],
})

export const TITLE_CARD = 'Chapter IV · The One Ship'

// ---------------------------------------------------------------------------
// Walkability & Bounds
// ---------------------------------------------------------------------------

function inRect(x, y, r) {
  return x >= r.x0 && x <= r.x1 && y >= r.y0 && y <= r.y1
}

export function inIronholdWalkable(x, y, gateOpen = false, tasks = {}) {
  const tollOpen = !!tasks.tollBarrierOpen
  const gangplankDown = !!tasks.gangplankDown

  // Toll gatehouse: the landing at the foot of its west stair, and the roof itself (reachable even
  // when the barrier is down, but it can only be left by the stair, so it is no way round)
  if (x >= -1312 && x <= -1262 && y >= -176 && y <= -110) return true
  if (pointInPolygon(x, y, TOLL_LANDING) || pointInPolygon(x, y, TOLL_FOOT)) return true

  // The eastern half is a broken causeway with two actual tidal crossings.
  if(x>=-1205 && x<=-360) return customsLand(x,y,!!tasks.customsBridge)

  // Doubled causeway
  if (x >= -2098 && x <= -360 && y >= -112 && y <= 112) {
    if (!tollOpen && x > TOLL_POST.barrierX - 10 && x < TOLL_POST.barrierX + 12) return false
    return true
  }

  // Harbour square
  if (x >= -360 && x <= 220 && y >= -235 && y <= 235) return true
  // Ferry terrace + steps
  if (x >= 220 && x <= 520 && y >= -220 && y <= 225) return true

  // Enlarged lower harbour (warehouse, crane yard, east quay) matching the drawn diagonal polygon
  if (pointInPolygon(x, y, HARBOUR_YARD_POLY)) {
    if (!gateOpen && inBasin(x, y)) return false
    // East quay water berth holding the moored ship
    if (pointInPolygon(x, y, SHIP_BERTH_WATER)) {
      if (pointInPolygon(x, y, SHIP_FOOT)) return true
      if (gangplankDown && pointInPolygon(x, y, GANGPLANK_POLY)) return true
      return false
    }
    return true
  }

  // Ramp to sea-lock basin entrance
  if (inBasinApproach(x, y, gateOpen)) return true
  // Sea-lock basin itself
  if (gateOpen && inBasin(x, y)) return true
  return false
}

export function ironholdBlocked(x, y, gateOpen = false, tasks = {}, onPerch = null) {
  if (!inIronholdWalkable(x, y, gateOpen, tasks)) return true
  if(customsBlocks(x,y,tasks)) return true
  for (const o of IRONHOLD_OBSTACLES) {
    if (onPerch && o.ground) continue // things that only stand on the ground do not stop someone on a deck
    if (Math.abs(x - o.x) < o.rx + 4 && Math.abs(y - o.y) < o.ry + 4) return true
  }
  return false
}

export const CHECKPOINTS = Object.freeze({
  causeway: [-1988, 0],
  wall: [-160, -70],
  ferry: [280, -30],
  chains: [540, 0],
  lock: [2097, 0],
  run: [2842, 0],
  boat: [360, 175],
  complete: [360, 175],
})

// ---------------------------------------------------------------------------
// IronholdGame
// ---------------------------------------------------------------------------

function makeInitialLevels() {
  return {
    0: TIDE_LEVELS[0].map((b) => ({ ...b })),
    1: TIDE_LEVELS[1].map((b) => ({ ...b })),
    2: TIDE_LEVELS[2].map((b) => ({ ...b })),
    3: TIDE_LEVELS[3].map((b) => ({ ...b })),
  }
}

export class IronholdGame extends Game {
  constructor(stage = 'causeway', chainsCut = [], opts = {}) {
    const validStage = IRONHOLD_STAGES.includes(stage) ? stage : 'causeway'
    const validIds = new Set(CHAIN_SITES.map((c) => c.id))
    const initialChains = [
      ...new Set((Array.isArray(chainsCut) ? chainsCut : []).filter((id) => validIds.has(id))),
    ]

    const tide = new Tide({
      levels: makeInitialLevels(),
      metals: [CRANE_METAL],
      chainsCut: initialChains.length,
    })

    super(
      (x, y) => ironholdBlocked(x, y, this.gateOpen, this.taskState, this.player?.perch),
      () => true,
      {
        sky: 'baseline',
        tide,
      },
    )

    this.ironhold = true
    this.finished = true
    this.wave = 3
    this.woodsStage = opts.woodsStage ?? 'complete'
    this.stage = validStage
    this.chainsCut = initialChains
    this.chainHp = Object.fromEntries(
      CHAIN_SITES.map((c) => [c.id, initialChains.includes(c.id) ? 0 : 3]),
    )

    // Backward-compatible optional task progress (never resets on death/reload)
    const rawTasks = opts.tasks ?? opts
    const validToll = new Set(TOLL_WINCHES.map((w) => w.id))
    const validCrane = new Set(CRANE_WINCHES.map((w) => w.id))
    const savedToll = Array.isArray(rawTasks?.tollWinches) ? rawTasks.tollWinches : []
    const savedCrane = Array.isArray(rawTasks?.craneWinches) ? rawTasks.craneWinches : []

    this.tollWinchesDone =
      validStage !== 'causeway'
        ? TOLL_WINCHES.map((w) => w.id)
        : [...new Set(savedToll.filter((id) => validToll.has(id)))]
    const customs=readCustomsTasks(rawTasks,validStage!=='causeway')
    this.customsPhase=customs.phase
    this.customsCartX=customs.cartX
    this.customsBridge=customs.bridge
    this.customsSpawned=false
    const warehouse=readWarehouseTasks(rawTasks,initialChains.includes('warehouse') || ['lock','run','boat','complete'].includes(validStage))
    this.warehouseLatches=warehouse.latches
    this.warehousePhase=warehouse.phase
    this.warehouseSluiceDone=this.warehouseLatches.length===WAREHOUSE_LATCHES.length
    this.warehouseSluiceCharge=WAREHOUSE_SLUICE.chargeTime*this.warehouseLatches.length/WAREHOUSE_LATCHES.length
    this.craneWinchesDone =
      initialChains.includes('crane') || ['lock', 'run', 'boat', 'complete'].includes(validStage)
        ? CRANE_WINCHES.map((w) => w.id)
        : [...new Set(savedCrane.filter((id) => validCrane.has(id)))]
    this.gangplankDown =
      initialChains.includes('east') ||
      rawTasks?.gangplankDown === true ||
      ['lock', 'run', 'boat', 'complete'].includes(validStage)

    this.winchProgress = Object.fromEntries(ALL_WINCHES.map((w) => [w.id, 0]))
    for (const id of [...this.tollWinchesDone, ...this.craneWinchesDone]) {
      const w = ALL_WINCHES.find((item) => item.id === id)
      if (w) this.winchProgress[id] = w.hold
    }
    if (this.gangplankDown) this.winchProgress[GANGPLANK_WINCH.id] = GANGPLANK_WINCH.hold

    if (this.warehouseSluiceDone) this._addWarehouseWater()

    // Progression & one-shot story flags
    this.causewayPatrol1 = false
    this.causewayPatrol2 = false
    this.tollSpawned = false
    this.causewayHaltDone = validStage !== 'causeway'
    this.conductNoticed = false
    this.wallRead = new Set()
    this.varricFollowupDone = false
    this.candlesDone = false
    this.ferryHandsReady = false
    this.ferryDone = ['chains', 'lock', 'run', 'boat', 'complete'].includes(validStage)

    // Lower harbour encounters
    this.warehouseWave = this.warehousePhase
    this.warehouseSpawned = false
    this.craneSpawned = false
    this.cranePhase=readCranePhase(rawTasks?.cranePhase,this.craneWinchesDone,initialChains.includes('crane')||['lock','run','boat','complete'].includes(validStage))
    this.cranePull=null
    this.eastSpawned=false
    this.eastPhase=initialChains.includes('east')||['lock','run','boat','complete'].includes(validStage)?3:
      Number.isInteger(rawTasks?.eastPhase)?Math.max(0,Math.min(this.gangplankDown?3:1,rawTasks.eastPhase)):0
    const store=quayCrankState(rawTasks,this.gangplankDown,this.eastPhase)
    this.eastStoreCleared=store.cleared
    this.eastCrankTaken=store.taken
    this.eastStoreSpawned=false
    this.sergeantIntroDone=this.eastPhase>=1
    this.sergeantDefeatDone=this.eastPhase>=1
    this.barkCooldown = 0
    this.barkIndex = 0

    // Sea-lock boss & chamber state
    this.chamberFlooded = false
    this.lockPlatforms = this._makePlatforms()
    this.lockkeeperSpawned = false
    this.lockkeeperPhase2Added = false
    this.lockkeeperDefeated = ['run', 'boat', 'complete'].includes(validStage)
    this.lockkeeperBody = null
    this.lockkeeperIntroDone = false
    this.lockkeeperPhase2Done = false
    this.lockkeeperDropDone = false
    this.lockOpen = ['run', 'boat', 'complete'].includes(validStage)

    // Run back through flooded warehouse
    this.backwash = null
    this.runSpawned = false
    this.runVisitedWarehouse = false
    this.runShoutDone = false
    this.runKaelDone = false
    this.boatReady = validStage === 'boat'

    this.craneMetal = this.tide.metals.find((m) => m.id === CRANE_METAL.id) || null
    this.craneMetal.used=initialChains.includes('crane')||rawTasks?.craneMetalUsed===true&&this.craneHookReady
    this._syncCraneMetal()
    this.perches = IRONHOLD_PERCHES

    this.checkpoint()
  }

  get tollBarrierOpen() {
    return this.tollWinchesDone.length >= TOLL_WINCHES.length
  }

  get craneHookReady() {
    return this.craneWinchesDone.length >= CRANE_WINCHES.length
  }

  get taskState() {
    return {
      tollBarrierOpen: this.tollBarrierOpen,
      customsPhase:this.customsPhase,customsCartX:this.customsCartX,customsBridge:this.customsBridge,
      gangplankDown: this.gangplankDown,
    }
  }

  get savedTasks() {
    return {
      tollWinches: [...this.tollWinchesDone],
      customsPhase:this.customsPhase,customsCartX:this.customsCartX,customsBridge:this.customsBridge,
      warehouseSluice: this.warehouseSluiceDone,
      warehouseLatches: [...this.warehouseLatches],
      warehousePhase: this.warehousePhase,
      craneWinches: [...this.craneWinchesDone],
      cranePhase:this.cranePhase,
      craneMetalUsed:!!this.craneMetal?.used,
      gangplankDown: this.gangplankDown,
      eastPhase:this.eastPhase,
      eastStoreCleared:this.eastStoreCleared,
      eastCrankTaken:this.eastCrankTaken,
    }
  }

  _makePlatforms() {
    return [
      { id: 'platform-north', x: 2472, y: -115, chainX: 2472, chainY: -158, dropped: false },
      { id: 'platform-south', x: 2472, y: 115, chainX: 2472, chainY: 158, dropped: false },
    ]
  }

  get gateOpen() {
    return this.chainsCut.length >= 3 || ['lock', 'run', 'boat', 'complete'].includes(this.stage)
  }

  get savedStage() {
    return this.stage
  }

  get tideLevel() {
    return this.tide.level
  }

  _addWarehouseWater() {
    if (!this.tide.levels[0].some((b) => b.id === WAREHOUSE_YARD_WATER.id)) {
      this.tide.levels[0].push({ ...WAREHOUSE_YARD_WATER })
    }
  }

  checkpoint() {
    const [x, y] = CHECKPOINTS[this.stage] ?? CHECKPOINTS.causeway
    this.player.x = x
    this.player.y = y
    this.player.hp = 100
    this.player.mana = 100
    this.player.netted = 0
    this.player.perch = null
    this.rods.length = 0
    this.tide.setChainsCut(this.chainsCut.length)

    if (this.warehouseSluiceDone) this._addWarehouseWater()

    if (this.stage === 'causeway') {
      this.causewayPatrol1 = this.tollBarrierOpen
      this.causewayPatrol2 = this.tollBarrierOpen
      this.tollSpawned = this.tollBarrierOpen
      this.customsSpawned=false
      if(this.tollBarrierOpen) Object.assign(this.player,CUSTOMS_CHECKPOINTS[this.customsPhase])
    }
    if (this.stage === 'chains') {
      this.warehouseWave = this.warehousePhase
      this.warehouseSpawned = false
      this.craneSpawned = false
      if(this.cranePull)this.winchProgress[this.cranePull.id]=0
      this.cranePull=null
      this.eastSpawned=false
      this.eastStoreSpawned=false
      this.sergeantIntroDone=this.eastPhase>=1
      this.sergeantDefeatDone=this.eastPhase>=1
    }
    if (this.stage === 'lock') {
      this.chamberFlooded = false
      this.lockPlatforms = this._makePlatforms()
      this.lockkeeperSpawned = false
      this.lockkeeperPhase2Added = false
      this.lockkeeperDefeated = false
      this.lockkeeperBody = null
      this.lockkeeperIntroDone = false
      this.lockkeeperPhase2Done = false
      this.lockkeeperDropDone = false
      this._removeChamberWater()
    }
    if (this.stage === 'run') {
      this.backwash = null
      this.tide.setChainsCut(3)
      this.lockOpen = true
      this.runSpawned = false
      this.runVisitedWarehouse = false
      this.runShoutDone = false
      this.runKaelDone = false
      this._spawnRunGroups()
    }
  }

  restoreWarehouseCheckpoint(pos) {
    if(this.stage==='causeway' && this.tollBarrierOpen) {
      Object.assign(this.player,CUSTOMS_CHECKPOINTS[this.customsPhase],{perch:null})
      return true
    }
    if(this.stage==='chains'&&!this.chainsCut.includes('east')&&inQuayStore(pos)){
      Object.assign(this.player,QUAY_APPROACH,{perch:null})
      return true
    }
    if(this.stage==='chains'&&!this.chainsCut.includes('crane')&&isCraneYard(pos)){
      const point=this.craneWinchesDone.length===1?
        craneCleat(CRANE_WINCHES.find(w=>this.craneWinchesDone.includes(w.id))):{x:820,y:360}
      Object.assign(this.player,point,{perch:null})
      return true
    }
    if(this.stage==='chains' && !this.chainsCut.includes('warehouse') && isWarehouseZone(pos)) {
      const point=this.warehouseLatches.includes('inlet') && !this.warehouseSluiceDone ? WAREHOUSE_STAIR_EXIT : WAREHOUSE_APPROACH
      Object.assign(this.player,point,{perch:null})
      return true
    }
    return false
  }

  _respawn(events) {
    const pos={x:this.player.x,y:this.player.y}
    super._respawn(events)
    this.checkpoint()
    this.restoreWarehouseCheckpoint(pos)
    Object.assign(events.at(-1), { x: this.player.x, y: this.player.y })
  }

  _addChamberWater() {
    if (this.chamberFlooded) return
    this.chamberFlooded = true
    if (!this.tide.levels[0].some((b) => b.id === LOCK_CHAMBER_WATER.id)) {
      this.tide.levels[0].push(LOCK_CHAMBER_WATER)
    }
  }

  _removeChamberWater() {
    this.chamberFlooded = false
    this.tide.levels[0] = this.tide.levels[0].filter((b) => b.id !== LOCK_CHAMBER_WATER.id)
  }

  _syncCraneMetal() {
    if(!this.craneMetal)return
    this.tide.metals=this.tide.metals.filter(m=>m.id!==CRANE_METAL.id)
    if(this.craneHookReady)this.tide.metals.push(this.craneMetal)
  }

  _canGripCrane(w){
    const expected=this.craneWinchesDone.length===0?1:2
    return this.stage==='chains'&&!this.chainsCut.includes('crane')&&
      !this._isWinchDone(w.id)&&!this.cranePull&&this.cranePhase>=expected&&
      !this.enemies.some(e=>e.craneWave&&!this._meta(e).dead)&&craneGrip(w,this.player)
  }

  _updateCranePull(input,before,events){
    const w=this.cranePull
    if(!w)return
    const step=haulFrame(w,this.player,before,!!input?.guard)
    this.winchProgress[w.id]=step.progress
    if(step.released){
      this.cranePull=null
      events.push({type:'notice',text:'Line slipped. Retake it and walk with Guard.'})
    }else if(step.complete){
      this.cranePull=null
      this._completeWinch(w,events)
    }
  }

  _isWinchDone(id) {
    return (
      this.tollWinchesDone.includes(id) ||
      this.craneWinchesDone.includes(id) ||
      (id === GANGPLANK_WINCH.id && this.gangplankDown)
    )
  }

  _completeWinch(winch, events = []) {
    if (this._isWinchDone(winch.id)) return false
    this.winchProgress[winch.id] = winch.hold
    events.push({ type: 'winchDone', id: winch.id, kind: winch.kind, x: winch.x, y: winch.y })

    if (winch.kind === 'toll') {
      this.tollWinchesDone.push(winch.id)
      if (this.tollBarrierOpen) {
        events.push({ type: 'notice', text: 'The toll barrier is up.' })
      } else {
        events.push({ type: 'notice', text: 'One winch locked.' })
      }
    } else if (winch.kind === 'crane') {
      this.craneWinchesDone.push(winch.id)
      this._syncCraneMetal()
      if (this.craneHookReady) {
        events.push({ type: 'notice', text: 'The hook is over the chain.' })
      } else {
        events.push({ type: 'notice', text: 'The first line is secured. Clear the gantry.' })
      }
    } else if (winch.kind === 'gangplank') {
      this.gangplankDown = true
      this.eastStoreCleared=true
      this.eastCrankTaken=true
      events.push({ type: 'notice', text: 'The gangplank is down.' })
    }
    return true
  }

  _siteTaskReady(id) {
    if (id === 'warehouse') {
      return this.warehouseSluiceDone && this.warehousePhase >= 3 && !this.enemies.some((e) => e.warehouseWave)
    }
    if (id === 'crane') {
      return this.craneHookReady && this.cranePhase===3 && !this.enemies.some((e) => e.craneWave)
    }
    if (id === 'east') {
      return this.gangplankDown && this.eastPhase===3 && !this.enemies.some((e) => e.eastWave)
    }
    return false
  }

  cutChain(id, events = []) {
    if (!CHAIN_SITES.some((c) => c.id === id)) return false
    if (this.chainsCut.includes(id)) return false
    this.chainsCut.push(id)
    this.chainHp[id] = 0
    if (id === 'warehouse') {
      this.warehouseSluiceDone = true
      this.warehouseLatches = WAREHOUSE_LATCHES.map(l=>l.id)
      this.warehousePhase = 3
      this.warehouseSluiceCharge = WAREHOUSE_SLUICE.chargeTime
      this._addWarehouseWater()
    } else if (id === 'crane') {
      this.craneWinchesDone = CRANE_WINCHES.map((w) => w.id)
      this.cranePhase=3
      this.craneMetal.used=true
      this._syncCraneMetal()
    } else if (id === 'east') {
      this.eastPhase=3
      this.gangplankDown = true
      this.eastStoreCleared=true
      this.eastCrankTaken=true
    }
    const count = this.chainsCut.length
    this.tide.setChainsCut(count)

    events.push({ type: 'chainCut', id, count })
    events.push({ type: 'notice', text: `Chain cut · ${count}/3` })
    if (count === 1) events.push({ type: 'notice', text: 'The tide is rising.' })
    else if (count === 2) events.push({ type: 'bark', text: DIALOGUE.tide2Bark })
    else if (count === 3) {
      events.push({ type: 'dialogue', lines: [...DIALOGUE.tide3Line, ...DIALOGUE.lastChain] })
    }
    return true
  }

  hitChain(id, damage = 1, isLightning = false, events = []) {
    if (this.chainsCut.includes(id)) return false
    if (isLightning) return this.cutChain(id, events)
    this.chainHp[id] = Math.max(0, (this.chainHp[id] ?? 3) - damage)
    if (this.chainHp[id] <= 0) return this.cutChain(id, events)
    return false
  }

  _checkWarehouseLatch(events) {
    if(this.stage!=='chains'||this.warehouseSluiceDone||this.chainsCut.includes('warehouse')) return
    const latch=WAREHOUSE_LATCHES.find(l=>!this.warehouseLatches.includes(l.id))
    if(!latch||(latch.id==='loft' && this.warehouseWave<2)||!events.some(ev=>slashCutsLatch(ev,this.player,latch))) return
    this.warehouseLatches.push(latch.id)
    this.warehouseSluiceCharge=WAREHOUSE_SLUICE.chargeTime*this.warehouseLatches.length/WAREHOUSE_LATCHES.length
    events.push({type:'checkpoint',stage:'chains'},{type:'notice',text:latch.id==='inlet'?'Inlet key cut. Climb to the loft.':'Loft key cut. The sluice is opening.'})
    if(this.warehouseLatches.length===WAREHOUSE_LATCHES.length){
      this.warehouseSluiceDone=true
      this._addWarehouseWater()
      events.push({type:'sluiceOpen',x:WAREHOUSE_SLUICE.x,y:WAREHOUSE_SLUICE.y},{type:'notice',text:'The yard is flooding.'})
    }
  }

  _checkChainTargets(events) {
    const whSite = CHAIN_SITES.find((c) => c.id === 'warehouse')
    for (const ev of [...events]) {
      if (ev.type === 'slash' || ev.type === 'thunder' || ev.type === 'bolt' || ev.type === 'storm') {
        // An iron rod absorbed this strike: nothing reaches the chains or platforms.
        if (ev.rod) continue
        const isLightning = ev.type !== 'slash'
        const tx = ev.tx ?? ev.x
        const ty = ev.ty ?? ev.y
        const reach =
          ev.type === 'storm'
            ? this.weather.stormRadius
            : ev.type === 'thunder'
              ? 175
              : ev.type === 'bolt'
                ? 180
                : 88

        // Lock chains in lower harbour (only after Ilse starts chains stage & site task is complete)
        if (this.stage === 'chains') {
          for (const site of CHAIN_SITES) {
            if (this.chainsCut.includes(site.id)) continue
            if (!this._siteTaskReady(site.id)) continue

            const d = Math.min(
              Math.hypot(site.x - ev.x, (site.y - ev.y) * ISO),
              Math.hypot(site.x - tx, (site.y - ty) * ISO),
            )
            // Warehouse chain: striking anywhere in the flooded yard conducts to the anchor
            if (site.id === 'warehouse' && isLightning) {
              const hitBody = this.tide.bodyAt(tx, ty)
              const playerBody = this.tide.bodyAt(ev.x, ev.y)
              const inYard =
                Math.hypot(tx - whSite.x, (ty - whSite.y) * ISO) <= 260 ||
                Math.hypot(ev.x - whSite.x, (ev.y - whSite.y) * ISO) <= 260
              if (
                hitBody?.id === WAREHOUSE_YARD_WATER.id ||
                (ev.type === 'thunder' && playerBody?.id === WAREHOUSE_YARD_WATER.id) ||
                ((hitBody || playerBody) && inYard) ||
                d <= reach
              ) {
                events.push({
                  type: 'conduct',
                  x: tx,
                  y: ty,
                  tx: whSite.x,
                  ty: whSite.y,
                  body: WAREHOUSE_YARD_WATER.id,
                  amount: 0,
                })
                this.hitChain(site.id, 3, true, events)
                continue
              }
            }
            // Crane chain: striking the crane hook/metal or chain cuts it once hook is swung
            if (site.id === 'crane' && isLightning) {
              const dm = Math.min(
                Math.hypot(CRANE_METAL.x - ev.x, (CRANE_METAL.y - ev.y) * ISO),
                Math.hypot(CRANE_METAL.x - tx, (CRANE_METAL.y - ty) * ISO),
              )
              if (dm <= reach || d <= reach) {
                this.hitChain(site.id, 3, true, events)
                continue
              }
            }
            // East quay ship chain: Kael must be on the moored ship deck to cut it
            if (site.id === 'east') {
              if (this.player.perch !== SHIP_DECK.id) continue
              if (d <= reach) this.hitChain(site.id, isLightning ? 3 : 1, isLightning, events)
              continue
            }
            if (d <= reach) this.hitChain(site.id, isLightning ? 3 : 1, isLightning, events)
          }
        }

        // Phase 2 platform chains inside sea-lock chamber
        if (isLightning && this.stage === 'lock') {
          const boss = this.enemies.find((e) => e.lockkeeper)
          if (boss && boss.phase === 2) {
            for (const plat of this.lockPlatforms) {
              if (plat.dropped) continue
              const d = Math.min(
                Math.hypot(plat.chainX - ev.x, (plat.chainY - ev.y) * ISO),
                Math.hypot(plat.chainX - tx, (plat.chainY - ty) * ISO),
                Math.hypot(plat.x - ev.x, (plat.y - ev.y) * ISO),
              )
              if (d <= Math.max(reach, 150)) {
                this._triggerPlatformDrop(boss, plat, events)
              }
            }
          }
        }
      }
    }
  }

  _triggerPlatformDrop(boss, plat, events) {
    const shocked = dropPlatform(this, boss, plat, events)
    for (const foe of shocked) {
      if (this._meta(foe).dead) continue
      this._hitEnemy(foe, PLATFORM_DROP_DAMAGE, 0, { x: 0, y: 0 }, events, { lightning: true })
    }
    if (boss.firstDrop && !this.lockkeeperDropDone) {
      this.lockkeeperDropDone = true
      events.push({ type: 'dialogue', lines: DIALOGUE.lockkeeperDrop })
    }
  }

  _updateEnemy(e, m, h, events) {
    if (e.lockkeeper) {
      if (this.tide) this.tide.updateWet(e, h)
      updateLockkeeper(this, e, m, h, events)
      return
    }
    super._updateEnemy(e, m, h, events)
  }

  _spawnLockkeeperPhase2Rim() {
    if (this.lockkeeperPhase2Added) return
    this.lockkeeperPhase2Added = true
    const p1 = basinPoint(30, 128)
    const p2 = basinPoint(128, 30)
    const c1 = createCrossbowman(p1.x, p1.y, BASIN_RIM_PERCH.id)
    const c2 = createCrossbowman(p2.x, p2.y, BASIN_RIM_PERCH.id)
    this.enemies.push(c1, c2)
    this._meta(c1)
    this._meta(c2)
  }

  _hitEnemy(e, damage, knock, dir, events, meta) {
    const m = this._meta(e)
    if (m.dead) return
    if (e.lockkeeper) {
      const passed = lockkeeperHit(this, e, damage, events, meta)
      if (!passed) return
      damage = passed
      knock = 0
      if ((e.phase ?? 1) === 1 && e.hp - damage <= PHASE3_HP) {
        if (e.hp > PHASE2_HP) damage = e.hp - PHASE2_HP
        else if (e.hp > PHASE3_HP + 1) damage = e.hp - (PHASE3_HP + 1)
        else damage = 0
      }
    }
    const wasAlive = e.hp > 0
    if (damage > 0) super._hitEnemy(e, damage, knock, dir, events, meta)

    if (e.sergeant && wasAlive && e.hp <= 0 && !this.sergeantDefeatDone) {
      this.sergeantDefeatDone = true
      events.push({ type: 'dialogue', lines: DIALOGUE.sergeantDefeat })
    }

    if (e.lockkeeper && wasAlive) {
      if (e.hp <= 0) {
        this.lockkeeperDefeated = true
        this.lockkeeperBody = { x: e.x, y: e.y }
        events.push({ type: 'lockkeeperDown', x: e.x, y: e.y })
        events.push({ type: 'dialogue', lines: DIALOGUE.lockkeeperDefeat })
      } else {
        const before = e.phase
        const after = syncLockkeeperPhase(this, e, events)
        if (before < 2 && after >= 2) {
          this._addChamberWater()
          this._spawnLockkeeperPhase2Rim()
          if (!this.lockkeeperPhase2Done) {
            this.lockkeeperPhase2Done = true
            events.push({ type: 'dialogue', lines: DIALOGUE.lockkeeperPhase2 })
          }
        }
      }
    }
  }

  _spawnPatrol(coords) {
    const spawned = []
    for (const [x, y] of coords) {
      const before = this.enemies.length
      this._spawnEnemy(x, y)
      if (this.enemies.length > before) spawned.push(this.enemies.at(-1))
    }
    return spawned
  }

  _addEnemy(enemy, tag = null) {
    if (tag) Object.assign(enemy, tag)
    this.enemies.push(enemy)
    this._meta(enemy)
    return enemy
  }

  _spawnRunGroups() {
    if (this.runSpawned) return
    this.runSpawned = true
    // East quay: the sea-lock wash replaces the first pack of identical swords.
    // 2. North-east warehouse approach: 4 loyalists + 1 Tarshield
    this._spawnPatrol([
      [1390, -280],
      [1445, -220],
      [1375, -175],
      [1465, -310],
    ])
    this._addEnemy(createTarshield(1350, -235))
    // 3. Flooded warehouse yard: 2 Crossbowmen on the loft + 2 loyalists in water
    this._addEnemy(createCrossbowman(806, -499, WAREHOUSE_LOFT.id))
    this._addEnemy(createCrossbowman(886, -459, WAREHOUSE_LOFT.id))
    this._spawnPatrol([
      [910, -320],
      [990, -265],
    ])
    // 4. West harbour return: 4 loyalists + 1 Hookman
    this._spawnPatrol([
      [650, -90],
      [705, -25],
      [645, 45],
      [730, -55],
    ])
    this._addEnemy(createHookman(690, -10))
  }

  _spawnLockkeeperFight() {
    if (this.lockkeeperSpawned) return
    this.lockkeeperSpawned = true
    this._addEnemy(createLockkeeper(2472, 0, this.lockPlatforms))
    // Two Netters + 1 Rodbearer on the walkway (phase 1 addition)
    this._addEnemy(createNetter(2312, -100))
    this._addEnemy(createNetter(2312, 100))
    this._addEnemy(createRodbearer(2370, -48))
  }

  crossbowCover(e,tx,ty){
    return e.eastStoreBow?clipQuayBolt(e,tx,ty):null
  }

  _canTakeQuayCrank(){
    return this.stage==='chains'&&this.eastPhase>=1&&this.eastStoreCleared&&
      !this.eastCrankTaken&&!this.gangplankDown&&!this.player.perch&&
      !this.enemies.length&&near(this.player,QUAY_CRANK,56)
  }

  _canLowerGangplank(){
    return this.stage==='chains'&&this.eastPhase>=1&&this.eastCrankTaken&&
      !this.gangplankDown&&!this.player.perch&&!this.enemies.length&&
      near(this.player,GANGPLANK_WINCH,72)
  }

  _updateHoldTasks(dt, input, events) {
    const p = this.player

    // Only the toll still uses continuous winding. The gangplank uses its retrieved crank.
    if (input?.f) {
      for (const w of ALL_WINCHES) {
        if(w.kind!=='toll')continue
        if (w.kind === 'toll' && this.stage !== 'causeway') continue
        if ((w.kind === 'crane' || w.kind === 'gangplank') && this.stage !== 'chains') continue
        if (this._isWinchDone(w.id)) continue
        if (!near(p, w, 84)) continue
        this.winchProgress[w.id] = Math.min(w.hold, (this.winchProgress[w.id] ?? 0) + dt)
        if (this.winchProgress[w.id] >= w.hold) {
          this._completeWinch(w, events)
        }
        break
      }
    }


  }

  _updateTriggers(events) {
    const p = this.player

    // Causeway (A) — 2x longer with toll post in the middle
    if (this.stage === 'causeway') {
      // Patrol 1: 3 loyalists in west puddle
      if (!this.causewayPatrol1 && p.x > -1880) {
        this.causewayPatrol1 = true
        this._spawnPatrol([
          [-1760, -28],
          [-1720, 28],
          [-1680, -8],
        ])
        if (!this.causewayHaltDone) {
          this.causewayHaltDone = true
          events.push({ type: 'dialogue', lines: DIALOGUE.causewayHalt })
        }
      }
      // Patrol 2: 2 loyalists + 1 Tarshield (intro)
      if (!this.causewayPatrol2 && p.x > -1590) {
        this.causewayPatrol2 = true
        this._spawnPatrol([
          [-1445, -24],
          [-1405, 30],
        ])
        this._addEnemy(createTarshield(-1375, -2))
      }
      // Toll post: 2 Crossbowmen on parapet + 3 loyalists
      if (!this.tollSpawned && p.x > -1360) {
        this.tollSpawned = true
        this._spawnPatrol([
          [-1280, -18],
          [-1265, 24],
          [-1315, 2],
        ])
        this._addEnemy(createCrossbowman(-1228, -137, TOLL_PERCH.id))
        this._addEnemy(createCrossbowman(-1200, -137, TOLL_PERCH.id))
      }
      if(this.tollBarrierOpen) {
        const phase=this.customsPhase
        const tagged=e=>e.customsGroup===phase+1&&!this._meta(e).dead
        if(this.customsSpawned&&!this.enemies.some(tagged)&&(phase!==0||this.customsCartX>=CART_STOP.x)) {
          this.customsPhase++
          this.customsSpawned=false
          events.push({type:'checkpoint',stage:'causeway'})
          if(phase===0)events.push({type:'notice',text:'The salt trolley has lifted the customs gate.'})
        }
        const group=this.customsPhase+1
        const tag={customsGroup:group}
        const patrol=coords=>{for(const e of this._spawnPatrol(coords))Object.assign(e,tag)}
        if(!this.customsSpawned) {
          if(group===1&&p.x>-1204&&p.x<-1008&&p.y<-146) {
            this.customsSpawned=true
            patrol([[-1110,-185],[-1075,-263]])
            this._addEnemy(createTarshield(-1174,-365),tag)
          } else if(group===2&&p.x>-981&&p.y<-146) {
            this.customsSpawned=true
            patrol([[-875,-190],[-830,-347]])
            this._addEnemy(createRodbearer(-890,-355),tag)
            this._addEnemy(createNetter(-840,-248),tag)
          } else if(group===3&&p.x>-860&&p.y>125&&p.x<-735) {
            this.customsSpawned=true
            patrol([[-815,240]])
            this._addEnemy(createHookman(-785,205),tag)
            this._addEnemy(createTarshield(-823,380),tag)
          } else if(group===4&&this.customsBridge&&p.x>-575&&p.y>115) {
            this.customsSpawned=true
            patrol([[-495,365],[-442,207]])
            this._addEnemy(createNetter(-520,205),tag)
            this._addEnemy(createRodbearer(-472,133),tag)
          }
        }
      }
      if (p.x > -340 && this.customsPhase===4) {
        this.stage = 'wall'
        events.push({ type: 'stage', stage: 'wall' })
      }
    }

    // Harbour Square (B)
    if (this.stage === 'wall') {
      if (!this.candlesDone && near(p, CANDLE_SELLER, 76)) {
        this.candlesDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.candles })
      }
      if (p.x > 215) {
        this.stage = 'ferry'
        events.push({ type: 'stage', stage: 'ferry' })
      }
    }

    // Lower harbour encounters (D1, D2, D3)
    if (this.stage === 'chains') {
      // D1: three authored positions. No repeat reinforcements or idle timer.
      if(!this.chainsCut.includes('warehouse') && this.warehousePhase<3) {
        if(this.warehouseSpawned && !this.enemies.some(e=>e.warehouseWave===this.warehouseWave && !this._meta(e).dead)) {
          this.warehousePhase=this.warehouseWave
          this.warehouseSpawned=false
          events.push({type:'checkpoint',stage:'chains'})
        }
        if(!this.warehouseSpawned && isWarehouseZone(p)) {
          if(this.warehousePhase===0) {
            this.warehouseWave=1
            this.warehouseSpawned=true
            for(const e of this._spawnPatrol([[775,-335],[840,-245],[965,-345]])) e.warehouseWave=1
            this._addEnemy(createNetter(995,-265),{warehouseWave:1})
          } else if(this.warehousePhase===1 && this.warehouseLatches.includes('inlet') && p.y < -380) {
            this.warehouseWave=2
            this.warehouseSpawned=true
            this._addEnemy(createRodbearer(745,-390),{warehouseWave:2})
            this._addEnemy(createCrossbowman(806,-499,WAREHOUSE_LOFT.id),{warehouseWave:2})
            this._addEnemy(createCrossbowman(886,-459,WAREHOUSE_LOFT.id),{warehouseWave:2})
          } else if(this.warehousePhase===2 && this.warehouseSluiceDone && !p.perch) {
            this.warehouseWave=3
            this.warehouseSpawned=true
            for(const e of this._spawnPatrol([[1080,-355],[1100,-245]])) e.warehouseWave=3
            this._addEnemy(createTarshield(955,-265),{warehouseWave:3})
            this._addEnemy(createTarshield(1040,-340),{warehouseWave:3})
            this._addEnemy(createHookman(940,-255),{warehouseWave:3})
          }
        }
      }

      // D2: fixed defenders at the approach, high gantry, and hook landing.
      // Each encounter is unlocked by a physical action, not by repeating waves.
      if(!this.chainsCut.includes('crane')&&this.cranePhase<3){
        if(this.craneSpawned&&!this.enemies.some(e=>e.craneWave===this.cranePhase+1&&!this._meta(e).dead)){
          this.cranePhase++
          this.craneSpawned=false
          events.push({type:'checkpoint'})
        }
        if(!this.craneSpawned&&isCraneYard(p)){
          let guardGroup=null
          if(this.cranePhase===0){
            guardGroup=1
            for(const e of this._spawnPatrol([[880,415],[960,455],[1205,425]]))e.craneWave=1
            this._addEnemy(createHookman(1160,325),{craneWave:1})
          }else if(this.cranePhase===1&&this.craneWinchesDone.length>=1){
            guardGroup=2
            this._addEnemy(createRodbearer(830,375),{craneWave:2})
            this._addEnemy(createNetter(1290,415),{craneWave:2})
            this._addEnemy(createCrossbowman(944,310,CRANE_PERCH.id),{craneWave:2})
            this._addEnemy(createCrossbowman(1004,342,CRANE_PERCH.id),{craneWave:2})
          }else if(this.cranePhase===2&&this.craneHookReady){
            guardGroup=3
            for(const e of this._spawnPatrol([[1110,435],[1260,365],[1275,465]]))e.craneWave=3
            this._addEnemy(createTarshield(1160,415),{craneWave:3})
          }
          if(guardGroup){
            this.craneSpawned=true
            events.push({type:'wave',amount:1,x:CRANE_BASE.x,y:CRANE_BASE.y})
          }
        }
      }

      // The loading court is a separate, authored encounter before boarding.
      // Guard clearance survives checkpoints; the loose crank is not a timed hold.
      if(!this.chainsCut.includes('east')&&this.eastPhase>=1&&!this.gangplankDown&&!this.eastStoreCleared){
        if(this.eastStoreSpawned&&!this.enemies.some(e=>e.eastStore&&!this._meta(e).dead)){
          this.eastStoreCleared=true
          this.eastStoreSpawned=false
          events.push({type:'checkpoint'})
        }else if(!this.eastStoreSpawned&&inQuayStore(p)){
          this.eastStoreSpawned=true
          this._addEnemy(createCrossbowman(1780,-465),{eastStore:true,eastStoreBow:true})
          this._addEnemy(createCrossbowman(1950,-290),{eastStore:true,eastStoreBow:true})
          this._addEnemy(createNetter(1660,-280),{eastStore:true})
          this._addEnemy(createTarshield(1860,-315),{eastStore:true})
          events.push({type:'wave',amount:1,x:QUAY_CRANK.x,y:QUAY_CRANK.y})
        }
      }

      // D3: remember each cleared group at the shore, plank and ship.
      // A death may restage the current group, never previously-cleared waves.
      if(!this.chainsCut.includes('east')&&this.eastPhase<3){
        if(this.eastSpawned&&!this.enemies.some(e=>e.eastWave===this.eastPhase+1&&!this._meta(e).dead)){
          this.eastPhase++
          this.eastSpawned=false
          events.push({type:'checkpoint'})
        }
        if(!this.eastSpawned&&p.x>1470){
          if(this.eastPhase===0&&Math.abs(p.y)<220){
            this.eastSpawned=true
            this._addEnemy(createSergeant(1690,50),{eastWave:1})
            this._addEnemy(createTarshield(1620,-25),{eastWave:1})
            this._addEnemy(createTarshield(1620,115),{eastWave:1})
            for(const e of this._spawnPatrol([[1560,20],[1740,10]]))e.eastWave=1
            if(!this.sergeantIntroDone){
              this.sergeantIntroDone=true
              events.push({type:'dialogue',lines:DIALOGUE.sergeantIntro})
            }
          }else if(this.eastPhase===1&&this.gangplankDown){
            this.eastSpawned=true
            this._addEnemy(createCrossbowman(SHIP_SPOTS.bow.x,SHIP_SPOTS.bow.y,SHIP_DECK.id),{eastWave:2})
            this._addEnemy(createCrossbowman(1850,344,SHIP_DECK.id),{eastWave:2})
            this._addEnemy(createRodbearer(1590,145),{eastWave:2})
          }else if(this.eastPhase===2&&this.gangplankDown){
            this.eastSpawned=true
            for(const e of this._spawnPatrol([[1580,75],[1735,110]]))e.eastWave=3
            this._addEnemy(createTarshield(1660,120),{eastWave:3})
            this._addEnemy(createHookman(1625,15),{eastWave:3})
          }
        }
      }

      // Enter sea-lock chamber once all three chains are cut
      if (this.chainsCut.length >= 3 && inBasin(p.x, p.y, 10)) {
        this.stage = 'lock'
        events.push({ type: 'checkpoint', stage: 'lock' })
      }
    }

    // Sea-lock chamber (E)
    if (this.stage === 'lock' && !this.lockkeeperDefeated && !this.lockkeeperSpawned && p.x > 2162) {
      this._spawnLockkeeperFight()
      if (!this.lockkeeperIntroDone) {
        this.lockkeeperIntroDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.lockkeeperIntro })
      }
    }

    // Return run (F) through the flooded warehouse
    if (this.stage === 'run' && p.x > 520 && p.x < 1980) {
      if (!this.runVisitedWarehouse && ((p.x < 1160 && p.y < -200) || p.x < 560)) {
        this.runVisitedWarehouse = true
      }
      if (!this.runShoutDone) {
        this.runShoutDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.runLoyalist })
      } else if (!this.runKaelDone && p.x < 1650) {
        this.runKaelDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.runKael })
      }
    }
  }

  step(dt, input) {
    const before={x:this.player.x,y:this.player.y}
    const controls=this.cranePull?{...input,space:false,shift:false}:input
    const events = super.step(dt, controls)
    if (events.some((e) => e.type === 'respawn')) return events

    if(this.stage==='causeway'&&this.tollBarrierOpen&&this.customsPhase===0)
      this.customsCartX=pushSaltCart(this.customsCartX,this.player,input,Math.min(.1,Math.max(0,dt)))
    updatePlayerPerch(this, this.perches)
    this._updateCranePull(controls,before,events)
    if(events.some(e=>e.type==='metal'&&e.id===CRANE_METAL.id))events.push({type:'checkpoint'})
    this._updateHoldTasks(Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0)), input, events)

    // First water conduction notice (segment A)
    if (!this.conductNoticed && events.some((e) => e.type === 'conduct')) {
      this.conductNoticed = true
      events.push({ type: 'notice', text: 'Water carries the lightning.' })
    }

    // Guard Sergeant first third-cut parry line
    const thirdParry = events.find((e) => e.type === 'sergeantParry' && e.first)
    if (thirdParry) events.push({ type: 'dialogue', lines: DIALOGUE.sergeantParry })

    // Check melee/lightning strikes against chains and Lockkeeper platforms
    this._checkWarehouseLatch(events)
    this._checkChainTargets(events)

    // Lower harbour barks capped at 1 per 6 seconds
    this.barkCooldown = Math.max(0, this.barkCooldown - dt)
    if (
      this.stage === 'chains' &&
      this.enemies.length > 0 &&
      this.barkCooldown <= 0 &&
      this.player.x > 520 &&
      this.player.x < LOCK_GATE_X
    ) {
      const line = DIALOGUE.harbourBarks[this.barkIndex++ % DIALOGUE.harbourBarks.length]
      events.push({ type: 'bark', text: line })
      this.barkCooldown = 6
    }

    this._updateTriggers(events)
    stepBackwash(this, dt, events)
    return events
  }

  takeAction(action, data) {
    switch (action) {
      case 'gripCrane': {
        const w=CRANE_WINCHES.find(w=>w.id===data?.id)
        if(w&&this._canGripCrane(w))this.cranePull=w
        break
      }
      case 'takeQuayCrank':
        if(this._canTakeQuayCrank())this.eastCrankTaken=true
        break
      case 'lowerGangplank':
        if(this._canLowerGangplank())this._completeWinch(GANGPLANK_WINCH)
        break
      case 'releaseDockBridge':
        if(this.stage==='causeway'&&this.customsPhase===3&&near(this.player,BRIDGE_LEVER,78)) this.customsBridge=true
        break
      case 'readWallName': {
        if (!data?.id) break
        this.wallRead.add(data.id)
        if (data.id === 'varric') this.varricFollowupDone = true
        break
      }
      case 'ferryIntro':
        this.ferryHandsReady = true
        break
      case 'startChains':
        this.ferryDone = true
        this.ferryHandsReady = false
        this.stage = 'chains'
        break
      case 'cutChain':
        this.cutChain(data?.id, [])
        break
      case 'windLock':
        this.lockOpen = true
        this.stage = 'run'
        this.tide.setChainsCut(3)
        this._spawnRunGroups()
        break
      case 'boardBoat':
        this.stage = 'boat'
        this.backwash = null
        this.player.x = BOAT_SPOT.x
        this.player.y = BOAT_SPOT.y
        break
      case 'finishBoat':
        this.stage = 'complete'
        this.player.x = FERRY_STEPS.x
        this.player.y = FERRY_STEPS.y
        break
      case 'holdWinch':
        // Handled continuously by holding F in step().
        break
    }
  }
}

// ---------------------------------------------------------------------------
// Interactions & Objectives
// ---------------------------------------------------------------------------

export function ironholdInteraction(g) {
  const p = g.player
  if (g.stage === 'boat') {
    return {
      name: 'Board the boat',
      action: 'finishBoat',
      lines: DIALOGUE.boat,
      titleCard: TITLE_CARD,
    }
  }

  // Ferry steps during run stage (reachable even if enemies are chasing behind)
  if (g.stage === 'run' && near(p, FERRY_STEPS, 115)) {
    return {
      name: "Board Ilse's boat",
      action: 'boardBoat',
    }
  }

  // Optional return to Eastwatch from western causeway end
  if (near(p, IRONHOLD_ENTRY, 72)) {
    return { name: 'Return to Eastwatch', action: 'fromIronhold' }
  }

  if(g.stage==='causeway'&&g.customsPhase===3&&!g.customsBridge&&near(p,BRIDGE_LEVER,78))
    return {name:'Release the dock bridge',action:'releaseDockBridge'}
  for(const w of CRANE_WINCHES){
    if(g._canGripCrane(w))return {name:w.label,action:'gripCrane',data:{id:w.id}}
  }
  if(g._canTakeQuayCrank())return {name:'Take the windlass crank',action:'takeQuayCrank'}
  if(g._canLowerGangplank())return {name:GANGPLANK_WINCH.label,action:'lowerGangplank'}
  // Toll winches remain interactable even while enemies are active
  for (const w of ALL_WINCHES) {
    if(w.kind!=='toll')continue
    if (w.kind === 'toll' && g.stage !== 'causeway') continue
    if ((w.kind === 'crane' || w.kind === 'gangplank') && g.stage !== 'chains') continue
    if (g._isWinchDone(w.id)) continue
    if (near(p, w, 84)) {
      return { name: w.label, action: 'holdWinch', data: { id: w.id }, hold: true }
    }
  }

  if (g.enemies.length) return null

  // Memorial wall: 13 individual name plaques
  if (p.x > -320 && p.x < 240 && p.y < 40) {
    let best = null
    let bestD = Infinity
    for (const plaque of WALL_NAMES) {
      const d = Math.hypot(p.x - plaque.x, (p.y - plaque.y) * ISO)
      if (d < 42 && d < bestD) {
        best = plaque
        bestD = d
      }
    }
    if (best) {
      const lines = [['Kael', best.line]]
      if (best.id === 'varric' && !g.varricFollowupDone) {
        lines.push(...DIALOGUE.varricFollowup)
      }
      return {
        name: 'Read the name',
        action: 'readWallName',
        data: { id: best.id },
        lines,
        plaque: best.name,
      }
    }
  }

  // Notice board (optional)
  if (near(p, NOTICE_BOARD, 72)) {
    return { name: 'Read the notice', lines: DIALOGUE.notice }
  }

  // Ferrywoman / Ilse
  if (!g.ferryDone && near(p, ILSE_SPOT, 96)) {
    if (!g.ferryHandsReady) {
      return { name: 'Speak to the ferrywoman', action: 'ferryIntro', lines: DIALOGUE.ferryPart1 }
    }
    return { name: 'Look at her hands', action: 'startChains', lines: DIALOGUE.ferryPart2 }
  }

  // Lower harbour chain interact fallback once that site's task is done
  if (g.stage === 'chains') {
    for (const site of CHAIN_SITES) {
      if (!g.chainsCut.includes(site.id) && g._siteTaskReady(site.id) && (site.id!=='east'||p.perch===SHIP_DECK.id) && near(p, site, 72)) {
        return { name: 'Cut the chain', action: 'cutChain', data: { id: site.id } }
      }
    }
  }

  // Lock tower winch (after defeating The Lockkeeper)
  if (g.stage === 'lock' && g.lockkeeperDefeated && !g.lockOpen && near(p, LOCK_WINCH, 95)) {
    return { name: 'Wind the lock open', action: 'windLock' }
  }

  return null
}

function siteTaskGoal(g, site) {
  if (site.id === 'warehouse') {
    if(!g.warehouseLatches.includes('inlet')) return g.player.perch===WAREHOUSE_LOFT.id ? ['Descend the loft stair',WAREHOUSE_LOFT.stairs[0]] : ['Cut the inlet stop-key with your sword', WAREHOUSE_LATCHES[0]]
    if(!g.warehouseSluiceDone) {
      if(g.warehousePhase===0 && g.enemies.some(e=>e.warehouseWave===1)) return ['Clear the inlet patrol',g.enemies.find(e=>e.warehouseWave===1)]
      if(g.player.perch!==WAREHOUSE_LOFT.id) return ['Climb the warehouse loft',WAREHOUSE_LOFT_ENTRY]
      if(g.player.x<780) return ['Cross the loft landing',WAREHOUSE_LOFT_LANDING]
      return ['Cut the loft stop-key with your sword',WAREHOUSE_LATCHES[1]]
    }
    if(g.player.perch===WAREHOUSE_LOFT.id) return ['Descend the loft stair',WAREHOUSE_LOFT.stairs[0]]
    if(g.warehousePhase<3) {
      const foe=g.enemies.find(e=>e.warehouseWave)
      if(foe) return ['Clear the warehouse guards',foe]
      return ['Clear the flooded yard',site]
    }
    return ['Shock the flooded yard', site]
  }
  if (site.id === 'crane') {
    if(g.cranePull)return [g.cranePull.name+' · hold Guard',craneCleat(g.cranePull)]
    const foe=g.enemies.find(e=>e.craneWave)
    if(foe)return ['Clear the crane guards',foe]
    if (!g.craneHookReady) {
      const done=g.craneWinchesDone.length
      const next=CRANE_WINCHES.find(w=>!g.craneWinchesDone.includes(w.id))||site
      return [`Take a crane line · ${done}/2`,next]
    }
    if(g.cranePhase<3)return ['Clear the hook landing',site]
    return ['Climb and strike the crane chain', { x: CRANE_METAL.x, y: CRANE_METAL.y }]
  }
  if (site.id === 'east') {
    const foe=g.enemies.find(e=>e.eastWave)
    if(foe)return ['Clear the east quay guards',foe]
    const storeFoe=g.enemies.find(e=>e.eastStore)
    if(storeFoe)return ['Clear the loading court pickets',storeFoe]
    if (!g.gangplankDown){
      if(g.eastPhase===0)return ['Clear the east quay', {x:1690,y:50}]
      if(!g.eastStoreCleared)return ['Enter the loading court', QUAY_CRANK]
      if(!g.eastCrankTaken)return ['Retrieve the windlass crank',QUAY_CRANK]
      return ['Fit the crank at the gangplank',GANGPLANK_WINCH]
    }
    return ['Cut the chain on deck', site]
  }
  return [`Cut the three chains on the sea-lock · ${g.chainsCut.length}/3`, site]
}

export function ironholdObjective(g) {
  const p = g.player
  switch (g.stage) {
    case 'causeway': {
      if (!g.tollBarrierOpen) {
        const next = TOLL_WINCHES.find((w) => !g.tollWinchesDone.includes(w.id))
        if (next) return ['Raise the toll barrier', next]
      }
      return customsGoal(g)
    }
    case 'wall':
      return ['Find the ferryman', ILSE_SPOT]
    case 'ferry':
      return ['Find the ferryman', ILSE_SPOT]
    case 'chains': {
      const count = g.chainsCut.length
      if (count >= 3) {
        return ['Cut the three chains on the sea-lock · 3/3', LOCK_DOOR]
      }
      const remaining = CHAIN_SITES.filter((c) => !g.chainsCut.includes(c.id))
      const nearest = remaining.reduce((a, b) =>
        Math.hypot(p.x - a.x, (p.y - a.y) * ISO) < Math.hypot(p.x - b.x, (p.y - b.y) * ISO)
          ? a
          : b,
      )
      // When standing inside a specific site's zone, guide straight to its active task step.
      const activeSite =
        p.x > 580 && p.x < 1490 && p.y < -150 && !g.chainsCut.includes('warehouse')
          ? CHAIN_SITES[0]
          : p.x > 580 && p.y > 130 && p.x < 1490 && !g.chainsCut.includes('crane')
            ? CHAIN_SITES[1]
            : p.x > 1380 && !g.chainsCut.includes('east')
              ? CHAIN_SITES[2]
              : null
      if (activeSite) return siteTaskGoal(g, activeSite)
      return siteTaskGoal(g, nearest)
    }
    case 'lock':
      if (g.lockkeeperDefeated) return ['Wind the lock open', LOCK_WINCH]
      return ['Defeat the Lockkeeper', g.enemies.find((e) => e.lockkeeper) || LOCK_CENTER]
    case 'run':
      if (!g.runVisitedWarehouse && p.x > 560) {
        return [
          g.backwash && p.x > WASH.west ? 'Skirt the backwash or guard' : 'Get back to the ferry steps',
          WAREHOUSE_SLUICE,
        ]
      }
      return ['Get back to the ferry steps', FERRY_STEPS]
    case 'boat':
      return ["Ilse's boat", BOAT_SPOT]
    case 'complete':
      return ['The Ferryman’s Price complete', null]
    default:
      return ['Cross the causeway to Ironhold', { x: -340, y: 0 }]
  }
}

export function ironholdLocation(g) {
  const x = g.player.x
  if (g.stage === 'boat') return 'Ironhold Bay'
  if(x>-1205&&x<-805&&g.player.y<-145) return 'Salt Court'
  if(x>-865&&x<-405&&g.player.y>125) return 'Dry Dock'
  if (x < -360) return 'Ironhold Causeway'
  if (x < 220) return 'Harbour Square'
  if (x < 520) return 'Ferry House'
  if (x < LOCK_GATE_X) return 'Lower Harbour'
  if (x < 2812) return 'Sea-Lock Chamber'
  return 'Lock Tower'
}
