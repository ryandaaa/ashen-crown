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
} from '../src/ironhold.js'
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
  assert.equal(ironholdObjective(g1)[0], 'Cross the causeway to Ironhold')

  const g2 = new IronholdGame('wall')
  assert.equal(ironholdObjective(g2)[0], 'Find the ferryman')

  const g3 = new IronholdGame('ferry')
  assert.equal(ironholdObjective(g3)[0], 'Find the ferryman')

  const g4 = new IronholdGame('chains', ['warehouse'])
  assert.equal(ironholdObjective(g4)[0], 'Cut the three chains on the sea-lock · 1/3')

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
  const west = g.tide.bodyAt(-760, 0)
  const east = g.tide.bodyAt(-480, 0)
  assert.ok(west && east)
  assert.notEqual(west.id, east.id)
  assert.equal(TIDE_LEVELS[0].length, 2)
})

test('crane chain single-use metal shocks crane yard once and triggers followup wave', () => {
  const g = new IronholdGame('chains', [])
  assert.equal(g.craneMetal.singleUse, true)
  assert.equal(g.craneMetal.radius, CRANE_METAL.radius)
  g.player.x = 820
  g.player.y = 250
  // Spawn a crane enemy and trigger E on the metal
  g._spawnEnemy(920, 260)
  const first = g.tide.strikeMetal(g.craneMetal, g.enemies, [])
  assert.equal(first.length, 1)
  assert.equal(g.craneMetal.used, true)
  const second = g.tide.strikeMetal(g.craneMetal, g.enemies, [])
  assert.equal(second.length, 0)

  // Follow-up wave spawns in _updateTriggers
  g.step(DT, {})
  assert.equal(g.craneFollowupSpawned, true)
  assert.ok(g.enemies.length >= 3)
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
  const boss = createLockkeeper(1960, 0, g.lockPlatforms)
  boss.fx = -1
  g.enemies.push(boss)
  g.player.x = 1900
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
  assert.ok(g.tide.inWater(1960, 0))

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
  assert.ok(g.enemies.length >= 12)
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
