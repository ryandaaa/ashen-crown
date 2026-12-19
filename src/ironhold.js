// Chapter III: Ironhold — "The Ferryman's Price" (segments A to G).
// Map geometry, tide polygons, chains, platforms, enemies, stages, objectives,
// interactions and verbatim English dialogue from docs/CHAPTER_3.md.

import { Game } from './engine.js'
import { Tide, pointInPolygon } from './tide.js'
import { createNetter, createHookman, createSergeant } from './harbor.js'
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
export const IRONHOLD_ENTRY = { x: -1150, y: 0 }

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
// Landmarks & Layout
// ---------------------------------------------------------------------------

export const WALL_TITLE = "THE KING'S MARTYRS · THEY HELD THE WEST GATE"
// The memorial wall is one long face on the iso diagonal (art/ironhold.md, ironhold_wall).
// It runs up and to the left from its near end. The thirteen names stand in a single row,
// 28 px apart along the wall, so each one has its own spot on the ground in front of it.
export const MEMORIAL_WALL = { x: 190, y: -30, length: 380, pitch: 28 }
export const CHALKED_DOOR = { x: -333, y: -166 }
export const NOTICE_BOARD = { x: 80, y: 100 }
export const CANDLE_SELLER = { x: -48, y: -72 }
export const FERRY_HOUSE = { x: 352, y: -134 }
export const ILSE_SPOT = { x: 345, y: -68 }
export const FERRY_STEPS = { x: 360, y: 192 }
export const BOAT_SPOT = { x: 360, y: 268 }
export const KING_SHIP = { x: 155, y: 410 }
export const CRANE_BASE = { x: 860, y: 250 }
// The deck of the crane gantry (a parallelogram on the iso grid), for reference.
export const CRANE_GANTRY = Object.freeze([
  { x: 798, y: 163 },
  { x: 628, y: 78 },
  { x: 656, y: 64 },
  { x: 826, y: 149 },
])
export const LOCK_DOOR = Object.freeze({ x: 1642, y: -65 })
export const LOCK_CENTER = { x: 1960, y: 0 }
export const LOCK_TOWER = { x: 2384, y: -52 }
export const LOCK_WINCH = { x: 2340, y: 0 }
export const LOCK_GATE_X = 1525

// The sea-lock basin is a diamond on the iso grid. BASIN.x, BASIN.y is its top vertex, size is the
// length of both floor edges. u runs down and to the right, v down and to the left.
export const BASIN = Object.freeze({ x: 1960, y: -224, size: 448, wall: 44 })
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
// The entrance gate is a doorway in the NW wall (u = 0), 80 wide, centred 130 from the left vertex.
// A ramp leads to it from the lower harbour.
export const BASIN_DOOR = Object.freeze({ v0: BASIN.size - 130 - 40, v1: BASIN.size - 130 + 40 })
export function inBasinApproach(x, y, open = false) {
  const [u, v] = basinUV(x, y)
  return u >= -270 && u <= (open ? 24 : -14) && v >= BASIN_DOOR.v0 + 14 && v <= BASIN_DOOR.v1 - 14
}
export const basinPoint = (u, v) => ({ x: BASIN.x + u - v, y: BASIN.y + (u + v) / 2 })

// Houses and sheds. The foot is the front corner of the footprint, the same point as the sprite
// anchor. a and b are the lengths of the left and right faces. cell is the index in
// ironhold_buildings.png.
export const BUILDINGS = Object.freeze([
  { id: 'chalked', cell: 3, x: -300, y: -150, a: 66, b: 58 },
  { id: 'office', cell: 0, x: 120, y: 212, a: 104, b: 76 },
  { id: 'ferry', cell: 2, x: 352, y: -134, a: 80, b: 66 },
  { id: 'warehouse', cell: 1, x: 1150, y: -420, a: 124, b: 62 },
  { id: 'harbourhouse', cell: 3, x: 1440, y: -330, a: 66, b: 58 },
])
const footprint = (b) => ({
  name: 'building',
  x: b.x + (b.b - b.a) / 2,
  y: b.y - (b.a + b.b) / 4,
  rx: (b.a + b.b) * 0.3,
  ry: (b.a + b.b) * 0.15,
})

export const CHAIN_SITES = Object.freeze([
  { id: 'warehouse', label: 'Warehouse', x: 930, y: -335 },
  { id: 'crane', label: 'Crane yard', x: 1055, y: 315 },
  { id: 'east', label: 'East quay', x: 1435, y: -10 },
])

export const CRANE_METAL = Object.freeze({
  id: 'crane-chain',
  x: 860,
  y: 255,
  radius: 300,
  damage: 2,
  singleUse: true,
})

// Walkable polygons / zones forming Ironhold west -> east.
const rect = (x0, y0, x1, y1) => [
  { x: x0, y: y0 },
  { x: x1, y: y0 },
  { x: x1, y: y1 },
  { x: x0, y: y1 },
]

// Water bodies are made of whole lattice cells (see isoCells): rough blobs for puddles and the
// flooded harbour as a chamfered rectangle that is stepped along the 2:1 lines.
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

// The ground is a lattice of 64 x 32 diamonds. Cell (a, b), with a + b even, has its centre at
// (32a + 32, 16b + 16). Water and paving are made of whole cells, so their edges run along the
// 2:1 lines of the lattice and never cut a diamond.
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
// Whole cells that fit inside a polygon.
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
// A rough 2:1 blob of whole cells, for puddles.
export function isoBlobCells(cx, cy, rx, ry, seed) {
  return isoCells(cx - rx - 32, cy - ry - 16, cx + rx + 32, cy + ry + 16, (x, y, a, b) => {
    const k = ((x - cx) / rx) ** 2 + ((y - cy) / ry) ** 2
    return k < 1 + (cellHash(a, b, seed) - 0.5) * 0.7
  })
}
// The outline of a set of cells, clockwise on screen, with straight runs merged.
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
const puddle = (cx, cy, rx, ry, seed) => isoOutline(isoBlobCells(cx, cy, rx, ry, seed))

export const TIDE_LEVELS = Object.freeze({
  // Level 0: two separate puddles on the causeway so conduction stays inside one puddle.
  0: [
    { id: 'causeway-west', level: 0, points: puddle(-772, 0, 133, 66, 3) },
    { id: 'causeway-east', level: 0, points: puddle(-465, 0, 95, 48, 5) },
  ],
  // Level 1 (1st chain cut): lowest channel & edges of warehouse/crane yard.
  1: [{ id: 'harbor-low', level: 1, points: snap(chamfer(555, -108, 1495, 108, 54)) }],
  // Level 2 (2nd chain cut): spreads across most of the lower harbour floor.
  2: [{ id: 'harbor-mid', level: 2, points: snap(chamfer(530, -375, 1515, 375, 100)) }],
  // Level 3 (3rd chain cut): floods virtually the entire lower harbour basin.
  3: [{ id: 'harbor-high', level: 3, points: snap(chamfer(515, -470, 1525, 470, 130)) }],
})

// The floor of the sea-lock basin, floods in phase 2.
export const LOCK_CHAMBER_WATER = {
  id: 'lock-chamber',
  level: 0,
  points: [basinPoint(8, 8), basinPoint(440, 8), basinPoint(440, 440), basinPoint(8, 440)],
}

// The memorial wall as a chain of small blocks along its base line (a diagonal).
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

// Solid obstacles: crates, barrels, buildings, the memorial wall and the crane trestles.
export const IRONHOLD_OBSTACLES = [
  ...BUILDINGS.map(footprint),
  ...wallBlocks,
  // Warehouse narrow crate corridors
  { name: 'crate', x: 675, y: -395, rx: 32, ry: 22 },
  { name: 'crate', x: 675, y: -265, rx: 32, ry: 22 },
  { name: 'crate', x: 805, y: -395, rx: 32, ry: 22 },
  { name: 'crate', x: 805, y: -265, rx: 32, ry: 22 },
  { name: 'crate', x: 1030, y: -330, rx: 34, ry: 24 },
  // Crane yard props
  { name: 'crate', x: 640, y: 375, rx: 32, ry: 22 },
  { name: 'barrel', x: 700, y: 390, rx: 18, ry: 14 },
  // The two trestles of the crane gantry (the deck is high enough to walk under)
  { name: 'crane_post', x: 784, y: 252, rx: 22, ry: 14 },
  { name: 'crane_post', x: 640, y: 186, rx: 22, ry: 14 },
  // East quay crates
  { name: 'crate', x: 1210, y: -120, rx: 30, ry: 20 },
  { name: 'crate', x: 1285, y: 120, rx: 30, ry: 20 },
]

// 13 memorial plaques. x, y is where Kael stands to read each name: the ground in front of the name.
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

export function inIronholdWalkable(x, y, gateOpen = false) {
  // Causeway
  if (x >= -1230 && x <= -360 && y >= -112 && y <= 112) return true
  // Harbour square
  if (x >= -360 && x <= 220 && y >= -235 && y <= 235) return true
  // Ferry terrace + steps
  if (x >= 220 && x <= 520 && y >= -220 && y <= 225) return true
  // Lower harbour (warehouse, crane yard, east quay)
  if (x >= 520 && x <= LOCK_GATE_X && y >= -465 && y <= 465) return true
  // The ramp to the entrance gate of the sea-lock basin (the gate is shut until the chains are cut)
  if (inBasinApproach(x, y, gateOpen)) return true
  // The basin itself
  if (gateOpen && inBasin(x, y)) return true
  return false
}

export function ironholdBlocked(x, y, gateOpen = false) {
  if (!inIronholdWalkable(x, y, gateOpen)) return true
  for (const o of IRONHOLD_OBSTACLES) {
    if (Math.abs(x - o.x) < o.rx + 4 && Math.abs(y - o.y) < o.ry + 4) return true
  }
  return false
}

export const CHECKPOINTS = Object.freeze({
  causeway: [-1120, 0],
  wall: [-160, -70],
  ferry: [280, -30],
  chains: [540, 0],
  lock: [1585, 0],
  run: [2330, 0],
  boat: [360, 175],
  complete: [360, 175],
})

// ---------------------------------------------------------------------------
// IronholdGame
// ---------------------------------------------------------------------------

export class IronholdGame extends Game {
  constructor(stage = 'causeway', chainsCut = [], opts = {}) {
    const validStage = IRONHOLD_STAGES.includes(stage) ? stage : 'causeway'
    const validIds = new Set(CHAIN_SITES.map((c) => c.id))
    const initialChains = [...new Set((Array.isArray(chainsCut) ? chainsCut : []).filter((id) => validIds.has(id)))]

    const tide = new Tide({
      levels: TIDE_LEVELS,
      metals: [CRANE_METAL],
      chainsCut: initialChains.length,
    })

    super((x, y) => ironholdBlocked(x, y, this.gateOpen), () => true, {
      sky: 'baseline',
      tide,
    })

    this.ironhold = true
    this.finished = true
    this.wave = 3
    this.woodsStage = opts.woodsStage ?? 'complete'
    this.stage = validStage
    this.chainsCut = initialChains
    this.chainHp = Object.fromEntries(CHAIN_SITES.map((c) => [c.id, initialChains.includes(c.id) ? 0 : 3]))

    // Progression & one-shot story flags
    this.causewayPatrol1 = false
    this.causewayPatrol2 = false
    this.causewayHaltDone = validStage !== 'causeway'
    this.conductNoticed = false
    this.wallRead = new Set()
    this.varricFollowupDone = false
    this.candlesDone = false
    this.ferryHandsReady = false
    this.ferryDone = ['chains', 'lock', 'run', 'boat', 'complete'].includes(validStage)

    // Lower harbour encounters
    this.warehouseWave = 0
    this.craneSpawned = false
    this.craneFollowupSpawned = false
    this.eastSpawned = false
    this.sergeantIntroDone = false
    this.sergeantDefeatDone = false
    this.barkCooldown = 0
    this.barkIndex = 0

    // Sea-lock boss & chamber state
    this.chamberFlooded = false
    this.lockPlatforms = this._makePlatforms()
    this.lockkeeperSpawned = false
    this.lockkeeperDefeated = ['run', 'boat', 'complete'].includes(validStage)
    this.lockkeeperBody = null
    this.lockkeeperIntroDone = false
    this.lockkeeperPhase2Done = false
    this.lockkeeperDropDone = false
    this.lockOpen = ['run', 'boat', 'complete'].includes(validStage)

    // Run back across the flooded harbour
    this.runSpawned = false
    this.runShoutDone = false
    this.runKaelDone = false
    this.boatReady = validStage === 'boat'

    // Expose crane metal reference so we can trigger the follow-up wave when spent
    this.craneMetal = this.tide.metals.find((m) => m.id === CRANE_METAL.id) || null

    this.checkpoint()
  }

  _makePlatforms() {
    return [
      { id: 'platform-north', x: 1960, y: -115, chainX: 1960, chainY: -158, dropped: false },
      { id: 'platform-south', x: 1960, y: 115, chainX: 1960, chainY: 158, dropped: false },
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

  checkpoint() {
    const [x, y] = CHECKPOINTS[this.stage] ?? CHECKPOINTS.causeway
    this.player.x = x
    this.player.y = y
    this.player.hp = 100
    this.player.mana = 100
    this.player.netted = 0
    this.tide.setChainsCut(this.chainsCut.length)

    if (this.stage === 'causeway') {
      this.causewayPatrol1 = false
      this.causewayPatrol2 = false
    }
    if (this.stage === 'chains') {
      this.warehouseWave = 0
      this.craneSpawned = false
      this.craneFollowupSpawned = !!this.craneMetal?.used
      this.eastSpawned = false
    }
    if (this.stage === 'lock') {
      this.chamberFlooded = false
      this.lockPlatforms = this._makePlatforms()
      this.lockkeeperSpawned = false
      this.lockkeeperDefeated = false
      this.lockkeeperBody = null
      this.lockkeeperIntroDone = false
      this.lockkeeperPhase2Done = false
      this.lockkeeperDropDone = false
      this._removeChamberWater()
    }
    if (this.stage === 'run') {
      this.tide.setChainsCut(3)
      this.lockOpen = true
      this.runSpawned = false
      this.runShoutDone = false
      this.runKaelDone = false
      this._spawnRunGroups()
    }
  }

  _respawn(events) {
    super._respawn(events)
    this.checkpoint()
    Object.assign(events.at(-1), { x: this.player.x, y: this.player.y })
  }

  _addChamberWater() {
    if (this.chamberFlooded) return
    this.chamberFlooded = true
    this.tide.levels[0].push(LOCK_CHAMBER_WATER)
  }

  _removeChamberWater() {
    this.chamberFlooded = false
    this.tide.levels[0] = this.tide.levels[0].filter((b) => b.id !== LOCK_CHAMBER_WATER.id)
  }

  cutChain(id, events = []) {
    if (!CHAIN_SITES.some((c) => c.id === id)) return false
    if (this.chainsCut.includes(id)) return false
    this.chainsCut.push(id)
    this.chainHp[id] = 0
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

  _checkChainTargets(events) {
    // Check player melee / thunder / bolt / storm events against intact lock chains and platform chains.
    for (const ev of [...events]) {
      if (ev.type === 'slash' || ev.type === 'thunder' || ev.type === 'bolt' || ev.type === 'storm') {
        const isLightning = ev.type !== 'slash'
        const tx = ev.tx ?? ev.x
        const ty = ev.ty ?? ev.y
        const reach = ev.type === 'storm' ? this.weather.stormRadius : ev.type === 'thunder' ? 175 : ev.type === 'bolt' ? 180 : 88

        // Lock chains in lower harbour (only cuttable after Ilse starts the chains stage)
        if (this.stage === 'chains') {
          for (const site of CHAIN_SITES) {
            if (this.chainsCut.includes(site.id)) continue
            const d = Math.min(
              Math.hypot(site.x - ev.x, (site.y - ev.y) * ISO),
              Math.hypot(site.x - tx, (site.y - ty) * ISO),
            )
            if (d <= reach) this.hitChain(site.id, isLightning ? 3 : 1, isLightning, events)
          }
        }

        // Phase 2 platform chains inside sea-lock chamber (Q or E, and also R)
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

  _hitEnemy(e, damage, knock, dir, events, meta) {
    const m = this._meta(e)
    if (m.dead) return
    if (e.lockkeeper) {
      const passed = lockkeeperHit(this, e, damage, events, meta)
      if (!passed) return
      damage = passed
      knock = 0
      // Prevent a single heavy hit from skipping phase 2 (flood + platform + dialogue).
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

  _spawnRunGroups() {
    if (this.runSpawned) return
    this.runSpawned = true
    // Three groups of 4 loyalists; one group brings 1 Hookman.
    this._spawnPatrol([
      [1260, -70],
      [1310, 10],
      [1250, 75],
      [1350, -30],
    ])
    this._spawnPatrol([
      [920, -65],
      [980, 15],
      [940, 80],
      [1015, -25],
    ])
    const h = createHookman(960, 0)
    this.enemies.push(h)
    this._meta(h)
    this._spawnPatrol([
      [660, -55],
      [710, 20],
      [670, 75],
      [740, -25],
    ])
  }

  _spawnLockkeeperFight() {
    if (this.lockkeeperSpawned) return
    this.lockkeeperSpawned = true
    const boss = createLockkeeper(1960, 0, this.lockPlatforms)
    this.enemies.push(boss)
    this._meta(boss)
    // Two Netters on the walkways
    const n1 = createNetter(1800, -100)
    const n2 = createNetter(1800, 100)
    this.enemies.push(n1, n2)
    this._meta(n1)
    this._meta(n2)
  }

  _updateTriggers(events) {
    const p = this.player

    // Causeway (A)
    if (this.stage === 'causeway') {
      if (!this.causewayPatrol1 && p.x > -960) {
        this.causewayPatrol1 = true
        this._spawnPatrol([
          [-760, -28],
          [-720, 28],
          [-680, -8],
        ])
        if (!this.causewayHaltDone) {
          this.causewayHaltDone = true
          events.push({ type: 'dialogue', lines: DIALOGUE.causewayHalt })
        }
      }
      if (!this.causewayPatrol2 && p.x > -620) {
        this.causewayPatrol2 = true
        this._spawnPatrol([
          [-510, -22],
          [-470, 32],
          [-430, -8],
        ])
      }
      if (p.x > -340) {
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
      // D1: Warehouse (north)
      if (this.warehouseWave === 0 && p.x > 580 && p.y < -165) {
        this.warehouseWave = 1
        const w1 = this._spawnPatrol([
          [735, -340],
          [795, -330],
          [855, -335],
        ])
        for (const e of w1) e.warehouseWave = 1
        const n = createNetter(895, -285)
        n.warehouseWave = 1
        this.enemies.push(n)
        this._meta(n)
      } else if (
        this.warehouseWave === 1 &&
        !this.enemies.some((e) => e.warehouseWave === 1 && !this._meta(e).dead)
      ) {
        this.warehouseWave = 2
        this._spawnPatrol([
          [870, -345],
          [905, -295],
        ])
        const n = createNetter(960, -305)
        this.enemies.push(n)
        this._meta(n)
      }

      // D2: Crane yard (south)
      if (!this.craneSpawned && p.x > 580 && p.y > 105) {
        this.craneSpawned = true
        this._spawnPatrol([
          [755, 290],
          [815, 340],
          [925, 315],
          [975, 265],
        ])
        const h1 = createHookman(895, 215)
        const h2 = createHookman(975, 355)
        this.enemies.push(h1, h2)
        this._meta(h1)
        this._meta(h2)
      }
      // Follow-up wave when crane chain metal is spent
      if (this.craneMetal?.used && !this.craneFollowupSpawned && p.x > 580 && p.y > 105) {
        this.craneFollowupSpawned = true
        this._spawnPatrol([
          [735, 235],
          [810, 380],
          [1010, 290],
        ])
        events.push({ type: 'wave', amount: 1, x: CRANE_BASE.x, y: CRANE_BASE.y })
      }

      // D3: East quay
      if (!this.eastSpawned && p.x > 1105 && Math.abs(p.y) < 175) {
        this.eastSpawned = true
        const sgt = createSergeant(1360, 0)
        this.enemies.push(sgt)
        this._meta(sgt)
        this._spawnPatrol([
          [1300, -55],
          [1300, 55],
          [1395, 45],
        ])
        if (!this.sergeantIntroDone) {
          this.sergeantIntroDone = true
          events.push({ type: 'dialogue', lines: DIALOGUE.sergeantIntro })
        }
      }

      // Enter sea-lock chamber once all three chains are cut
      if (this.chainsCut.length >= 3 && inBasin(p.x, p.y, 10)) {
        this.stage = 'lock'
        events.push({ type: 'checkpoint', stage: 'lock' })
      }
    }

    // Sea-lock chamber (E)
    if (this.stage === 'lock' && !this.lockkeeperDefeated && !this.lockkeeperSpawned && p.x > 1650) {
      this._spawnLockkeeperFight()
      if (!this.lockkeeperIntroDone) {
        this.lockkeeperIntroDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.lockkeeperIntro })
      }
    }

    // Return run (F) — trigger only while moving back through the flooded lower harbour
    if (this.stage === 'run' && p.x > 520 && p.x < 1490) {
      if (!this.runShoutDone) {
        this.runShoutDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.runLoyalist })
      } else if (!this.runKaelDone && p.x < 1390) {
        this.runKaelDone = true
        events.push({ type: 'dialogue', lines: DIALOGUE.runKael })
      }
    }
  }

  step(dt, input) {
    const events = super.step(dt, input)
    if (events.some((e) => e.type === 'respawn')) return events

    // First water conduction notice (segment A)
    if (!this.conductNoticed && events.some((e) => e.type === 'conduct')) {
      this.conductNoticed = true
      events.push({ type: 'notice', text: 'Water carries the lightning.' })
    }

    // Guard Sergeant first third-cut parry line
    const thirdParry = events.find((e) => e.type === 'sergeantParry' && e.first)
    if (thirdParry) events.push({ type: 'dialogue', lines: DIALOGUE.sergeantParry })

    // Check melee/lightning strikes against chains and Lockkeeper platforms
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
    return events
  }

  takeAction(action, data) {
    switch (action) {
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
        this.player.x = BOAT_SPOT.x
        this.player.y = BOAT_SPOT.y
        break
      case 'finishBoat':
        this.stage = 'complete'
        this.player.x = FERRY_STEPS.x
        this.player.y = FERRY_STEPS.y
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

  if (g.enemies.length) return null

  // Memorial wall: 13 individual name plaques, each gets `F · Read the name`.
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

  // Lower harbour chain interact fallback (in addition to Q/E/R or 3 melee hits)
  if (g.stage === 'chains') {
    for (const site of CHAIN_SITES) {
      if (!g.chainsCut.includes(site.id) && near(p, site, 72)) {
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

export function ironholdObjective(g) {
  switch (g.stage) {
    case 'causeway':
      return ['Cross the causeway to Ironhold', { x: -340, y: 0 }]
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
        Math.hypot(g.player.x - a.x, (g.player.y - a.y) * ISO) <
        Math.hypot(g.player.x - b.x, (g.player.y - b.y) * ISO)
          ? a
          : b,
      )
      return [`Cut the three chains on the sea-lock · ${count}/3`, nearest]
    }
    case 'lock':
      if (g.lockkeeperDefeated) return ['Wind the lock open', LOCK_WINCH]
      return ['Defeat the Lockkeeper', g.enemies.find((e) => e.lockkeeper) || LOCK_CENTER]
    case 'run':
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
  if (x < -360) return 'Ironhold Causeway'
  if (x < 220) return 'Harbour Square'
  if (x < 520) return 'Ferry House'
  if (x < LOCK_GATE_X) return 'Lower Harbour'
  if (x < 2300) return 'Sea-Lock Chamber'
  return 'Lock Tower'
}
