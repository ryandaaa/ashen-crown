import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  IronholdGame,
  ironholdInteraction,
  ironholdObjective,
  WALL_NAMES,
  CHAIN_SITES,
  CRANE_METAL,
  ILSE_SPOT,
  LOCK_WINCH,
  FERRY_STEPS,
  COAST_ROAD,
  DIALOGUE,
  TITLE_CARD,
  TIDE_LEVELS,
  HARBOUR_YARD_POLY,
  inIronholdWalkable,
  CHECKPOINTS,
} from '../src/ironhold.js'
import { pointInPolygon } from '../src/tide.js'
import {
  GROUND,
  GROUND_TILE,
  GROUND_TILE_COLS,
  GROUND_TILE_ROWS,
  groundTileRange,
} from '../src/ironholdart.js'
import {
  createLockkeeper,
  lockkeeperHit,
  syncLockkeeperPhase,
  updateLockkeeper,
  dropPlatform,
  LOCKKEEPER_HP,
  CURRENT_SPEED,
} from '../src/lockkeeper.js'
import { interaction, objective } from '../src/chapter.js'
import { RoadGame } from '../src/road.js'
import { AREAS, areaOf, crossing } from '../src/travel.js'

const DT = 1 / 60

test('coast road prompt appears only after Chapter 2 is complete', () => {
  const before = new RoadGame('orders')
  before.finished = true
  before.woodsStage = 'awakened'
  Object.assign(before.player, COAST_ROAD)
  assert.equal(interaction(before), null)
  assert.notEqual(objective(before)[1], COAST_ROAD)

  const after = new RoadGame('orders')
  after.finished = true
  after.woodsStage = 'complete'
  Object.assign(after.player, COAST_ROAD)
  assert.equal(interaction(after).name, 'Take the coast road to Ironhold')
  assert.equal(interaction(after).action, 'toIronhold')
  assert.equal(objective(after)[1], COAST_ROAD)
})

test('travel registry supports portal and road transitions', () => {
  assert.ok(AREAS.village && AREAS.woods && AREAS.coast && AREAS.ironhold)
  const village = new RoadGame('orders')
  const iron = new IronholdGame('causeway')
  assert.equal(areaOf(village, 'road'), 'coast')
  assert.equal(areaOf(village, 'portal'), 'village')
  assert.equal(areaOf(iron), 'ironhold')

  const advance = crossing(village, iron, false, { mode: 'road' })
  const mid = advance(0.6)
  assert.equal(mid.mode, 'road')
  assert.equal(mid.game, iron)
  const end = advance(1.0)
  assert.equal(end.done, true)
})

test('stages and objectives match docs/CHAPTER_3.md', () => {
  const g1 = new IronholdGame('causeway')
  assert.equal(ironholdObjective(g1)[0], 'Raise the toll barrier')
  g1.tollWinchesDone = ['toll-north', 'toll-south']
  assert.equal(ironholdObjective(g1)[0], 'Enter the salt court')

  const g2 = new IronholdGame('wall')
  assert.equal(ironholdObjective(g2)[0], 'Find the ferryman')

  const g3 = new IronholdGame('ferry')
  assert.equal(ironholdObjective(g3)[0], 'Find the ferryman')

  const g4 = new IronholdGame('chains', ['warehouse'])
  assert.equal(ironholdObjective(g4)[0], 'Take a crane line · 0/2')

  const g5 = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  assert.equal(ironholdObjective(g5)[0], 'Defeat the Lockkeeper')
  g5.lockkeeperDefeated = true
  assert.equal(ironholdObjective(g5)[0], 'Wind the lock open')

  const g6 = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  assert.equal(ironholdObjective(g6)[0], 'Get back to the ferry steps')
})

test('tide level equals chains cut in any order, with notices 1/3..3/3', () => {
  const orders = [
    ['warehouse', 'crane', 'east'],
    ['east', 'warehouse', 'crane'],
    ['crane', 'east', 'warehouse'],
  ]
  for (const seq of orders) {
    const g = new IronholdGame('chains', [])
    assert.equal(g.tideLevel, 0)
    seq.forEach((id, i) => {
      const events = []
      assert.equal(g.cutChain(id, events), true)
      assert.equal(g.cutChain(id, events), false, 'duplicate cut ignored')
      assert.equal(g.tideLevel, i + 1)
      assert.ok(events.some((e) => e.type === 'notice' && e.text === `Chain cut · ${i + 1}/3`))
    })
    assert.equal(g.gateOpen, true)
  }
})

test('causeway puddles at level 0 are separate so conduction never crosses', () => {
  const g = new IronholdGame('causeway')
  assert.equal(g.tideLevel, 0)
  const west = g.tide.bodyAt(-1730, 0)
  const mid = g.tide.bodyAt(-1390, 0)
  const east = g.tide.bodyAt(-760, 0)
  assert.ok(west && mid && east)
  assert.notEqual(west.id, mid.id)
  assert.notEqual(mid.id, east.id)
  assert.notEqual(west.id, east.id)
  assert.equal(TIDE_LEVELS[0].length, 3)
})

test('crane chain single-use metal shocks the yard once only after both lines are secured', () => {
  const g = new IronholdGame('chains', [], {tasks:{craneWinches:['crane-west','crane-east'],cranePhase:2}})
  assert.equal(g.craneMetal.singleUse, true)
  assert.equal(g.craneMetal.radius, CRANE_METAL.radius)
  g.player.x = CRANE_METAL.x - 60
  g.player.y = CRANE_METAL.y
  g._spawnEnemy(CRANE_METAL.x + 80, CRANE_METAL.y)
  const first = g.tide.strikeMetal(g.craneMetal, g.enemies, [])
  assert.equal(first.length, 1)
  assert.equal(g.craneMetal.used, true)
  const second = g.tide.strikeMetal(g.craneMetal, g.enemies, [])
  assert.equal(second.length, 0)

  assert.ok(g.tide.usableMetals().every(m=>m.id!==CRANE_METAL.id))
  assert.equal(new IronholdGame('chains',[],{tasks:g.savedTasks}).craneMetal.used,true)
})

test('all 13 memorial wall names offer Read the name and Varric followup fires once', () => {
  const g = new IronholdGame('wall')
  assert.equal(WALL_NAMES.length, 13)
  for (const plaque of WALL_NAMES) {
    g.player.x = plaque.x
    g.player.y = plaque.y + 8
    const act = ironholdInteraction(g)
    assert.equal(act.name, 'Read the name')
    assert.equal(act.lines[0][1], plaque.line)
    if (plaque.id === 'varric') {
      assert.equal(act.lines.length, 2)
      assert.equal(act.lines[1][1], DIALOGUE.varricFollowup[0][1])
      g.takeAction(act.action, act.data)
      const again = ironholdInteraction(g)
      assert.equal(again.lines.length, 1)
    } else {
      g.takeAction(act.action, act.data)
    }
  }
})

test('ferrywoman dialogue splits on Look at her hands and switches speaker to Ilse', () => {
  const g = new IronholdGame('ferry')
  Object.assign(g.player, { x: ILSE_SPOT.x, y: ILSE_SPOT.y + 20 })
  const part1 = ironholdInteraction(g)
  assert.equal(part1.name, 'Speak to the ferrywoman')
  assert.equal(part1.lines[0][0], 'Ferrywoman')
  g.takeAction(part1.action)

  const part2 = ironholdInteraction(g)
  assert.equal(part2.name, 'Look at her hands')
  assert.ok(part2.lines.some(([s]) => s === 'Ferrywoman'))
  assert.ok(part2.lines.some(([s]) => s === 'Ilse'))
  g.takeAction(part2.action)
  assert.equal(g.stage, 'chains')
})

test('Lockkeeper uses warden shield, phases at HP 9 and 4, drops platforms, and current pushes east', () => {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  const boss = createLockkeeper(2472, 0, g.lockPlatforms)
  boss.fx = -1
  g.enemies.push(boss)
  g.player.x = 2410
  g.player.y = 0
  assert.equal(boss.hp, LOCKKEEPER_HP)

  // Shield blocks 2 frontal melee hits, breaks on 3rd
  const ev = []
  assert.equal(lockkeeperHit(g, boss, 1, ev, { lightning: false }), 0)
  assert.equal(lockkeeperHit(g, boss, 1, ev, { lightning: false }), 0)
  assert.equal(lockkeeperHit(g, boss, 1, ev, { lightning: false }), 0)
  assert.equal(boss.shielded, false)

  // Phase 2 at HP 9: floods chamber and climbs intact platform
  boss.hp = 9
  const phaseEv = []
  syncLockkeeperPhase(g, boss, phaseEv)
  g._addChamberWater()
  assert.equal(boss.phase, 2)
  assert.ok(boss.onPlatform)
  assert.equal(g.chamberFlooded, true)
  assert.ok(g.tide.inWater(2472, 0))

  // Dropping platform shocks enemies in chamber water and grounds Lockkeeper
  const plat = g.lockPlatforms.find((p) => p.id === boss.onPlatform)
  const dropEv = []
  const shocked = dropPlatform(g, boss, plat, dropEv)
  assert.equal(plat.dropped, true)
  assert.equal(boss.onPlatform, null)
  assert.ok(shocked.includes(boss))
  assert.ok(dropEv.some((e) => e.type === 'platformDrop'))

  // Phase 3 at HP 4: shield permanently broken + eastward current pushes player east
  boss.hp = 4
  syncLockkeeperPhase(g, boss, [])
  assert.equal(boss.phase, 3)
  assert.equal(boss.shielded, false)
  const startX = g.player.x
  updateLockkeeper(g, boss, g._meta(boss), 0.1, [])
  assert.ok(g.player.x > startX + CURRENT_SPEED * 0.05)

  // The shield-break moment is over after 0.8 s, then he can be hurt
  for (let i = 0; i < 9; i++) updateLockkeeper(g, boss, g._meta(boss), 0.1, [])
  assert.equal(boss.shieldBreak, 0)
  // Defeat keeps him sitting in water and unlocks lock tower winch
  g._hitEnemy(boss, 10, 0, { x: 1, y: 0 }, [], { lightning: true })
  assert.equal(g.lockkeeperDefeated, true)
  assert.ok(g.lockkeeperBody)
  g.enemies.length = 0
  Object.assign(g.player, { x: LOCK_WINCH.x, y: LOCK_WINCH.y })
  assert.equal(ironholdInteraction(g).name, 'Wind the lock open')
  g.takeAction('windLock')
  assert.equal(g.stage, 'run')
  assert.equal(g.tideLevel, 3)
  assert.equal(g.enemies.length, 14)
})

test('ferry steps board boat and finish with title card', () => {
  const g = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  Object.assign(g.player, { x: FERRY_STEPS.x, y: FERRY_STEPS.y })
  assert.equal(ironholdInteraction(g).action, 'boardBoat')
  g.takeAction('boardBoat')
  assert.equal(g.stage, 'boat')
  assert.equal(ironholdInteraction(g).titleCard, TITLE_CARD)
  assert.equal(TITLE_CARD, 'Chapter IV · The One Ship')
  g.takeAction('finishBoat')
  assert.equal(g.stage, 'complete')
})

test('save restoration accepts chainsCut and preserves all chain IDs', () => {
  const g = new IronholdGame('chains', ['crane', 'east'])
  assert.deepEqual(g.chainsCut, ['crane', 'east'])
  assert.equal(g.tideLevel, 2)
  assert.equal(g.chainHp.crane, 0)
  assert.equal(g.chainHp.east, 0)
  assert.equal(g.chainHp.warehouse, 3)
  assert.equal(CHAIN_SITES.length, 3)
})

test('tasks persist across checkpoint death and backward-compatible save/reload', () => {
  // Old save without ironholdTasks still loads cleanly
  const legacy = new IronholdGame('chains', ['warehouse'])
  assert.equal(legacy.warehouseSluiceDone, true)
  assert.deepEqual(legacy.craneWinchesDone, [])
  assert.equal(legacy.gangplankDown, false)

  // Finished tasks stay finished after death & reload
  const g = new IronholdGame('chains', [], {
    tasks: {
      tollWinches: ['toll-north', 'toll-south'],
      warehouseSluice: true,
      craneWinches: ['crane-west'],
      gangplankDown: true,
    },
  })
  assert.equal(g.warehouseSluiceDone, true)
  assert.deepEqual(g.craneWinchesDone, ['crane-west'])
  assert.equal(g.gangplankDown, true)
  g.player.hp = 1
  g._hurtPlayer(50, [])
  g.step(DT, {})
  assert.equal(g.warehouseSluiceDone, true)
  assert.deepEqual(g.craneWinchesDone, ['crane-west'])
  assert.equal(g.gangplankDown, true)

  const roundTrip = JSON.parse(JSON.stringify(g.savedTasks))
  const reloaded = new IronholdGame('chains', [], { tasks: roundTrip })
  assert.equal(reloaded.warehouseSluiceDone, true)
  assert.deepEqual(reloaded.craneWinchesDone, ['crane-west'])
  assert.equal(reloaded.gangplankDown, true)
})

test('harbour yard polygon uses 2:1 diagonal exterior edges and matches walkability and tide', () => {
  // Check the 6 exterior diagonal segments (indices 0, 1, 4, 5, 7, 8) all have |dy/dx| === 0.5
  for (const idx of [0, 1, 4, 5, 7, 8]) {
    const a = HARBOUR_YARD_POLY[idx]
    const b = HARBOUR_YARD_POLY[(idx + 1) % HARBOUR_YARD_POLY.length]
    const slope = Math.abs((b.y - a.y) / (b.x - a.x))
    assert.ok(Math.abs(slope - 0.5) < 1e-6, `edge ${idx} slope ${slope} !== 0.5`)
  }
  // Key areas inside the yard stay walkable
  assert.equal(inIronholdWalkable(...CHECKPOINTS.chains, false), true)
  assert.equal(inIronholdWalkable(760, 410, false), true) // crane-west winch
  assert.equal(inIronholdWalkable(1980, 460, false), true) // SE quay past moored ship
  // Boat slip water pocket & locked sea-lock basin stay unwalkable
  assert.equal(inIronholdWalkable(560, 260, false), false)
  assert.equal(inIronholdWalkable(2400, 0, false), false)
  assert.equal(inIronholdWalkable(2400, 0, true), true)
  // Every harbour tide polygon vertex lies on or inside HARBOUR_YARD_POLY
  for (const lvl of [1, 2, 3]) {
    for (const body of TIDE_LEVELS[lvl]) {
      for (const pt of body.points) {
        assert.equal(
          pointInPolygon(pt.x, pt.y, HARBOUR_YARD_POLY),
          true,
          `tide lvl ${lvl} ${body.id} point (${pt.x}, ${pt.y}) left yard polygon`,
        )
      }
    }
  }
})

test('ironhold ground tiles align to the 256x128 lattice and clamp viewports cleanly', () => {
  assert.equal(((GROUND.x % 256) + 256) % 256, 0)
  assert.equal(((GROUND.y % 128) + 128) % 128, 0)
  assert.equal(GROUND_TILE % 256, 0)
  assert.equal(GROUND_TILE % 128, 0)
  assert.equal(GROUND_TILE_COLS * GROUND_TILE >= GROUND.w, true)
  assert.equal(GROUND_TILE_ROWS * GROUND_TILE >= GROUND.h, true)

  const cw = groundTileRange({ left: -2290, right: -1010, top: -400, bottom: 400 })
  assert.deepEqual(cw, { c0: 0, c1: 2, r0: 0, r1: 2 })

  const outWest = groundTileRange({ left: -4000, right: -2500, top: -200, bottom: 200 })
  assert.equal(outWest.c1 < outWest.c0, true)

  const full = groundTileRange({ left: GROUND.x - 100, right: GROUND.x + GROUND.w + 100, top: -900, bottom: 900 })
  assert.deepEqual(full, { c0: 0, c1: GROUND_TILE_COLS - 1, r0: 0, r1: GROUND_TILE_ROWS - 1 })
})
