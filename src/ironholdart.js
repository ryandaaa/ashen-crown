// Chapter 3 art: draws Ironhold from the sprites in art/ironhold.md.
//
// The ground is painted once into a canvas from the iso tile sheet (a 2:1 diamond lattice, so
// cobbles, planks and water all lie on the same grid as Emberfall's props). Everything that
// stands on the ground is cut into thin vertical strips and depth sorted with the actors, so
// Kael walks behind and in front of the diagonal wall, the crane and the houses correctly.
import {
  BASIN,
  BASIN_DOOR,
  BOAT_SPOT,
  BUILDINGS,
  CANDLE_SELLER,
  CHAIN_SITES,
  CHALKED_DOOR,
  CRANE_METAL,
  FERRY_STEPS,
  ILSE_SPOT,
  IRONHOLD_ENTRY,
  IRONHOLD_OBSTACLES,
  KING_SHIP,
  LOCK_TOWER,
  MEMORIAL_WALL,
  NOTICE_BOARD,
  WALL_NAMES,
  basinPoint,
  isoCells,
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
  alg: ['#1d2b2e', '#2d3a2a', '#44563a', '#5f7345', '#7e9358'],
}

// World rectangle covered by the pre-painted ground. Both offsets are multiples of the 256 x 128
// pattern period, so the lattice is the same on the ground canvas and on screen.
const GROUND = { x: -1536, y: -640, w: 4352, h: 1280 }

// Where each sprite sits. Every entry gives the cell in the sheet and the anchor in that cell.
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

export const PLATFORM_ELEVATION = PLATFORM.elev

function canvasOf(w, h) {
  const cv = document.createElement('canvas')
  cv.width = w
  cv.height = h
  return cv
}

// A 256 x 128 canvas holding a seamless run of diamonds, so a single fill paints the iso lattice.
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
  const water = [] // water[row][frame]: row 0 ankle, 1 knee, 2 waist
  for (let row = 0; row < 3; row++) {
    water.push([])
    for (let f = 0; f < 4; f++) water[row].push(latticeTile(imgs.ironhold_tide, () => [f * 64, row * 32]))
  }
  const patternCtx = canvasOf(1, 1).getContext('2d')
  const patterns = {}
  for (const [k, cv] of Object.entries(tilesets)) patterns[k] = patternCtx.createPattern(cv, 'repeat')
  const waterPatterns = water.map((row) => row.map((cv) => patternCtx.createPattern(cv, 'repeat')))

  // ------------------------------------------------------------------ ground
  const ground = canvasOf(GROUND.w, GROUND.h)
  const g = ground.getContext('2d')
  g.imageSmoothingEnabled = false
  g.translate(-GROUND.x, -GROUND.y)

  const rectPts = (x0, y0, x1, y1) => [
    { x: x0, y: y0 },
    { x: x1, y: y0 },
    { x: x1, y: y1 },
    { x: x0, y: y1 },
  ]
  function fillPoly(pts, pattern) {
    g.save()
    polyPath(g, pts)
    g.fillStyle = pattern
    g.fill()
    g.restore()
  }
  // A damp, shaded margin that makes a region read as a raised slab: lit lip on the north and west
  // edges, a shaded step on the south and east edges.
  function edges(x0, y0, x1, y1, { south = true, east = true, north = true, west = true } = {}) {
    g.save()
    g.lineWidth = 1
    if (north) {
      g.fillStyle = P.k
      g.fillRect(x0, y0 - 1, x1 - x0, 1)
      g.fillStyle = P.s[5]
      g.fillRect(x0, y0, x1 - x0, 1)
      g.fillStyle = '#6a809688'
      g.fillRect(x0, y0 + 1, x1 - x0, 1)
    }
    if (west) {
      g.fillStyle = P.k
      g.fillRect(x0 - 1, y0, 1, y1 - y0)
      g.fillStyle = P.s[5]
      g.fillRect(x0, y0, 1, y1 - y0)
    }
    if (east) {
      g.fillStyle = P.sh[0]
      g.fillRect(x1 - 1, y0, 1, y1 - y0)
      g.fillStyle = '#16142755'
      g.fillRect(x1 - 6, y0, 5, y1 - y0)
    }
    if (south) {
      g.fillStyle = '#16142744'
      g.fillRect(x0, y1 - 6, x1 - x0, 5)
      g.fillStyle = P.sh[0]
      g.fillRect(x0, y1 - 1, x1 - x0, 1)
    }
    g.restore()
  }
  // The quay face below a south edge: courses of blocks going down into the water.
  function quayFace(x0, x1, y, h = 38) {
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
    // the damp climbing from the water, slime, and a dark foot where it meets the bay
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

  // Whole diamonds drawn straight from the sheet, so an edge made of them follows the 2:1 lattice.
  const cellPaint = (cells, name) => {
    for (const [a, b] of cells) {
      const [sx, sy] = picks[name](((a % 8) + 8) % 8, ((b % 8) + 8) % 8)
      g.drawImage(sheet, sx, sy, 64, 32, a * 32, b * 16, 64, 32)
    }
  }
  const cellKey = ([a, b]) => a * 8192 + b

  // Causeway: a shelf of wet sand, the cobbled road on it. Where the road meets the sand each
  // diamond takes the edge tile for the sides that touch sand (sheet rows 4 and 5).
  const shelfCells = isoCells(-1298, -144, -330, 144)
  const roadCells = isoCells(-1198, -96, -330, 96)
  const shelfSet = new Set(shelfCells.map(cellKey))
  const roadSet = new Set(roadCells.map(cellKey))
  cellPaint(shelfCells, 'sand')
  for (const [a, b] of roadCells) {
    const sandy = (da, db) => {
      const k = (a + da) * 8192 + b + db
      return shelfSet.has(k) && !roadSet.has(k)
    }
    const mask = (sandy(1, -1) ? 1 : 0) | (sandy(1, 1) ? 2 : 0) | (sandy(-1, 1) ? 4 : 0) | (sandy(-1, -1) ? 8 : 0)
    if (mask === 0) {
      cellPaint([[a, b]], 'cobble')
    } else {
      const i = mask - 1
      g.drawImage(sheet, (i % 8) * 64, (4 + (i >> 3)) * 32, 64, 32, a * 32, b * 16, 64, 32)
    }
  }
  // The shore: the sand darkens as it goes under, and a foam line runs along the outline.
  {
    const shore = isoOutline(shelfCells)
    g.save()
    polyPath(g, shore)
    g.clip()
    g.lineJoin = 'miter'
    g.lineWidth = 18
    g.strokeStyle = '#0e1c2c55'
    polyPath(g, shore)
    g.stroke()
    g.lineWidth = 8
    g.strokeStyle = '#25506877'
    polyPath(g, shore)
    g.stroke()
    g.restore()
    g.lineWidth = 2
    g.strokeStyle = '#93c6c9aa'
    polyPath(g, shore)
    g.stroke()
    g.lineWidth = 1
    g.strokeStyle = '#d4efec55'
    g.translate(0, -1)
    polyPath(g, shore)
    g.stroke()
    g.translate(0, 1)
  }

  // Harbour square. Its west end is a column of whole diamonds, so it meets the causeway on the lattice.
  const squareWest = isoCells(-352, -219, -300, 219)
  cellPaint(squareWest, 'slab')
  {
    const rim = isoOutline(squareWest)
    g.save()
    polyPath(g, rim)
    g.strokeStyle = P.k
    g.lineWidth = 2
    g.stroke()
    g.restore()
  }
  fillPoly(rectPts(-320, -235, 220, 235), patterns.slab)
  edges(-320, -235, 220, 235, { east: false, west: false })
  quayFace(-320, 220, 235)

  // Ferry terrace, timber boards on a stone footing
  fillPoly(rectPts(220, -220, 520, 225), patterns.plank)
  edges(220, -220, 520, 225, { east: false, west: false })
  quayFace(220, 316, 225, 34)
  quayFace(404, 520, 225, 34)
  // the steps down to the boat
  for (let s = 0; s < 4; s++) {
    const y = 225 + s * 9
    g.fillStyle = P.t[1]
    g.fillRect(316, y, 88, 10)
    g.fillStyle = s % 2 ? P.t[3] : P.t[4]
    g.fillRect(317, y, 86, 6)
    g.fillStyle = P.t[5]
    g.fillRect(317, y, 86, 1)
    g.fillStyle = P.t[0]
    g.fillRect(317, y + 6, 86, 3)
  }
  for (const x of [316, 404]) {
    g.fillStyle = P.k
    g.fillRect(x - 3, 196, 7, 52)
    g.fillStyle = P.t[3]
    g.fillRect(x - 2, 196, 5, 50)
    g.fillStyle = P.t[5]
    g.fillRect(x - 2, 196, 1, 50)
    g.fillStyle = P.i[3]
    g.fillRect(x - 3, 200, 7, 2)
  }

  // Lower harbour yard, with a strip of quay behind the warehouses that is not walkable
  fillPoly(rectPts(520, -570, 1525, -465), patterns.yard)
  fillPoly(rectPts(520, -465, 1525, 465), patterns.yard)
  edges(520, -465, 1525, 465, { west: false })
  quayFace(520, 1525, 465)
  // the yard behind the basin walls (not walkable, closes the picture)
  const yardBehind = [
    { x: 1525, y: -520 },
    { x: 2700, y: -520 },
    { x: 2700, y: 40 },
    { x: 2408, y: 0 },
    { x: 1960, y: -224 },
    { x: 1512, y: 0 },
    { x: 1525, y: 40 },
  ]
  fillPoly(yardBehind, patterns.yard)
  g.save()
  polyPath(g, yardBehind)
  g.strokeStyle = P.k
  g.lineWidth = 2
  g.stroke()
  g.restore()
  // east edge of the harbour south of the basin
  g.fillStyle = P.sh[0]
  g.fillRect(1517, 40, 8, 425)

  // The ramp to the entrance gate: a stone way on the iso grid, lined by low parapets.
  const ramp = (u0, u1, v0, v1) => [basinPoint(u0, v0), basinPoint(u1, v0), basinPoint(u1, v1), basinPoint(u0, v1)]
  const rv0 = BASIN_DOOR.v0 + 14
  const rv1 = BASIN_DOOR.v1 - 14
  fillPoly(ramp(-270, 4, rv0 - 4, rv1 + 4), patterns.slab)
  for (const v of [rv0 - 4, rv1 + 4]) {
    const a = basinPoint(-270, v)
    const b = basinPoint(4, v)
    g.save()
    g.lineCap = 'butt'
    g.strokeStyle = P.k
    g.lineWidth = 7
    g.beginPath()
    g.moveTo(a.x, a.y - 5)
    g.lineTo(b.x, b.y - 5)
    g.stroke()
    g.strokeStyle = P.s[3]
    g.lineWidth = 5
    g.beginPath()
    g.moveTo(a.x, a.y - 5)
    g.lineTo(b.x, b.y - 5)
    g.stroke()
    g.strokeStyle = P.s[5]
    g.lineWidth = 1
    g.beginPath()
    g.moveTo(a.x, a.y - 7)
    g.lineTo(b.x, b.y - 7)
    g.stroke()
    g.restore()
  }

  // The basin floor: wet slabs on the iso diamond.
  const floorPts = [
    basinPoint(0, 0),
    basinPoint(BASIN.size, 0),
    basinPoint(BASIN.size, BASIN.size),
    basinPoint(0, BASIN.size),
  ]
  fillPoly(floorPts, patterns.yard)
  // the wet dark of the floor under the walls
  g.save()
  polyPath(g, floorPts)
  g.clip()
  for (const [a, b, c2, d2] of [
    [basinPoint(0, 0), basinPoint(BASIN.size, 0), basinPoint(BASIN.size, 22), basinPoint(0, 22)],
    [basinPoint(0, 0), basinPoint(22, 0), basinPoint(22, BASIN.size), basinPoint(0, BASIN.size)],
  ]) {
    g.fillStyle = '#16142755'
    g.beginPath()
    g.moveTo(a.x, a.y)
    g.lineTo(b.x, b.y)
    g.lineTo(c2.x, c2.y)
    g.lineTo(d2.x, d2.y)
    g.closePath()
    g.fill()
  }
  g.restore()

  // Puddles lying on the dry stone, on top of everything painted so far.
  const pud = imgs.ironhold_puddle
  if (pud) {
    for (const [x, y, k] of [
      [-190, 150, 3],
      [-70, 40, 2],
      [60, -40, 0],
      [150, 160, 4],
      [-300, 110, 1],
      [330, 90, 3],
      [455, -130, 2],
      [610, 95, 4],
      [720, -150, 1],
      [1180, 255, 3],
      [1330, -205, 0],
      [905, 405, 2],
      [1330, 330, 4],
      [1640, 70, 5],
    ])
      g.drawImage(pud, k * 112, 0, 112, 56, x - 56, y - 30, 112, 56)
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
    [-340, -70],
    [-120, 70],
    [205, 52],
    [470, 30],
    [575, -60],
    [1140, 80],
    [1480, -70],
  ]
  for (const [x, y] of lamps) addLight(x, y - 84, 83)
  // lantern on the tower window and on the ship
  addLight(LOCK_TOWER.x - TOWER.ax + 47, LOCK_TOWER.y - TOWER.ay + 221, 60)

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

  // Cuts a cell into strips and queues each with the depth of its ground line.
  function pushStrips(list, view, im, sx, sy, sw, sh, dx, dy, keyAt, alpha = 1, id = '', glow = null) {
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
  // A soft shadow thrown to the lower right, drawn once per sprite before its strips.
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
  const crates = IRONHOLD_OBSTACLES.filter((o) => o.name === 'crate' || o.name === 'barrel')

  // --------------------------------------------------------------- the frame
  // Returns the depth sorted list of everything static (and the dynamic props) for this frame.
  function collect(game, time, view, p, dt, extra = []) {
    const list = []
    const bay = imgs.ironhold_buildings
    // houses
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
      pushStrips(list, view, bay, x0, 0, BUILDING_CELL.w, BUILDING_CELL.h, dx, dy, key, alpha, b.id)
      if (b.id === 'chalked' && imgs.narrative_chalk) {
        // Mira's mark, centred on the lit left face beside the door (no prompt, no comment)
        list.push({
          y: key(CHALKED_DOOR.x) + 1,
          draw(c) {
            c.drawImage(imgs.narrative_chalk, CHALKED_DOOR.x - 8 + 12, CHALKED_DOOR.y - 38, 16, 18)
          },
        })
      }
    }
    // the memorial wall
    {
      const N = MEMORIAL_WALL
      const dx = N.x - WALL.ax
      const dy = N.y - WALL.ay
      const frame = Math.floor(time * 2.6) % 2
      const key = (cx) => N.y - Math.abs(cx - N.x) / 2
      const behind = p.y < key(p.x) - 2 && key(p.x) - p.y < 150 && p.x > N.x - N.length - 10 && p.x < N.x + 14
      const alpha = fadeFor('wall', behind, dt)
      shadowOf(list, N.y - 800, 'ironhold_wall', frame * WALL.frameW, 0, WALL.w, WALL.h, N.x, N.y, WALL.ax, WALL.ay)
      pushStrips(list, view, imgs.ironhold_wall, frame * WALL.frameW, 0, WALL.w, WALL.h, dx, dy, key, alpha, 'wall')
    }
    // the lock tower
    {
      const T = LOCK_TOWER
      const dx = T.x - TOWER.ax
      const dy = T.y - TOWER.ay
      const key = (cx) => T.y - Math.abs(cx - T.x) / 2
      shadowOf(list, T.y - 900, 'ironhold_tower', 0, 0, TOWER.w, TOWER.h, T.x, T.y, TOWER.ax, TOWER.ay)
      pushStrips(list, view, imgs.ironhold_tower, 0, 0, TOWER.w, TOWER.h, dx, dy, key, 1, 'tower')
    }
    // the crane
    {
      const frame = game.craneMetal?.used ? 1 : 0
      const dx = CRANE_METAL.x - CRANE.chainX
      const dy = CRANE_METAL.y - CRANE.chainY
      const fx = dx + CRANE.fx
      const fy = dy + CRANE.fy
      const key = (cx) => fy - Math.abs(cx - fx) / 2
      const behind = p.y < key(p.x) - 2 && key(p.x) - p.y < 140 && p.x > dx + 160 && p.x < dx + 370
      const alpha = fadeFor('crane', behind && p.y < fy - 20, dt)
      pushStrips(list, view, imgs.ironhold_crane, frame * CRANE.w, 0, CRANE.w, CRANE.h, dx, dy, key, alpha, 'crane')
    }
    // the basin shell: back walls with the two gates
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
        'shell',
        flooded
          ? (c, i, w) => {
              // the water laps the foot of the walls
              const x = dx + i
              const cx = x + w / 2
              const base = T.y + Math.abs(cx - T.x) / 2
              c.fillStyle = '#255068a8'
              c.beginPath()
              c.moveTo(x, base - 12 + 0)
              c.lineTo(x + w, base - 12 + (cx < T.x ? -w / 2 : w / 2))
              c.lineTo(x + w, base + (cx < T.x ? -w / 2 : w / 2))
              c.lineTo(x, base)
              c.closePath()
              c.fill()
            }
          : null,
      )
    }
    // hanging platforms in the basin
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
    // chains in the lower harbour
    for (const site of CHAIN_SITES) {
      const cut = game.chainsCut.includes(site.id)
      list.push({
        y: site.y,
        draw(c) {
          c.drawImage(
            imgs.ironhold_chain,
            (cut ? 1 : 0) * CHAIN.w,
            0,
            CHAIN.w,
            CHAIN.h,
            site.x - CHAIN.ax,
            site.y - CHAIN.ay,
            CHAIN.w,
            CHAIN.h,
          )
        },
      })
    }
    // notice board
    list.push({
      y: NOTICE_BOARD.y,
      draw(c) {
        c.drawImage(imgs.ironhold_notice, NOTICE_BOARD.x - NOTICE.ax, NOTICE_BOARD.y - NOTICE.ay)
      },
    })
    // crates and barrels, reusing the Emberfall sprites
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
    // lamp posts (the Emberfall lamp)
    for (const [x, y] of [
      [-340, -70],
      [-120, 70],
      [205, 52],
      [470, 30],
      [575, -60],
      [1140, 80],
      [1480, -70],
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
    // the candle seller, a hooded figure borrowed from the Emberfall courier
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
    // Ilse at the ferry house, facing Kael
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
    // the ferry boat, and Ilse with Kael in it for the last scene
    {
      const bob = [0, 1, 1, 0][Math.floor(time * 2.4) % 4]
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
            const iy = by - 0
            if (imgs.ilse) c.drawImage(imgs.ilse, rowFrame * 144, 288, 144, 144, ix - 72, iy - 110, 144, 144)
            if (imgs.kael) {
              c.save()
              c.beginPath()
              c.rect(BOAT_SPOT.x - 40, by - 160, 160, 160 + 6 - 34)
              c.clip()
              c.translate(BOAT_SPOT.x + 38, by + 12)
              c.drawImage(imgs.kael, (Math.floor(time * 7) % 8) * 144, 0, 144, 144, -72, -110, 144, 144)
              c.restore()
            }
          },
        })
        void bob
      }
    }
    // the king's ship, far off, three stern lanterns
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
    // return sign at the causeway end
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
  function drawWater(c, game, time, view) {
    const f = Math.floor(time * 5) % 4
    // the bay all around
    c.fillStyle = '#102131'
    c.fillRect(view.left - 4, view.top - 4, view.right - view.left + 8, view.bottom - view.top + 8)
    c.fillStyle = waterPatterns[2][f]
    c.fillRect(view.left - 4, view.top - 4, view.right - view.left + 8, view.bottom - view.top + 8)
    c.fillStyle = '#10213166'
    c.fillRect(view.left - 4, view.top - 4, view.right - view.left + 8, view.bottom - view.top + 8)
    c.fillStyle = waterPatterns[2][(f + 2) % 4]
    c.globalAlpha = 0.3
    c.fillRect(view.left - 4, view.top - 4, view.right - view.left + 8, view.bottom - view.top + 8)
    c.globalAlpha = 1
  }
  function drawGround(c, view) {
    const sx = Math.max(0, view.left - GROUND.x)
    const sy = Math.max(0, view.top - GROUND.y)
    const sw = Math.min(GROUND.w - sx, view.right - view.left + 2)
    const sh = Math.min(GROUND.h - sy, view.bottom - view.top + 2)
    if (sw <= 0 || sh <= 0) return
    c.drawImage(ground, sx, sy, sw, sh, sx + GROUND.x, sy + GROUND.y, sw, sh)
  }
  // Tide: iso water tiles clipped to each body, plus a foam lip and a dark inner rim.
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
      // darker water towards the edge, as it deepens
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
  // The low front curbs of the basin, drawn after the water and before anything that stands in it.
  function drawCurbs(c, game, view) {
    const B = BASIN.size
    const edgesList = [
      [basinPoint(0, B), basinPoint(B, B)], // SW edge along u
      [basinPoint(B, 0), basinPoint(B, B)], // SE edge along v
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
        c.moveTo(a.x, a.y - off + (w > 5 ? 0 : 0))
        c.lineTo(b.x, b.y - off)
        c.stroke()
      }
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
    // splashes on the ground, each one lives for four frames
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

  return {
    ground,
    lights,
    collect,
    drawWater,
    drawGround,
    drawTide,
    drawCurbs,
    drawDrizzle,
    names: WALL_NAMES,
    FERRY_STEPS,
  }
}
