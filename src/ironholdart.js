// Chapter 3 art: draws Ironhold from the sprites in art/ironhold.md, with
// The Ironhold map painter. The chapter 3 scale-up structures use the sprites of art/ironhold.md.
import { customsLand,drawCustomsBridge,collectCustoms } from './customsReach.js'
import { QUAY_CRANK } from './quayStore.js'
import { pointInPolygon } from './tide.js'
import { WAREHOUSE_LATCHES,drawStopKey,drawSluiceLink } from './warehouseSluice.js'
import {
  CHAIN_SITES,
  CRANE_WINCHES,
  FERRY_STEPS,
  GANGPLANK_WINCH,
  IRONHOLD_ENTRY,
  IRONHOLD_OBSTACLES,
  LOFT_FOOT,
  SHIP_HULL,
  SLUICE_FOOT,
  TOLL_FOOT,
  WALL_NAMES,
  BASIN,
  BASIN_DOOR,
  BOAT_SPOT,
  BUILDINGS,
  CANDLE_SELLER,
  CHALKED_DOOR,
  CRANE_METAL,
  CRANE_ART,
  HARBOUR_YARD_POLY,
  ILSE_SPOT,
  KING_SHIP,
  LOCK_TOWER,
  MEMORIAL_WALL,
  NOTICE_BOARD,
  SHIP_ART,
  SHIP_BERTH_WATER,
  SHIP_DECK,
  TOLL_ART,
  TOLL_WINCHES,
  WAREHOUSE_ART,
  WAREHOUSE_SLUICE,
  basinPoint,
  isoCells,
  isoCellsInside,
  isoOutline,
} from './ironhold.js'

const TAU = Math.PI * 2
const STRIP = 16
const hash = (a, b = 0, c = 0) => {
  let h = 2166136261
  for (const v of [a, b, c]) {
    h ^= v | 0
    h = Math.imul(h, 16777619)
    h ^= h >>> 15
  }
  return h >>> 0
}
const rnd = (a, b, c) => hash(a, b, c) / 4294967296

// Palette from art/ironhold.md.
const P = {
  k: '#161427',
  s: ['#161427', '#242a3d', '#343f55', '#4a5b72', '#6a8096', '#93a9b8', '#c6d8dc'],
  sh: ['#161427', '#1d2236', '#2a3449', '#36435a', '#44546b'],
  w: ['#0e1c2c', '#14293d', '#1b3a50', '#255068', '#356c82', '#5a95a5', '#93c6c9', '#d4efec'],
  t: ['#1d1520', '#2e2028', '#44302f', '#5e4237', '#7c5a45', '#9a7656'],
  i: ['#14131d', '#262531', '#3b3a47', '#56545f', '#7a7882', '#a3a1aa', '#d0cfd4'],
  r: ['#3d1f22', '#5d2d28', '#8a4a2f', '#b36a38', '#d99a52'],
  plum: ['#572158', '#853485', '#ba60ab'],
  bronze: ['#885341', '#c48049', '#f2bc68', '#fff1ab'],
  alg: ['#1d2b2e', '#2d3a2a', '#44563a', '#5f7345', '#7e9358'],
}

// World rectangle covered by the lazy tiled ground. Both offsets and the tile size are multiples
// of the 256 x 128 pattern period so the 2:1 diamond lattice aligns identically across tiles and screen.
export const GROUND = { x: -2304, y: -768, w: 5376, h: 1536 }
export const GROUND_TILE = 512
export const GROUND_TILE_COLS = Math.ceil(GROUND.w / GROUND_TILE)
export const GROUND_TILE_ROWS = Math.ceil(GROUND.h / GROUND_TILE)

export function groundTileRange(view) {
  return {
    c0: Math.max(0, Math.floor((view.left - GROUND.x) / GROUND_TILE)),
    c1: Math.min(GROUND_TILE_COLS - 1, Math.floor((view.right + 1 - GROUND.x) / GROUND_TILE)),
    r0: Math.max(0, Math.floor((view.top - GROUND.y) / GROUND_TILE)),
    r1: Math.min(GROUND_TILE_ROWS - 1, Math.floor((view.bottom + 1 - GROUND.y) / GROUND_TILE)),
  }
}

const BUILDING_CELL = { w: 256, h: 240, ax: 142, ay: 238 }
const LIGHTS_BY_CELL = [
  [
    [64, 155, 62],
    [128, 169, 56],
    [128, 202, 56],
    [198, 164, 56],
  ],
  [[56, 195, 40]],
  [
    [87, 177, 56],
    [104, 183, 50],
  ],
  [[92, 149, 52]],
]
const WALL = { w: 408, h: 324, ax: 388, ay: 318, frameW: 408 }
const TOWER = { w: 144, h: 312, ax: 72, ay: 310 }
const CRANE = { w: 404, h: 300, fx: 330, fy: 262, chainX: 392, chainY: 254 }
const SHELL = { w: 960, h: 340, tx: 480, ty: 84 }
const PLATFORM = { w: 220, h: 250, ax: 110, ay: 226, elev: 56 }
const CHAIN = { w: 136, h: 104, ax: 68, ay: 86 }
const NOTICE = { w: 72, h: 116, ax: 58, ay: 109 }
const BOAT = { w: 184, h: 116, ax: 90, ay: 66 }
const SHIP = { w: 288, h: 176, ax: 144, ay: 132 }

// Sprites of the scale-up (art/ironhold.md): cell size and the point of the sprite that sits on a
// world anchor from src/ironhold.js.
const TOLL = { w: 216, h: 204, ax: 150, ay: 186 } // gatehouse, ground corner
const BOOM = { w: 64, h: 420, ax: 32, ay: 190, split: 300, frames: 6 } // barrier, ground point of the north post
const LOFT = { w: 344, h: 280, ax: 254, ay: 266 }
const SLUICE = { w: 208, h: 176, ax: 122, ay: 150 }
const MOORED = { w: 380, h: 292, ax: 290, ay: 254 }
const ROD = { w: 208, h: 224, ax: 104, ay: 172 }

// Lower edge of a polygon of ground points as a function of x: the depth key of a structure whose
// ground footprint it is. Beyond the polygon (a stair) the key keeps falling along the 2:1 slope and
// sits `outer` px lower, so someone climbing the stair is drawn over it.
function lowerKey(pts, outer = 0) {
  const xs = pts.map((q) => q.x)
  const minX = Math.min(...xs)
  const maxX = Math.max(...xs)
  const at = (cx) => {
    let best = -Infinity
    for (let i = 0; i < pts.length; i++) {
      const a = pts[i]
      const b = pts[(i + 1) % pts.length]
      if (a.x === b.x || cx < Math.min(a.x, b.x) || cx > Math.max(a.x, b.x)) continue
      best = Math.max(best, a.y + ((b.y - a.y) * (cx - a.x)) / (b.x - a.x))
    }
    return best
  }
  const yMin = at(minX + 0.01)
  const yMax = at(maxX - 0.01)
  return (cx) => {
    if (cx < minX) return yMin - (minX - cx) * 0.5 - outer
    if (cx > maxX) return yMax - (cx - maxX) * 0.5 - outer
    return at(cx)
  }
}

export const PLATFORM_ELEVATION = PLATFORM.elev

function canvasOf(w, h) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  return cv
}

function latticeTile(img, pick) {
  const cv = canvasOf(256, 128)
  const g = cv.getContext('2d')
  g.imageSmoothingEnabled = false
  for (let b = -2; b <= 10; b++) {
    for (let a = -2; a <= 10; a++) {
      if ((a + b) & 1) continue
      const [sx, sy] = pick(((a % 8) + 8) % 8, ((b % 8) + 8) % 8)
      g.drawImage(img, sx, sy, 64, 32, a * 32, b * 16, 64, 32)
    }
  }
  return cv
}

const weighted = (list, seed) => (a, b) => {
  let total = 0
  for (const [, w] of list) total += w
  let r = rnd(a, b, seed) * total
  for (const [cell, w] of list) {
    if ((r -= w) < 0) return [cell[0] * 64, cell[1] * 32]
  }
  return [list[0][0][0] * 64, list[0][0][1] * 32]
}

function polyPath(g, pts) {
  g.beginPath()
  g.moveTo(pts[0].x, pts[0].y)
  for (let i = 1; i < pts.length; i++) g.lineTo(pts[i].x, pts[i].y)
  g.closePath()
}

export function makeIronholdArt(imgs, shade) {
  const sheet = imgs.ironhold_causeway
  const have = !!(sheet && imgs.ironhold_tide && imgs.ironhold_buildings)
  if (!have) return null

  // ---------------------------------------------------------------- patterns
  const picks = {}
  const mk = (name, list, seed) => {
    picks[name] = weighted(list, seed)
    return latticeTile(sheet, picks[name])
  }
  const tilesets = {
    cobble: mk(
      'cobble',
      [
        [[0, 0], 3],
        [[1, 0], 3],
        [[2, 0], 3],
        [[3, 0], 3],
        [[6, 0], 2],
        [[7, 0], 1],
      ],
      11,
    ),
    slab: mk(
      'slab',
      [
        [[4, 0], 3],
        [[5, 0], 3],
        [[0, 0], 2],
        [[1, 0], 2],
        [[6, 0], 1],
      ],
      12,
    ),
    yard: mk(
      'yard',
      [
        [[4, 3], 3],
        [[5, 3], 3],
        [[6, 3], 3],
        [[7, 3], 3],
        [[6, 0], 2],
        [[7, 0], 1],
      ],
      13,
    ),
    sand: mk(
      'sand',
      [
        [[0, 1], 3],
        [[1, 1], 3],
        [[2, 1], 3],
        [[3, 1], 3],
        [[4, 1], 1],
        [[5, 1], 1],
        [[6, 1], 1],
        [[7, 1], 1],
      ],
      14,
    ),
    plank: mk(
      'plank',
      [
        [[0, 3], 1],
        [[1, 3], 1],
        [[2, 3], 1],
        [[3, 3], 1],
      ],
      15,
    ),
  }
  const water = []
  for (let row = 0; row < 3; row++) {
    water.push([])
    for (let f = 0; f < 4; f++) water[row].push(latticeTile(imgs.ironhold_tide, () => [f * 64, row * 32]))
  }
  const patternCtx = canvasOf(1, 1).getContext('2d')
  const patterns = {}
  for (const [k, cv] of Object.entries(tilesets)) patterns[k] = patternCtx.createPattern(cv, 'repeat')
  const waterPatterns = water.map((row) => row.map((cv) => patternCtx.createPattern(cv, 'repeat')))
  // Pre-composite the 4-layer bay water shimmer once per animation frame (f = 0..3)
  // so drawWater paints the visible bay in a single fillRect instead of 4 full-viewport passes.
  const bayPatterns = [0, 1, 2, 3].map((f) => {
    const cv = canvasOf(256, 128)
    const bc = cv.getContext('2d')
    bc.fillStyle = '#102131'
    bc.fillRect(0, 0, 256, 128)
    bc.drawImage(water[2][f], 0, 0)
    bc.fillStyle = '#10213166'
    bc.fillRect(0, 0, 256, 128)
    bc.globalAlpha = 0.3
    bc.drawImage(water[2][(f + 2) % 4], 0, 0)
    bc.globalAlpha = 1
    return patternCtx.createPattern(cv, 'repeat')
  })

  // ------------------------------------------------------------------ ground
  // Precompute ground geometry once (a few KB of JS arrays) and paint 512x512 tiles lazily on
  // first view. Empty pure-sea tiles are discarded and cached as null so they hold 0 bytes.
  const rectOverlap = (ax0, ay0, ax1, ay1, bx0, by0, bx1, by1) =>
    ax1 > bx0 && ax0 < bx1 && ay1 > by0 && ay0 < by1
  const boundsOf = (pts, pad = 0) => {
    let x0 = Infinity,
      y0 = Infinity,
      x1 = -Infinity,
      y1 = -Infinity
    for (const q of pts) {
      if (q.x < x0) x0 = q.x
      if (q.y < y0) y0 = q.y
      if (q.x > x1) x1 = q.x
      if (q.y > y1) y1 = q.y
    }
    return { x0: x0 - pad, y0: y0 - pad, x1: x1 + pad, y1: y1 + pad }
  }
  function fillPoly(g, pts, pattern) {
    g.save()
    polyPath(g, pts)
    g.fillStyle = pattern
    g.fill()
    g.restore()
  }
  function quayFace(g, x0, x1, y, h = 38) {
    g.save()
    g.fillStyle = P.s[1]
    g.fillRect(x0, y, x1 - x0, h)
    for (let row = 0, yy = y; yy < y + h; row++) {
      const ch = row % 3 === 0 ? 13 : 12
      let x = x0 - ((row * 17) % 22)
      while (x < x1) {
        const w = 18 + (hash(row, x >> 3, 7) % 16)
        const t = hash(row, x >> 3, 9) % 4
        const bx = Math.max(x, x0)
        const bw = Math.min(x + w, x1) - bx
        if (bw > 2) {
          g.fillStyle = [P.s[2], P.s[3], P.s[2], P.s[3]][t]
          g.fillRect(bx, yy + 1, bw - 1, Math.min(ch, y + h - yy) - 1)
          g.fillStyle = P.s[4]
          g.fillRect(bx, yy + 1, bw - 1, 1)
          g.fillStyle = P.s[1]
          g.fillRect(bx, yy + Math.min(ch, y + h - yy) - 2, bw - 1, 1)
        }
        x += w
      }
      yy += ch
    }
    for (let x = x0; x < x1; x += 2) {
      for (let yy = y + 14; yy < y + h; yy += 2) {
        if (rnd(x, yy, 3) > ((yy - y - 14) / (h - 14)) * 1.1 + 0.2) {
          g.fillStyle = P.s[0]
          g.fillRect(x, yy, 1, 1)
        }
      }
    }
    for (let x = x0 + 6; x < x1; x += 22 + (hash(x, 1, 1) % 30)) {
      g.fillStyle = P.alg[1 + (hash(x, 2, 2) % 3)]
      g.fillRect(x, y + h - 8 + (hash(x, 3, 3) % 4), 3 + (hash(x, 4, 4) % 4), 2)
    }
    g.fillStyle = P.k
    g.fillRect(x0, y + h - 2, x1 - x0, 2)
    g.fillStyle = '#16142799'
    g.fillRect(x0, y, x1 - x0, 1)
    g.restore()
  }

  const paintCell = (g, a, b, name) => {
    const [sx, sy] = picks[name](((a % 8) + 8) % 8, ((b % 8) + 8) % 8)
    g.drawImage(sheet, sx, sy, 64, 32, a * 32, b * 16, 64, 32)
  }
  const cellKey = ([a, b]) => a * 8192 + b

  // Doubled causeway on the 2:1 diamond lattice
  const shelfCells = isoCells(-2162, -440, -330, 435,(x,y)=>x<-1205?Math.abs(y)<=144:customsLand(x,y,false,16))
  const roadCells = isoCells(-2062, -420, -330, 415,(x,y)=>x<-1205?Math.abs(y)<=96:customsLand(x,y,false,-7))
  const shelfSet = new Set(shelfCells.map(cellKey))
  const roadSet = new Set(roadCells.map(cellKey))
  const roadItems = roadCells.map(([a, b]) => {
    const sandy = (da, db) => {
      const k = (a + da) * 8192 + b + db
      return shelfSet.has(k) && !roadSet.has(k)
    }
    const mask = (sandy(1, -1) ? 1 : 0) | (sandy(1, 1) ? 2 : 0) | (sandy(-1, 1) ? 4 : 0) | (sandy(-1, -1) ? 8 : 0)
    return [a, b, mask]
  })
  // Front-facing edges of the actual coastal shelf. The existing
  // detailed diamond sprites remain untouched: below their top edge,
  // weathered seawall courses and timber pilings ground the causeway and
  // drydock in the water instead of making them look like floating tiles.
  const shelfFaces=[]
  for(const [a,b] of shelfCells){
    const x=32*a,y=16*b
    for(const [da,db,xl,yl,slope] of [[1,1,x+32,y+32,-.5],[-1,1,x,y+16,.5]]){
      if(shelfSet.has((a+da)*8192+b+db))continue
      const dock=xl>-910&&xl<-390&&yl>133
      const h=dock?23:12+hash(a,b,91)%6
      shelfFaces.push({xl,yl,slope,dock,h,x0:xl-3,x1:xl+35,y0:yl+Math.min(0,slope*32)-2,y1:yl+Math.max(0,slope*32)+h+5})
    }
  }
  const shores=[shelfCells.filter(([a])=>32*a+32<-660),shelfCells.filter(([a])=>32*a+32>-660)].map(cells=>{const poly=isoOutline(cells);return {poly,bounds:boundsOf(poly,18)}})

  // Harbour square (unchanged coordinates)
  const squareWest = isoCells(-352, -219, -300, 219)
  const squareRim = isoOutline(squareWest)
  const squareRimBounds = boundsOf(squareRim, 4)

  // The land of the harbour: the square, the ferry terrace and the lower yard are painted cell by cell on
  // the 2:1 lattice, so every shore is a run of diagonals and every quay wall follows it.
  const R_SQUARE = { x0: -320, y0: -235, x1: 220, y1: 235 }
  const R_TERRACE = { x0: 220, y0: -220, x1: 520, y1: 225 }
  const inRect = (r, x, y) => x >= r.x0 && x < r.x1 && y >= r.y0 && y < r.y1
  const berth = isoCellsInside(SHIP_BERTH_WATER)
  const berthSet = new Set(berth.map(cellKey))
  const landKind = (cx, cy, a, b) => {
    if (berthSet.has(cellKey([a, b]))) return null
    if (inRect(R_SQUARE, cx, cy)) return 'slab'
    if (inRect(R_TERRACE, cx, cy) || (cx > 300 && cx < 420 && cy >= 225 && cy < 246)) return 'plank'
    if (pointInPolygon(cx, cy, HARBOUR_YARD_POLY)) return 'yard'
    return null
  }
  const landCells = { slab: [], plank: [], yard: [] }
  const landSet = new Set()
  for (const [a, b] of isoCells(-352, -700, 2520, 620)) {
    const kind = landKind(32 * a + 32, 16 * b + 16, a, b)
    if (!kind) continue
    landCells[kind].push([a, b])
    landSet.add(cellKey([a, b]))
  }
  const isLand = (a, b) => landSet.has(a * 8192 + b)
  const wallH = 36
  const isFerrySteps = (x) => x > 300 && x < 420
  const quaySegs = []
  for (const kind of ['slab', 'plank', 'yard']) {
    for (const [a, b] of landCells[kind]) {
      const x = 32 * a
      const y = 16 * b
      for (const [dx, dy, xl, yl, slope] of [
        [1, 1, x + 32, y + 32, -0.5],
        [-1, 1, x, y + 16, 0.5],
      ]) {
        if (isLand(a + dx, b + dy)) continue
        if (kind === 'plank' && isFerrySteps(xl + 16) && yl > 200) continue
        quaySegs.push({
          xl,
          yl,
          slope,
          x0: xl - 2,
          y0: yl + Math.min(0, slope * 32) - 2,
          x1: xl + 34,
          y1: yl + wallH + Math.max(0, slope * 32) + 2,
        })
      }
    }
  }
  const shoreEdgeSegs = []
  for (const [a, b] of Object.values(landCells).flat()) {
    const x = 32 * a
    const y = 16 * b
    const addEdge = (x0, y0, x1, y1, lit) => {
      shoreEdgeSegs.push({
        x0,
        y0,
        x1,
        y1,
        lit,
        bx0: Math.min(x0, x1) - 3,
        by0: Math.min(y0, y1) - 4,
        bx1: Math.max(x0, x1) + 3,
        by1: Math.max(y0, y1) + 5,
      })
    }
    if (!isLand(a + 1, b - 1)) addEdge(x + 32, y, x + 64, y + 16, true)
    if (!isLand(a - 1, b - 1)) addEdge(x, y + 16, x + 32, y, true)
    if (!isLand(a + 1, b + 1)) addEdge(x + 64, y + 16, x + 32, y + 32, false)
    if (!isLand(a - 1, b + 1)) addEdge(x + 32, y + 32, x, y + 16, false)
  }

  // Stone mooring bollards on the jetty beside the ship
  const bollards = [
    [40, -24],
    [135, -24],
    [215, -24],
  ].map(([u, v]) => [SHIP_ART.x - u + v, SHIP_ART.y - 0.5 * (u + v)])

  // Yard behind the sea-lock basin (shifted +512 east)
  const yardBehind = [
    { x: 2037, y: -620 },
    { x: 3200, y: -620 },
    { x: 3200, y: 40 },
    { x: 2920, y: 0 },
    { x: 2472, y: -224 },
    { x: 2024, y: 0 },
    { x: 2037, y: 40 },
  ]
  const yardBounds = boundsOf(yardBehind, 4)

  // Ramp to sea-lock entrance gate
  const ramp = (u0, u1, v0, v1) => [basinPoint(u0, v0), basinPoint(u1, v0), basinPoint(u1, v1), basinPoint(u0, v1)]
  const rv0 = BASIN_DOOR.v0 + 14
  const rv1 = BASIN_DOOR.v1 - 14
  const rampPts = ramp(-270, 4, rv0 - 4, rv1 + 4)
  const rampCurbs = [rv0 - 4, rv1 + 4].map((v) => [basinPoint(-270, v), basinPoint(4, v)])
  const rampBounds = boundsOf(rampPts, 16)

  // Sea-lock basin floor
  const floorPts = [
    basinPoint(0, 0),
    basinPoint(BASIN.size, 0),
    basinPoint(BASIN.size, BASIN.size),
    basinPoint(0, BASIN.size),
  ]
  const floorBounds = boundsOf(floorPts, 4)
  const floorShadows = [
    [basinPoint(0, 0), basinPoint(BASIN.size, 0), basinPoint(BASIN.size, 22), basinPoint(0, 22)],
    [basinPoint(0, 0), basinPoint(22, 0), basinPoint(22, BASIN.size), basinPoint(0, BASIN.size)],
  ]

  // Puddles on dry stone
  const pud = imgs.ironhold_puddle
  const puddles = pud
    ? [
        [-1560, 65, 1],
        [-1040, -45, 2],
        [-190, 150, 3],
        [-70, 40, 2],
        [60, -40, 0],
        [150, 160, 4],
        [-300, 110, 1],
        [330, 90, 3],
        [455, -130, 2],
        [630, 100, 4],
        [740, -165, 1],
        [1260, -210, 3],
        [1480, -340, 0],
        [1180, 495, 2],
        [1430, 330, 4],
        [1720, -20, 3],
        [2160, 70, 5],
      ]
    : []

  const groundTiles = new Map()
  let groundBytes = 0
  let groundPeakBytes = 0
  function groundStats() {
    let nonEmpty = 0
    let empty = 0
    for (const v of groundTiles.values()) {
      if (v) nonEmpty++
      else empty++
    }
    return {
      tileSize: GROUND_TILE,
      gridCols: GROUND_TILE_COLS,
      gridRows: GROUND_TILE_ROWS,
      totalSlots: GROUND_TILE_COLS * GROUND_TILE_ROWS,
      visited: groundTiles.size,
      nonEmpty,
      empty,
      bytes: groundBytes,
      mib: Number((groundBytes / (1024 * 1024)).toFixed(2)),
      peakBytes: groundPeakBytes,
      peakMiB: Number((groundPeakBytes / (1024 * 1024)).toFixed(2)),
    }
  }

  function paintGroundTile(col, row) {
    const tx = GROUND.x + col * GROUND_TILE
    const ty = GROUND.y + row * GROUND_TILE
    const tw = Math.min(GROUND_TILE, GROUND.x + GROUND.w - tx)
    const th = Math.min(GROUND_TILE, GROUND.y + GROUND.h - ty)
    const vx0 = tx
    const vy0 = ty
    const vx1 = tx + tw
    const vy1 = ty + th
    let cv = null
    let g = null
    const ensure = () => {
      if (!g) {
        cv = canvasOf(tw, th)
        g = cv.getContext('2d')
        g.imageSmoothingEnabled = false
        g.translate(-tx, -ty)
      }
      return g
    }
    const cellHits = (a, b) => rectOverlap(a * 32, b * 16, a * 32 + 64, b * 16 + 32, vx0, vy0, vx1, vy1)
    const boxHits = (b) => rectOverlap(b.x0, b.y0, b.x1, b.y1, vx0, vy0, vx1, vy1)

    for(const face of shelfFaces){
      if(!rectOverlap(face.x0,face.y0,face.x1,face.y1,vx0,vy0,vx1,vy1))continue
      const ctx=ensure(),{xl,yl,slope,dock,h}=face
      ctx.save()
      ctx.translate(0,yl-slope*xl)
      ctx.transform(1,slope,0,1,0,0)
      // The front face sits below the walkable rock/planks. Keep the
      // waterline dark so no additional passable surface is implied.
      ctx.fillStyle=dock?'#211c26':'#172331'
      ctx.fillRect(xl,0,32,h)
      if(dock){
        ctx.fillStyle='#4b3a35';ctx.fillRect(xl,0,32,7)
        ctx.fillStyle='#72523d';ctx.fillRect(xl,0,32,2)
        for(let i=0;i<3;i++){
          const x=xl+3+i*11
          ctx.fillStyle='#332b30';ctx.fillRect(x,5,7,h-5)
          ctx.fillStyle='#705946';ctx.fillRect(x,5,2,h-8)
          ctx.fillStyle='#152631';ctx.fillRect(x,h-4,7,4)
          ctx.fillStyle='#a48767';ctx.fillRect(x+2,7,2,1)
        }
      }else{
        for(let j=0;j<2;j++){
          const y=1+j*7,hh=Math.min(6,h-y-2)
          if(hh<1)continue
          for(let x=xl-(j?5:0);x<xl+32;x+=11){
            const a=Math.max(x,xl),z=Math.min(x+10,xl+32)
            if(z<=a)continue
            const k=hash(x,yl,j)%4
            ctx.fillStyle=['#3b4246','#424b4e','#4a4947','#343d43'][k]
            ctx.fillRect(a,y,z-a,hh)
            ctx.fillStyle='#77736a';ctx.fillRect(a,y,z-a,1)
            if(k===2&&hh>3){ctx.fillStyle='#3b514b';ctx.fillRect(a+1,y+hh-2,Math.max(1,z-a-3),1)}
          }
        }
      }
      ctx.fillStyle='#101f2c80';ctx.fillRect(xl,h-2,32,2)
      ctx.restore()
    }
    for (const [a, b] of shelfCells) {
      if (cellHits(a, b)) paintCell(ensure(), a, b, 'sand')
    }
    for (const [a, b, mask] of roadItems) {
      if (!cellHits(a, b)) continue
      const ctx = ensure()
      const x=32*a+32,y=16*b+16
      if(x>-1205&&y<-145) paintCell(ctx,a,b,'slab')
      else if(x>-865&&y>125) paintCell(ctx,a,b,'plank')
      else if (mask === 0) paintCell(ctx, a, b, 'cobble')
      else {
        const i = mask - 1
        ctx.drawImage(sheet, (i % 8) * 64, (4 + (i >> 3)) * 32, 64, 32, a * 32, b * 16, 64, 32)
      }
    }
    for(const {poly:shore,bounds} of shores) if (boxHits(bounds)) {
      const ctx = ensure()
      ctx.save()
      polyPath(ctx, shore)
      ctx.clip()
      ctx.lineJoin = 'miter'
      ctx.lineWidth = 18
      ctx.strokeStyle = '#0e1c2c55'
      polyPath(ctx, shore)
      ctx.stroke()
      ctx.lineWidth = 8
      ctx.strokeStyle = '#25506877'
      polyPath(ctx, shore)
      ctx.stroke()
      ctx.restore()
      ctx.lineWidth = 2
      ctx.strokeStyle = '#93c6c9aa'
      polyPath(ctx, shore)
      ctx.stroke()
      ctx.save()
      ctx.lineWidth = 1
      ctx.strokeStyle = '#d4efec55'
      ctx.translate(0, -1)
      polyPath(ctx, shore)
      ctx.stroke()
      ctx.restore()
    }
    for (const [a, b] of squareWest) {
      if (cellHits(a, b)) paintCell(ensure(), a, b, 'slab')
    }
    if (boxHits(squareRimBounds)) {
      const ctx = ensure()
      ctx.save()
      polyPath(ctx, squareRim)
      ctx.strokeStyle = P.k
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }
    for (const q of quaySegs) {
      if (!rectOverlap(q.x0, q.y0, q.x1, q.y1, vx0, vy0, vx1, vy1)) continue
      const ctx = ensure()
      ctx.save()
      ctx.translate(0, q.yl - q.slope * q.xl)
      ctx.transform(1, q.slope, 0, 1, 0, 0)
      quayFace(ctx, q.xl, q.xl + 32, 0, wallH)
      ctx.restore()
    }
    for (const kind of ['slab', 'plank', 'yard']) {
      for (const [a, b] of landCells[kind]) {
        if (cellHits(a, b)) paintCell(ensure(), a, b, kind)
      }
    }
    let edgeCtx = null
    for (const e of shoreEdgeSegs) {
      if (!rectOverlap(e.bx0, e.by0, e.bx1, e.by1, vx0, vy0, vx1, vy1)) continue
      if (!edgeCtx) {
        edgeCtx = ensure()
        edgeCtx.save()
        edgeCtx.lineCap = 'square'
      }
      edgeCtx.strokeStyle = P.k
      edgeCtx.lineWidth = 2
      edgeCtx.beginPath()
      edgeCtx.moveTo(e.x0, e.y0 - 1)
      edgeCtx.lineTo(e.x1, e.y1 - 1)
      edgeCtx.stroke()
      if (e.lit) {
        edgeCtx.strokeStyle = P.s[5]
        edgeCtx.lineWidth = 1
        edgeCtx.beginPath()
        edgeCtx.moveTo(e.x0, e.y0 + 1)
        edgeCtx.lineTo(e.x1, e.y1 + 1)
        edgeCtx.stroke()
        edgeCtx.strokeStyle = '#6a809688'
        edgeCtx.beginPath()
        edgeCtx.moveTo(e.x0, e.y0 + 2)
        edgeCtx.lineTo(e.x1, e.y1 + 2)
        edgeCtx.stroke()
      }
    }
    if (edgeCtx) edgeCtx.restore()

    if (rectOverlap(310, 194, 412, 266, vx0, vy0, vx1, vy1)) {
      const ctx = ensure()
      for (let s = 0; s < 4; s++) {
        const y = 225 + s * 9
        ctx.fillStyle = P.t[1]
        ctx.fillRect(316, y, 88, 10)
        ctx.fillStyle = s % 2 ? P.t[3] : P.t[4]
        ctx.fillRect(317, y, 86, 6)
        ctx.fillStyle = P.t[5]
        ctx.fillRect(317, y, 86, 1)
        ctx.fillStyle = P.t[0]
        ctx.fillRect(317, y + 6, 86, 3)
      }
      for (const x of [316, 404]) {
        ctx.fillStyle = P.k
        ctx.fillRect(x - 3, 196, 7, 52)
        ctx.fillStyle = P.t[3]
        ctx.fillRect(x - 2, 196, 5, 50)
        ctx.fillStyle = P.t[5]
        ctx.fillRect(x - 2, 196, 1, 50)
        ctx.fillStyle = P.i[3]
        ctx.fillRect(x - 3, 200, 7, 2)
      }
    }
    for (const [bx, by] of bollards) {
      if (!rectOverlap(bx - 6, by - 11, bx + 6, by + 3, vx0, vy0, vx1, vy1)) continue
      const ctx = ensure()
      ctx.fillStyle = P.k
      ctx.fillRect(bx - 5, by - 10, 10, 12)
      ctx.fillStyle = P.i[3]
      ctx.fillRect(bx - 4, by - 9, 8, 9)
      ctx.fillStyle = P.i[5]
      ctx.fillRect(bx - 4, by - 9, 3, 2)
    }
    if (boxHits(yardBounds)) {
      const ctx = ensure()
      fillPoly(ctx, yardBehind, patterns.yard)
      ctx.save()
      ctx.beginPath()
      ctx.moveTo(3200, 40)
      for (const q of [yardBehind[3], yardBehind[4], yardBehind[5], yardBehind[6]]) ctx.lineTo(q.x, q.y)
      ctx.strokeStyle = P.k
      ctx.lineWidth = 2
      ctx.stroke()
      ctx.restore()
    }
    if (boxHits(rampBounds)) {
      const ctx = ensure()
      fillPoly(ctx, rampPts, patterns.slab)
      for (const [a, b] of rampCurbs) {
        ctx.save()
        ctx.lineCap = 'butt'
        ctx.strokeStyle = P.k
        ctx.lineWidth = 7
        ctx.beginPath()
        ctx.moveTo(a.x, a.y - 5)
        ctx.lineTo(b.x, b.y - 5)
        ctx.stroke()
        ctx.strokeStyle = P.s[3]
        ctx.lineWidth = 5
        ctx.beginPath()
        ctx.moveTo(a.x, a.y - 5)
        ctx.lineTo(b.x, b.y - 5)
        ctx.stroke()
        ctx.strokeStyle = P.s[5]
        ctx.lineWidth = 1
        ctx.beginPath()
        ctx.moveTo(a.x, a.y - 7)
        ctx.lineTo(b.x, b.y - 7)
        ctx.stroke()
        ctx.restore()
      }
    }
    if (boxHits(floorBounds)) {
      const ctx = ensure()
      fillPoly(ctx, floorPts, patterns.yard)
      ctx.save()
      polyPath(ctx, floorPts)
      ctx.clip()
      for (const [a, b, c2, d2] of floorShadows) {
        ctx.fillStyle = '#16142755'
        ctx.beginPath()
        ctx.moveTo(a.x, a.y)
        ctx.lineTo(b.x, b.y)
        ctx.lineTo(c2.x, c2.y)
        ctx.lineTo(d2.x, d2.y)
        ctx.closePath()
        ctx.fill()
      }
      ctx.restore()
    }
    for (const [x, y, k] of puddles) {
      if (!rectOverlap(x - 56, y - 30, x + 56, y + 26, vx0, vy0, vx1, vy1)) continue
      ensure().drawImage(pud, k * 112, 0, 112, 56, x - 56, y - 30, 112, 56)
    }

    if (!cv) return null
    // Discard pure sea-margin tiles whose bounding box overlapped a polygon without painting pixels.
    const data = new Uint32Array(g.getImageData(0, 0, tw, th).data.buffer)
    let hasPixel = false
    for (let i = 0; i < data.length; i++) {
      if (data[i] !== 0) {
        hasPixel = true
        break
      }
    }
    if (!hasPixel) {
      cv.width = cv.height = 0
      return null
    }
    groundBytes += tw * th * 4
    if (groundBytes > groundPeakBytes) groundPeakBytes = groundBytes
    return cv
  }
  function getGroundTile(col, row) {
    const key = row * GROUND_TILE_COLS + col
    if (groundTiles.has(key)) return groundTiles.get(key)
    const cv = paintGroundTile(col, row)
    groundTiles.set(key, cv)
    return cv
  }

  // ----------------------------------------------------------- static lights
  const lights = []
  const addLight = (x, y, r, col = '#ff913b') => lights.push([x, y, r, col])
  for (const b of BUILDINGS) {
    for (const [lx, ly, r] of LIGHTS_BY_CELL[b.cell]) {
      addLight(b.x - BUILDING_CELL.ax + lx, b.y - BUILDING_CELL.ay + ly, r)
    }
  }
  for (const xw of [40, 110, 180, 250, 320]) {
    addLight(MEMORIAL_WALL.x - xw, MEMORIAL_WALL.y - xw / 2 - 26, 52, '#ffc46a')
  }
  const lamps = [
    [-1680, -82],
    [-1350, -90],
    [-900, 80],
    [-340, -70],
    [-120, 70],
    [205, 52],
    [470, 30],
    [590, -70],
    [705, -220],
    [1220, 90],
    [1640, 70],
    [1940, -80],
  ]
  for (const [x, y] of lamps) addLight(x, y - 84, 83)
  addLight(LOCK_TOWER.x - TOWER.ax + 47, LOCK_TOWER.y - TOWER.ay + 221, 60)

  // ---------------------------------------------------- placeholder helpers
  // Only the indicator of a winch: gold while idle, cyan filling while wound, a dot when done.
  function drawWinchRing(c, w, progress, done, time) {
    const { x, y, hold } = w
    const frac = Math.min(1, progress / hold)
    c.save()
    if (done) {
      c.fillStyle = '#56d0f0'
      c.fillRect(x - 2, y - 46, 4, 4)
    } else {
      c.strokeStyle = '#ffda8866'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(x, y, 28, 12, 0, 0, TAU)
      c.stroke()
      if (frac > 0) {
        c.strokeStyle = '#aaf4ff'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(x, y, 28, 12, 0, -Math.PI / 2, TAU * frac - Math.PI / 2)
        c.stroke()
      } else {
        c.globalAlpha = 0.45 + 0.25 * Math.sin(time * 4)
        c.fillStyle = '#ffda88'
        c.fillRect(x - 2, y - 52, 4, 4)
      }
    }
    c.restore()
  }

  function drawWinch(c, w, progress, done, time, ringOnly = false) {
    const { x, y, hold } = w
    if (ringOnly) return drawWinchRing(c, w, progress, done, time)
    // Base pad & iron capstan
    c.fillStyle = '#16142777'
    c.beginPath()
    c.ellipse(x, y + 2, 20, 8, 0, 0, TAU)
    c.fill()
    c.fillStyle = P.k
    c.fillRect(x - 13, y - 24, 26, 26)
    c.fillStyle = done ? P.s[4] : P.t[3]
    c.fillRect(x - 11, y - 22, 22, 22)
    c.fillStyle = done ? P.s[5] : P.t[5]
    c.fillRect(x - 11, y - 22, 22, 3)
    // Iron drum + crank bar
    c.fillStyle = P.i[2]
    c.fillRect(x - 7, y - 34, 14, 18)
    c.fillStyle = P.i[4]
    c.fillRect(x - 5, y - 32, 4, 14)
    const ang = done ? 0 : progress * 8
    const bx = Math.cos(ang) * 14
    const by = Math.sin(ang) * 5
    c.strokeStyle = done ? P.bronze[2] : P.r[3]
    c.lineWidth = 3
    c.beginPath()
    c.moveTo(x - bx, y - 28 - by)
    c.lineTo(x + bx, y - 28 + by)
    c.stroke()
    // Indicator ring (gold while idle, cyan filling while wound, bronze dot when locked)
    const frac = Math.min(1, progress / hold)
    if (!done) {
      c.save()
      c.strokeStyle = '#ffda8866'
      c.lineWidth = 2
      c.beginPath()
      c.ellipse(x, y, 28, 12, 0, 0, TAU)
      c.stroke()
      if (frac > 0) {
        c.strokeStyle = '#aaf4ff'
        c.lineWidth = 4
        c.beginPath()
        c.ellipse(x, y, 28, 12, 0, -Math.PI / 2, TAU * frac - Math.PI / 2)
        c.stroke()
      } else {
        c.globalAlpha = 0.45 + 0.25 * Math.sin(time * 4)
        c.fillStyle = '#ffda88'
        c.fillRect(x - 2, y - 44, 4, 4)
      }
      c.restore()
    } else {
      c.fillStyle = '#56d0f0'
      c.fillRect(x - 2, y - 38, 4, 4)
    }
  }

  // ----------------------------------------------------------------- sprites
  const fade = new Map()
  const droppedAt = new Map()
  const fadeFor = (id, behind, dt) => {
    const target = behind ? 0.42 : 1
    const cur = fade.get(id) ?? 1
    const next = cur + (target - cur) * Math.min(1, dt * 12)
    fade.set(id, next)
    return next
  }

  function pushStrips(list, view, im, sx, sy, sw, sh, dx, dy, keyAt, alpha = 1, glow = null) {
    if (!im) return
    if (dx > view.right || dx + sw < view.left || dy > view.bottom || dy + sh < view.top) return
    for (let i = 0; i < sw; i += STRIP) {
      const w = Math.min(STRIP, sw - i)
      if (dx + i + w < view.left - 2 || dx + i > view.right + 2) continue
      const cx = dx + i + w / 2
      list.push({
        y: keyAt(cx),
        draw(c) {
          if (alpha !== 1) c.globalAlpha = alpha
          c.drawImage(im, sx + i, sy, w, sh, dx + i, dy, w, sh)
          if (alpha !== 1) c.globalAlpha = 1
          if (glow) glow(c, i, w)
        },
      })
    }
  }
  function shadowOf(list, key, name, sx, sy, sw, sh, x, y, ax, ay, k = 1) {
    const sil = shade[name]
    if (!sil) return
    list.push({
      y: key,
      shadow: true,
      draw(c) {
        c.save()
        c.translate(x, y)
        c.transform(1, 0, -0.78 * k, -0.29 * k, 0, 0)
        c.globalAlpha = 0.24
        c.drawImage(sil, sx, sy, sw, sh, -ax, -ay, sw, sh)
        c.restore()
      },
    })
  }

  const buildingKey = (b) => (cx) => b.y - Math.abs(cx - b.x) / 2
  // Depth keys of the scale-up structures, from their ground footprints
  const keys = {
    toll: lowerKey(TOLL_FOOT, 34),
    loft: lowerKey(LOFT_FOOT, 44),
    ship: lowerKey(SHIP_HULL),
    sluice: lowerKey(SLUICE_FOOT),
    gantry: (cx) => CRANE_ART.y - Math.abs(cx - CRANE_ART.x) / 2,
  }
  const perchKeys = { 'toll-roof': keys.toll, 'warehouse-loft': keys.loft, 'east-ship': keys.ship, 'crane-gantry': keys.gantry }
  // Where someone standing on a perch goes in the depth sort: just after the structure under them, before
  // anything standing on the ground in front of it.
  const api = {
    now: 0,
    rodFx: null,
    perchSortY(a) {
      const k = perchKeys[a.perch]
      return k ? k(a.x) + 0.5 : a.y
    },
  }
  const crates = IRONHOLD_OBSTACLES.filter((o) => o.name === 'crate' || o.name === 'barrel')

  // --------------------------------------------------------------- the frame
  function collect(game, time, view, p, dt, extra = []) {
    const list = []
    if(view.left<-330&&view.right>-1225){
      list.push({y:-1000,draw(c){drawCustomsBridge(c,game.customsBridge)}})
      collectCustoms(game,list)
    }
    const bay = imgs.ironhold_buildings
    for (const b of BUILDINGS) {
      const dx = b.x - BUILDING_CELL.ax
      const dy = b.y - BUILDING_CELL.ay
      const x0 = b.cell * BUILDING_CELL.w
      const key = buildingKey(b)
      const behind = p.y < key(p.x) && key(p.x) - p.y < 190 && p.x > b.x - b.a - 4 && p.x < b.x + b.b + 4
      const alpha = fadeFor('b' + b.id, behind, dt)
      shadowOf(
        list,
        b.y - 400,
        'ironhold_buildings',
        x0,
        0,
        BUILDING_CELL.w,
        BUILDING_CELL.h,
        b.x,
        b.y,
        BUILDING_CELL.ax,
        BUILDING_CELL.ay,
      )
      pushStrips(list, view, bay, x0, 0, BUILDING_CELL.w, BUILDING_CELL.h, dx, dy, key, alpha)
      if (b.id === 'chalked' && imgs.narrative_chalk) {
        list.push({
          y: key(CHALKED_DOOR.x) + 1,
          draw(c) {
            c.drawImage(imgs.narrative_chalk, CHALKED_DOOR.x - 8 + 12, CHALKED_DOOR.y - 38, 16, 18)
          },
        })
      }
    }

    // Toll post: the gatehouse on the north bank, the barrier beam across the road, two winches
    {
      const gx = TOLL_ART.gatehouse.x - TOLL.ax
      const gy = TOLL_ART.gatehouse.y - TOLL.ay
      const key = keys.toll
      const behind = !p.perch && p.y < key(p.x) - 4 && key(p.x) - p.y < 150 && p.x > TOLL_ART.gatehouse.x - 130 && p.x < TOLL_ART.gatehouse.x + 70
      const alpha = fadeFor('toll', behind, dt)
      shadowOf(list, key(gx) - 600, 'ironhold_toll', 0, 0, TOLL.w, TOLL.h, TOLL_ART.gatehouse.x, TOLL_ART.gatehouse.y, TOLL.ax, TOLL.ay)
      pushStrips(list, view, imgs.ironhold_toll, 0, 0, TOLL.w, TOLL.h, gx, gy, key, alpha)
      // The beam: frames 0 (down, resting on the catch post) to 5 (standing up), by how far the winches are wound
      const boom = imgs.ironhold_toll_boom
      if (boom) {
        const total = TOLL_WINCHES.reduce((n, w) => n + Math.min(1, (game.winchProgress?.[w.id] ?? 0) / w.hold), 0) / TOLL_WINCHES.length
        const frame = game.tollBarrierOpen ? BOOM.frames - 1 : Math.min(BOOM.frames - 2, Math.floor(total * (BOOM.frames - 1)))
        const bx = TOLL_ART.northPost.x - BOOM.ax
        const by = TOLL_ART.northPost.y - BOOM.ay
        for (const part of [
          { y0: 0, y1: BOOM.split, key: TOLL_ART.northPost.y },
          { y0: BOOM.split, y1: BOOM.h, key: TOLL_ART.southPost.y },
        ]) {
          list.push({
            y: part.key,
            draw(c) {
              c.drawImage(boom, frame * BOOM.w, part.y0, BOOM.w, part.y1 - part.y0, bx, by + part.y0, BOOM.w, part.y1 - part.y0)
            },
          })
        }
      }
      for (const w of TOLL_WINCHES) {
        list.push({
          y: w.y,
          draw(c) {
            drawWinch(c, w, game.winchProgress?.[w.id] ?? 0, game.tollWinchesDone?.includes(w.id), time)
          },
        })
      }
    }

    // Warehouse loft with its west stair, and the sluice gate (D1)
    {
      const dx = WAREHOUSE_ART.loft.x - LOFT.ax
      const dy = WAREHOUSE_ART.loft.y - LOFT.ay
      const key = keys.loft
      const behind = !p.perch && p.y < key(p.x) - 4 && key(p.x) - p.y < 170 && p.x > WAREHOUSE_ART.loft.x - 270 && p.x < WAREHOUSE_ART.loft.x + 70
      const alpha = fadeFor('loft', behind, dt)
      shadowOf(list, key(dx) - 600, 'ironhold_loft', 0, 0, LOFT.w, LOFT.h, WAREHOUSE_ART.loft.x, WAREHOUSE_ART.loft.y, LOFT.ax, LOFT.ay)
      pushStrips(list, view, imgs.ironhold_loft, 0, 0, LOFT.w, LOFT.h, dx, dy, key, alpha)

      const sl = WAREHOUSE_ART.sluice
      const frame = game.warehouseSluiceDone
        ? 3 + (Math.floor(time * 4) % 2)
        : Math.min(2, Math.floor(((game.warehouseSluiceCharge ?? 0) / WAREHOUSE_SLUICE.chargeTime) * 3))
      pushStrips(list, view, imgs.ironhold_sluice_gate, frame * SLUICE.w, 0, SLUICE.w, SLUICE.h, sl.x - SLUICE.ax, sl.y - SLUICE.ay, keys.sluice, 1)
      if(game.stage==='chains' || game.warehouseSluiceDone) for(const latch of WAREHOUSE_LATCHES) {
        const cut=game.warehouseLatches?.includes(latch.id)
        const active=game.stage==='chains'&&!cut&&(latch.id==='inlet'||game.warehouseLatches?.includes('inlet'))
        list.push({y:latch.perch?key(latch.x)+1:latch.y,draw(c){drawSluiceLink(c,latch,cut);drawStopKey(c,latch,cut,active)}})
      }
    }

    // Memorial wall
    {
      const N = MEMORIAL_WALL
      const dx = N.x - WALL.ax
      const dy = N.y - WALL.ay
      const frame = Math.floor(time * 2.6) % 2
      const key = (cx) => N.y - Math.abs(cx - N.x) / 2
      const behind = p.y < key(p.x) - 2 && key(p.x) - p.y < 150 && p.x > N.x - N.length - 10 && p.x < N.x + 14
      const alpha = fadeFor('wall', behind, dt)
      shadowOf(list, N.y - 800, 'ironhold_wall', frame * WALL.frameW, 0, WALL.w, WALL.h, N.x, N.y, WALL.ax, WALL.ay)
      pushStrips(list, view, imgs.ironhold_wall, frame * WALL.frameW, 0, WALL.w, WALL.h, dx, dy, key, alpha)
    }

    // Lock tower
    {
      const T = LOCK_TOWER
      const dx = T.x - TOWER.ax
      const dy = T.y - TOWER.ay
      const key = (cx) => T.y - Math.abs(cx - T.x) / 2
      shadowOf(list, T.y - 900, 'ironhold_tower', 0, 0, TOWER.w, TOWER.h, T.x, T.y, TOWER.ax, TOWER.ay)
      pushStrips(list, view, imgs.ironhold_tower, 0, 0, TOWER.w, TOWER.h, dx, dy, key, 1)
    }

    // Crane gantry with its two stairs, and the two winches (D2)
    {
      const frame = game.craneMetal?.used ? 1 : 0
      const dx = CRANE_METAL.x - CRANE.chainX
      const dy = CRANE_METAL.y - CRANE.chainY
      const fx = dx + CRANE.fx
      const fy = dy + CRANE.fy
      const key = (cx) => fy - Math.abs(cx - fx) / 2
      const behind = p.y < key(p.x) - 2 && key(p.x) - p.y < 140 && p.x > dx + 160 && p.x < dx + 370 && !p.perch
      const alpha = fadeFor('crane', behind && p.y < fy - 20, dt)
      pushStrips(list, view, imgs.ironhold_gantry ?? imgs.ironhold_crane, frame * CRANE.w, 0, CRANE.w, CRANE.h, dx, dy, key, alpha)
      for (const w of CRANE_WINCHES) {
        const done=game.craneWinchesDone?.includes(w.id)
        const engaged=game.cranePull?.id===w.id
        list.push({
          y: Math.min(w.y,w.endY)-5,
          draw(c){
            // Trestle haulways have inset rows of iron guide marks rather than HUD meters.
            c.save()
            const dir=Math.sign(w.endY-w.y),taut=done||engaged
            for(let y=w.y+dir*15;dir*(w.endY-y)>7;y+=dir*13){
              c.fillStyle='#423439'
              c.fillRect(w.x-14,y-2,28,4)
              c.fillStyle='#88766a'
              c.fillRect(w.x-12,y-2,5,1)
              c.fillRect(w.x+7,y-2,5,1)
            }
            c.strokeStyle='#25232d';c.lineWidth=5;c.beginPath()
            c.moveTo(w.x,w.y-8)
            if(taut)c.lineTo(engaged?p.x:w.x,engaged?p.y-9:w.endY-6)
            else c.quadraticCurveTo(w.x+16,w.y+dir*19,w.x-8,w.y+dir*37)
            c.stroke()
            c.strokeStyle=done?'#bca78b':'#97724d';c.lineWidth=2;c.stroke()
            const y=w.endY
            c.fillStyle='#342832';c.fillRect(w.x-12,y-8,24,10)
            c.fillStyle='#88766a';c.fillRect(w.x-10,y-11,20,4)
            c.fillStyle='#b49a75';c.fillRect(w.x-6,y-16,5,11);c.fillRect(w.x+2,y-16,5,11)
            c.fillStyle=done?'#d4c6a1':'#c49865';c.fillRect(w.x-6,y-17,13,2)
            c.restore()
          },
        })
        list.push({
          y: w.y,
          draw(c) {
            drawWinch(c, w, game.winchProgress?.[w.id] ?? 0, done, time)
          },
        })
      }
    }

    // Moored ship at the east quay, its gangplank on a hinge, and the windlass that works it (D3)
    {
      const dx = SHIP_ART.x - MOORED.ax
      const dy = SHIP_ART.y - MOORED.ay
      const key = keys.ship
      const plank = GANGPLANK_WINCH
      const progress = Math.min(1, (game.winchProgress?.[plank.id] ?? 0) / plank.hold)
      const frame = game.gangplankDown ? 4 : Math.min(3, Math.floor(progress * 4))
      const behind = !p.perch && p.y < key(p.x) - 4 && key(p.x) - p.y < 190 && p.x > SHIP_ART.x - 290 && p.x < SHIP_ART.x + 40
      const alpha = fadeFor('ship', behind, dt)
      pushStrips(list, view, imgs.ironhold_moored, frame * MOORED.w, 0, MOORED.w, MOORED.h, dx, dy, key, alpha)
      // The windlass is in the sprite; the game only adds the ring that shows how far it is wound.
      list.push({
        y: plank.y + 8,
        draw(c) {
          drawWinch(c, plank, game.winchProgress?.[plank.id] ?? 0, !!game.gangplankDown, time, true)
        },
      })
    }

    // Sea-lock basin shell
    {
      const open = game.gateOpen ? 1 : 0
      const boss = game.enemies?.find((e) => e.lockkeeper)
      const sea = game.lockOpen ? 2 : boss && boss.phase >= 3 ? 1 : 0
      const T = basinPoint(0, 0)
      const dx = T.x - SHELL.tx
      const dy = T.y - SHELL.ty
      const key = (cx) => T.y + Math.abs(cx - T.x) / 2
      const flooded = game.chamberFlooded
      pushStrips(
        list,
        view,
        imgs.ironhold_lock,
        sea * SHELL.w,
        open * SHELL.h,
        SHELL.w,
        SHELL.h,
        dx,
        dy,
        key,
        1,
        flooded
          ? (c, i, w) => {
              const x = dx + i
              const cx = x + w / 2
              const base = T.y + Math.abs(cx - T.x) / 2
              c.fillStyle = '#255068a8'
              c.beginPath()
              c.moveTo(x, base - 12)
              c.lineTo(x + w, base - 12 + (cx < T.x ? -w / 2 : w / 2))
              c.lineTo(x + w, base + (cx < T.x ? -w / 2 : w / 2))
              c.lineTo(x, base)
              c.closePath()
              c.fill()
            }
          : null,
      )
    }

    // Hanging platforms in the basin
    if (game.stage === 'lock' || game.chamberFlooded) {
      for (const plat of game.lockPlatforms || []) {
        if (plat.dropped && !droppedAt.has(plat.id)) droppedAt.set(plat.id, time)
        if (!plat.dropped) droppedAt.delete(plat.id)
        const age = plat.dropped ? time - droppedAt.get(plat.id) : -1
        const frame = !plat.dropped ? 0 : age < 0.18 ? 1 : age < 0.7 ? 2 : 3
        list.push({
          y: plat.y,
          draw(c) {
            c.drawImage(
              imgs.ironhold_platform,
              frame * PLATFORM.w,
              0,
              PLATFORM.w,
              PLATFORM.h,
              plat.x - PLATFORM.ax,
              plat.y - PLATFORM.ay,
              PLATFORM.w,
              PLATFORM.h,
            )
          },
        })
      }
    }

    // Chains in the lower harbour. The east one hangs on the ship's deck, so it is lifted and sorted with the deck.
    for (const site of CHAIN_SITES) {
      const cut = game.chainsCut.includes(site.id)
      const onDeck = site.id === 'east' && SHIP_DECK
      const lift = onDeck ? SHIP_DECK.elevation : 0
      list.push({
        y: onDeck ? api.perchSortY({ perch: SHIP_DECK.id, x: site.x }) : site.y,
        draw(c) {
          c.drawImage(
            imgs.ironhold_chain,
            (cut ? 1 : 0) * CHAIN.w,
            0,
            CHAIN.w,
            CHAIN.h,
            site.x - CHAIN.ax,
            site.y - CHAIN.ay - lift,
            CHAIN.w,
            CHAIN.h,
          )
        },
      })
    }

    // Active Rodbearer iron rods: ironhold_rod_anim, row 0 waiting, row 1 a bolt lands, row 3 by the number of bolts drunk
    for (const rod of game.rods || []) {
      if (!rod?.active) continue
      const rim = imgs.ironhold_rod_anim
      const hitAt = api.rodFx?.get(rod.id)
      const age = hitAt == null ? 9 : (api.now ?? 0) - hitAt
      list.push({
        y: rod.y,
        draw(c) {
          c.save()
          // Subtle cyan pull ring on the ground
          c.strokeStyle = '#56d0f044'
          c.lineWidth = 2
          c.setLineDash([6, 6])
          c.beginPath()
          c.ellipse(rod.x, rod.y, rod.radius ?? 150, (rod.radius ?? 150) / 1.55, 0, 0, TAU)
          c.stroke()
          c.setLineDash([])
          if (rim) {
            let row = 0
            let f = Math.floor(time * 6) % 6
            if (age < 0.5) {
              row = 1
              f = Math.min(5, Math.floor(age * 12))
            } else if (rod.absorbed > 0) {
              row = 3
              f = Math.min(3, rod.absorbed)
            }
            c.drawImage(rim, f * ROD.w, row * ROD.h, ROD.w, ROD.h, Math.round(rod.x - ROD.ax), Math.round(rod.y - ROD.ay), ROD.w, ROD.h)
          }
          c.restore()
        },
      })
    }

    // Notice board
    list.push({
      y: NOTICE_BOARD.y,
      draw(c) {
        c.drawImage(imgs.ironhold_notice, NOTICE_BOARD.x - NOTICE.ax, NOTICE_BOARD.y - NOTICE.ay)
      },
    })

    // Loading court: the loose windlass handle is physically visible on its
    // rack, then travels on Kael's belt until fitted to the ship windlass.
    if(!game.gangplankDown){
      const {x,y}=QUAY_CRANK
      list.push({y:y+9,draw(c){
        c.fillStyle=P.t[1];c.fillRect(x-18,y-17,36,21)
        c.fillStyle=P.t[4];c.fillRect(x-16,y-20,32,6)
        c.fillStyle=P.t[2];c.fillRect(x-13,y-14,4,20);c.fillRect(x+9,y-14,4,20)
        if(!game.eastCrankTaken){
          c.fillStyle=P.i[4];c.fillRect(x-10,y-24,20,5)
          c.fillStyle=P.i[6];c.fillRect(x-12,y-27,5,11)
          c.fillStyle=P.bronze[2];c.fillRect(x+8,y-29,5,12)
          if(game.eastStoreCleared){
            c.fillStyle=P.bronze[3];c.fillRect(x-2,y-44,4,4)
          }
        }
      }})
      if(game.eastCrankTaken&&!p.perch){
        list.push({y:p.y+1,draw(c){
          c.fillStyle=P.i[1];c.fillRect(Math.round(p.x+8),Math.round(p.y-23),5,17)
          c.fillStyle=P.bronze[2];c.fillRect(Math.round(p.x+7),Math.round(p.y-24),11,4)
        }})
      }
    }

    // Crates and barrels
    for (const o of crates) {
      const im = o.name === 'crate' ? imgs.crate : imgs.barrel
      if (!im) continue
      list.push({
        y: o.y,
        draw(c) {
          c.fillStyle = '#16142755'
          c.beginPath()
          c.ellipse(o.x, o.y + 2, im.width * 0.46, 8, 0, 0, TAU)
          c.fill()
          c.drawImage(im, Math.round(o.x - im.width / 2), Math.round(o.y - im.height + (o.name === 'crate' ? 6 : 3)))
        },
      })
    }

    // Lamp posts
    for (const [x, y] of [
      [-1680, -82],
      [-1350, -90],
      [-900, 80],
      [-340, -70],
      [-120, 70],
      [205, 52],
      [470, 30],
      [590, -70],
      [705, -220],
      [1220, 90],
      [1640, 70],
      [1940, -80],
    ]) {
      if (!imgs.lamp) break
      list.push({
        y,
        draw(c) {
          c.fillStyle = '#16142755'
          c.beginPath()
          c.ellipse(x, y, 9, 4, 0, 0, TAU)
          c.fill()
          c.drawImage(imgs.lamp, x - imgs.lamp.width / 2, y - imgs.lamp.height + 5)
        },
      })
    }

    // Candle seller
    list.push({
      y: CANDLE_SELLER.y,
      draw(c) {
        c.fillStyle = '#16142766'
        c.beginPath()
        c.ellipse(CANDLE_SELLER.x, CANDLE_SELLER.y, 17, 6, 0, 0, TAU)
        c.fill()
        if (imgs.survivor) c.drawImage(imgs.survivor, CANDLE_SELLER.x - 27, CANDLE_SELLER.y - 49)
        for (const [dx, dy] of [
          [-24, 5],
          [-12, -1],
          [18, 6],
          [28, 0],
        ]) {
          const x = CANDLE_SELLER.x + dx
          const y = CANDLE_SELLER.y + dy
          c.fillStyle = '#161427'
          c.fillRect(x - 2, y - 8, 4, 9)
          c.fillStyle = '#e8dcc0'
          c.fillRect(x - 1, y - 7, 3, 7)
          const f = Math.floor(time * 7 + dx) % 3
          c.fillStyle = '#ffc46a'
          c.fillRect(x - 1, y - 11 - (f === 0 ? 1 : 0), 2, 3)
          c.fillStyle = '#fff6d0'
          c.fillRect(x, y - 10, 1, 1)
        }
      },
    })

    // Ilse at the ferry house
    if (game.stage !== 'boat' && imgs.ilse) {
      const face = p.x < ILSE_SPOT.x ? -1 : 1
      list.push({
        y: ILSE_SPOT.y,
        draw(c) {
          c.fillStyle = '#16142766'
          c.beginPath()
          c.ellipse(ILSE_SPOT.x, ILSE_SPOT.y, 18, 6, 0, 0, TAU)
          c.fill()
          c.save()
          c.translate(ILSE_SPOT.x, ILSE_SPOT.y)
          c.scale(face, 1)
          c.drawImage(imgs.ilse, (Math.floor(time * 5) % 8) * 144, 0, 144, 144, -72, -110, 144, 144)
          c.restore()
        },
      })
    }

    // Ferry boat
    {
      const frame = Math.floor(time * 2.4) % 4
      const by = BOAT_SPOT.y + (frame === 1 || frame === 2 ? 1 : 0)
      list.push({
        y: BOAT_SPOT.y,
        draw(c) {
          c.drawImage(
            imgs.ironhold_boat,
            frame * BOAT.w,
            0,
            BOAT.w,
            BOAT.h,
            BOAT_SPOT.x - BOAT.ax,
            by - BOAT.ay,
            BOAT.w,
            BOAT.h,
          )
        },
      })
      if (game.stage === 'boat') {
        const rowFrame = Math.floor(time * 5) % 8
        list.push({
          y: BOAT_SPOT.y + 1,
          draw(c) {
            const ix = BOAT_SPOT.x - 2
            if (imgs.ilse) c.drawImage(imgs.ilse, rowFrame * 144, 288, 144, 144, ix - 72, by - 110, 144, 144)
            if (imgs.kael) {
              c.save()
              c.beginPath()
              c.rect(BOAT_SPOT.x - 40, by - 160, 160, 132)
              c.clip()
              c.translate(BOAT_SPOT.x + 38, by + 12)
              c.drawImage(imgs.kael, (Math.floor(time * 7) % 8) * 144, 0, 144, 144, -72, -110, 144, 144)
              c.restore()
            }
          },
        })
      }
    }

    // King's ship far off
    {
      const frame = Math.floor(time * 2.2) % 2
      const dx = KING_SHIP.x - SHIP.ax
      const dy = KING_SHIP.y - SHIP.ay
      list.push({
        y: KING_SHIP.y - 300,
        draw(c) {
          c.drawImage(imgs.ironhold_ship, frame * SHIP.w, 0, SHIP.w, SHIP.h, dx, dy, SHIP.w, SHIP.h)
        },
      })
    }

    // Return sign at doubled causeway west end
    {
      const { x, y } = IRONHOLD_ENTRY
      list.push({
        y,
        draw(c) {
          c.fillStyle = '#150c2766'
          c.beginPath()
          c.ellipse(x, y, 22, 8, 0, 0, TAU)
          c.fill()
          c.fillStyle = '#4f302a'
          c.fillRect(x - 4, y - 54, 8, 56)
          c.fillStyle = '#7c5a45'
          c.fillRect(x - 24, y - 48, 48, 15)
          c.fillStyle = '#9a7656'
          c.fillRect(x - 22, y - 46, 44, 11)
          c.fillStyle = '#44302f'
          c.fillRect(x - 22, y - 36, 44, 1)
        },
      })
    }

    for (const e of extra) list.push(e)
    return list
  }

  // ---------------------------------------------------------------- the water
  const bodyLevel = (body) => (body.level <= 1 ? 0 : body.level - 1)
  // Solid ground rectangle strictly inside HARBOUR_YARD_POLY where bay water is never visible.
  const SOLID_HARBOUR = { x0: 800, y0: -544, x1: 1550, y1: 544 }
  function drawWater(c, game, time, view) {
    // Skip bay water entirely when the entire viewport lies inside opaque lower-harbour ground.
    if (
      view.left >= SOLID_HARBOUR.x0 &&
      view.right <= SOLID_HARBOUR.x1 &&
      view.top >= SOLID_HARBOUR.y0 &&
      view.bottom <= SOLID_HARBOUR.y1
    ) {
      return
    }
    const f = Math.floor(time * 5) % 4
    c.fillStyle = bayPatterns[f]
    c.fillRect(view.left - 4, view.top - 4, view.right - view.left + 8, view.bottom - view.top + 8)
  }
  function drawGround(c, view) {
    const { c0, c1, r0, r1 } = groundTileRange(view)
    for (let row = r0; row <= r1; row++) {
      for (let col = c0; col <= c1; col++) {
        const cv = getGroundTile(col, row)
        if (cv) c.drawImage(cv, GROUND.x + col * GROUND_TILE, GROUND.y + row * GROUND_TILE)
      }
    }
  }
  function drawTide(c, game, time, view) {
    if (!game.tide) return
    const f = Math.floor(time * 5) % 4
    for (const body of game.tide.activeBodies()) {
      const pts = body.points
      if (pts.length < 3) continue
      const row = Math.min(2, bodyLevel(body))
      const lift = body.id === 'lock-chamber' ? 12 : 0
      c.save()
      c.translate(0, -lift)
      polyPath(c, pts)
      c.fillStyle =
        body.id === 'lock-chamber' ? '#1b3a5088' : row === 2 ? '#14293d99' : row === 1 ? '#1b3a5070' : '#255068'
      c.fill()
      c.fillStyle = waterPatterns[row][f]
      c.fill()
      c.save()
      c.clip()
      c.lineWidth = 14
      c.strokeStyle = '#0e1c2c44'
      polyPath(c, pts)
      c.stroke()
      c.restore()
      c.lineWidth = 2
      c.strokeStyle = '#93c6c9aa'
      polyPath(c, pts)
      c.stroke()
      c.lineWidth = 1
      c.strokeStyle = '#d4efec55'
      c.translate(0, -1)
      polyPath(c, pts)
      c.stroke()
      c.restore()
    }
  }

  // Draws basin curbs, Crossbowman ground warning lines.
  function drawCurbs(c, game, view) {
    const B = BASIN.size
    const edgesList = [
      [basinPoint(0, B), basinPoint(B, B)],
      [basinPoint(B, 0), basinPoint(B, B)],
    ]
    for (const [a, b] of edgesList) {
      c.save()
      c.lineCap = 'butt'
      for (const [w, off, col] of [
        [16, 4, '#161427'],
        [14, 3, '#2a3449'],
        [11, 2, '#44546b'],
        [3, 9, '#93a9b8'],
      ]) {
        c.strokeStyle = col
        c.lineWidth = w
        c.beginPath()
        c.moveTo(a.x, a.y - off)
        c.lineTo(b.x, b.y - off)
        c.stroke()
      }
      c.restore()
    }

    // Crossbowman ground warning lines (0.7 s telegraph)
    for (const e of game.enemies || []) {
      const warn = e.warning
      if (warn?.kind !== 'line') continue
      const k = Math.min(1, Math.max(0, warn.progress ?? 0))
      c.save()
      c.strokeStyle = `rgba(255, 110, 60, ${0.35 + 0.55 * k})`
      c.lineWidth = 6
      c.beginPath()
      c.moveTo(warn.x, warn.y - 18)
      c.lineTo(warn.tx, warn.ty - 4)
      c.stroke()
      c.strokeStyle = k > 0.72 ? '#fff6c8' : '#ffd280'
      c.lineWidth = 2
      c.setLineDash([8, 6])
      c.beginPath()
      c.moveTo(warn.x, warn.y - 18)
      c.lineTo(warn.tx, warn.ty - 4)
      c.stroke()
      c.setLineDash([])
      c.restore()
    }
  }

  // ----------------------------------------------------------------- weather
  const drizzle = imgs.fx_drizzle
  function drawDrizzle(c, view, time, reduce, heavy) {
    if (!drizzle || reduce) return
    const f = Math.floor(time * 10) % 4
    const speed = heavy ? 300 : 210
    const ox = -((time * speed * 0.25) % 256)
    const oy = (time * speed) % 256
    c.save()
    c.globalAlpha = heavy ? 0.95 : 0.8
    const x0 = Math.floor((view.left - ox) / 256) * 256 + ox
    const y0 = Math.floor((view.top - oy) / 256) * 256 + oy
    for (let y = y0; y < view.bottom; y += 256) {
      for (let x = x0; x < view.right; x += 256) {
        c.drawImage(drizzle, f * 256, 0, 256, 256, Math.round(x), Math.round(y), 256, 256)
      }
    }
    for (let i = 0; i < 26; i++) {
      const cycle = time * 6 + i * 0.37
      const n = Math.floor(cycle)
      const phase = Math.floor((cycle - n) * 4)
      const x = view.left + rnd(i, n, 1) * (view.right - view.left)
      const y = view.top + 80 + rnd(i, n, 2) * (view.bottom - view.top - 80)
      c.drawImage(drizzle, phase * 16, 256, 16, 16, Math.round(x) - 8, Math.round(y) - 8, 16, 16)
    }
    c.restore()
  }

  return Object.assign(api, {
    groundStats,
    lights,
    collect,
    drawWater,
    drawGround,
    drawTide,
    drawCurbs,
    drawDrizzle,
    names: WALL_NAMES,
    FERRY_STEPS,
  })
}
