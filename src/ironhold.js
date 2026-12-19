// Chapter III: Ironhold — "The Ferryman's Price" (segments A to G).
// Map geometry, tide polygons, chains, platforms, enemies, stages, objectives,
// interactions and verbatim English dialogue from docs/CHAPTER_3.md.

import { Game } from './engine.js'
import { Tide } from './tide.js'
import { createNetter, createHookman, createSergeant } from './harbor.js'
import {
  createLockkeeper,
  lockkeeperHit,
  updateLockkeeper,
  syncLockkeeperPhase,
  dropPlatform,
  PLATFORM_DROP_DAMAGE,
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
export const MEMORIAL_WALL = { x: -80, y: -205, w: 390, h: 86 }
export const CHALKED_DOOR = { x: -322, y: -195 }
export const NOTICE_BOARD = { x: 145, y: -145 }
export const CANDLE_SELLER = { x: -5, y: -120 }
export const FERRY_HOUSE = { x: 345, y: -165 }
export const ILSE_SPOT = { x: 345, y: -68 }
export const FERRY_STEPS = { x: 360, y: 192 }
export const BOAT_SPOT = { x: 360, y: 268 }
export const KING_SHIP = { x: 155, y: 410 }
export const CRANE_BASE = { x: 860, y: 250 }
export const CRANE_GANTRY = { x: 785, y: 205, w: 155, h: 80 }
export const LOCK_DOOR = { x: 1555, y: 0 }
export const LOCK_CENTER = { x: 1960, y: 0 }
export const LOCK_TOWER = { x: 2410, y: 0 }
export const LOCK_WINCH = { x: 2385, y: 0 }
export const LOCK_GATE_X = 1525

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

export const TIDE_LEVELS = Object.freeze({
  // Level 0: two separate puddles on the causeway so conduction stays inside one puddle.
  0: [
    { id: 'causeway-west', level: 0, points: rect(-905, -96, -640, 96) },
    { id: 'causeway-east', level: 0, points: rect(-560, -96, -370, 96) },
  ],
  // Level 1 (1st chain cut): lowest channel & edges of warehouse/crane yard.
  1: [{ id: 'harbor-low', level: 1, points: rect(555, -108, 1495, 108) }],
  // Level 2 (2nd chain cut): spreads across most of the lower harbour floor.
  2: [
    { id: 'harbor-mid', level: 2, points: rect(530, -375, 1515, 375) },
  ],
  // Level 3 (3rd chain cut): floods virtually the entire lower harbour basin.
  3: [
    { id: 'harbor-high', level: 3, points: rect(515, -470, 1525, 470) },
  ],
})

export const LOCK_CHAMBER_WATER = {
  id: 'lock-chamber',
  level: 0,
  points: rect(1615, -215, 2305, 215),
}

// Solid obstacles: crates, warehouse walls, ferry house, crane pedestal, tower, harbour buildings.
export const IRONHOLD_OBSTACLES = [
  // Harbour square north structures
  { name: 'building', x: -322, y: -232, rx: 40, ry: 30 },
  { name: 'wall', x: -80, y: -222, rx: 205, ry: 22 },
  // Ferry house terrace
  { name: 'ferryhouse', x: 345, y: -170, rx: 68, ry: 38 },
  // Warehouse narrow crate corridors
  { name: 'crate', x: 675, y: -395, rx: 32, ry: 22 },
  { name: 'crate', x: 675, y: -265, rx: 32, ry: 22 },
  { name: 'crate', x: 805, y: -395, rx: 32, ry: 22 },
  { name: 'crate', x: 805, y: -265, rx: 32, ry: 22 },
  { name: 'crate', x: 1030, y: -330, rx: 34, ry: 24 },
  // Crane yard props
  { name: 'crate', x: 640, y: 375, rx: 32, ry: 22 },
  { name: 'barrel', x: 700, y: 390, rx: 18, ry: 14 },
  { name: 'crane_post', x: 860, y: 185, rx: 24, ry: 18 },
  // East quay crates
  { name: 'crate', x: 1210, y: -120, rx: 30, ry: 20 },
  { name: 'crate', x: 1285, y: 120, rx: 30, ry: 20 },
  // Lock tower stone base
  { name: 'tower', x: 2475, y: -70, rx: 46, ry: 36 },
]

// Decorative props for scene rendering.
export const IRONHOLD_PROPS = [
  { name: 'building', x: -322, y: -195, w: 112, h: 118, chalk: true },
  { name: 'building', x: 155, y: -215, w: 120, h: 118 },
  { name: 'wall', x: -80, y: -196, w: 396, h: 90 },
  { name: 'notice', x: NOTICE_BOARD.x, y: NOTICE_BOARD.y, w: 46, h: 58 },
  { name: 'ferryhouse', x: FERRY_HOUSE.x, y: FERRY_HOUSE.y, w: 144, h: 132 },
  { name: 'crane', x: CRANE_BASE.x, y: CRANE_BASE.y, w: 164, h: 186 },
  { name: 'tower', x: LOCK_TOWER.x + 55, y: -60, w: 112, h: 184 },
  { name: 'boat', x: BOAT_SPOT.x, y: BOAT_SPOT.y, w: 96, h: 52 },
  { name: 'ship', x: KING_SHIP.x, y: KING_SHIP.y, w: 230, h: 160 },
  { name: 'lamp', x: -340, y: -86 },
  { name: 'lamp', x: 210, y: -86 },
  { name: 'lamp', x: 460, y: -86 },
  { name: 'lamp', x: 560, y: -220 },
  { name: 'lamp', x: 1140, y: 80 },
  { name: 'lamp', x: 1555, y: -110 },
  { name: 'lamp', x: 2350, y: -90 },
]

// 13 memorial plaques spaced along the wall (x from -260 to +100).
export const WALL_NAMES = Object.freeze([
  {
    id: 'odile',
    name: 'Odile Brannoc',
    x: -260,
    y: -182,
    line: 'Odile. "Bread first," she\'d say, even with arrows in the wall.',
  },
  {
    id: 'varric',
    name: 'Lord Varric',
    x: -230,
    y: -182,
    line: 'Varric. The stone is wrong about him.',
  },
  {
    id: 'ilse',
    name: 'Ilse Kordo',
    x: -200,
    y: -182,
    line: 'Ilse. Could row a barge through a keyhole.',
  },
  {
    id: 'danek',
    name: 'Danek Osk',
    x: -170,
    y: -182,
    line: 'Danek. Never once lost. Never once on time.',
  },
  {
    id: 'sabin',
    name: 'Sabin Ruel',
    x: -140,
    y: -182,
    line: "Sabin. He'd light a beacon in a flood if I asked.",
  },
  {
    id: 'isidor',
    name: 'Brother Isidor',
    x: -110,
    y: -182,
    line: 'Isidor sang us through two winters on half rations.',
  },
  {
    id: 'corvin',
    name: 'Corvin Daal',
    x: -80,
    y: -182,
    line: 'Corvin counted the coin twice and the men three times.',
  },
  {
    id: 'hadda',
    name: 'Hadda Lusk',
    x: -50,
    y: -182,
    line: 'My banner never touched the ground while Hadda held it.',
  },
  {
    id: 'mathis',
    name: 'Mathis Orrin',
    x: -20,
    y: -182,
    line: 'Mathis once talked a duke out of a war. Bored him out of it, mostly.',
  },
  {
    id: 'brask',
    name: 'Old Brask',
    x: 10,
    y: -182,
    line: 'Brask kept the west gate thirty years. Oiled the winch every Sunday.',
  },
  {
    id: 'lucan',
    name: 'Lucan Thel',
    x: 40,
    y: -182,
    line: 'Lucan read our names at every muster. Someone else read his.',
  },
  {
    id: 'aled',
    name: 'Aled Fenn',
    x: 70,
    y: -182,
    line: "The boy's sword is still on my back.",
  },
  {
    id: 'kael',
    name: 'Kael Veyr · fell in the south',
    x: 100,
    y: -182,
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
  // Sea-lock chamber & tower (only once outer gate is unlocked)
  if (gateOpen && x > LOCK_GATE_X && x <= 2530 && y >= -225 && y <= 225) return true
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
      this.craneFollowupSpawned = false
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

        // Lock chains in lower harbour
        for (const site of CHAIN_SITES) {
          if (this.chainsCut.includes(site.id)) continue
          const d = Math.min(
            Math.hypot(site.x - ev.x, (site.y - ev.y) * ISO),
            Math.hypot(site.x - tx, (site.y - ty) * ISO),
          )
          if (d <= reach) this.hitChain(site.id, isLightning ? 3 : 1, isLightning, events)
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
    }
    const wasAlive = e.hp > 0
    super._hitEnemy(e, damage, knock, dir, events, meta)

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
    for (const [x, y] of coords) this._spawnEnemy(x, y)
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
    const n1 = createNetter(1760, -145)
    const n2 = createNetter(1760, 145)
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
        this._spawnPatrol([
          [735, -340],
          [770, -295],
          [855, -335],
        ])
        const n = createNetter(895, -285)
        this.enemies.push(n)
        this._meta(n)
      } else if (
        this.warehouseWave === 1 &&
        !this.enemies.some((e) => e.y < -160)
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
      if (this.craneMetal?.used && !this.craneFollowupSpawned) {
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
      if (this.chainsCut.length >= 3 && p.x > LOCK_GATE_X + 25) {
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
  if (p.x > -300 && p.x < 140 && p.y < -110) {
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
