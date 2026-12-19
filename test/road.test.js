import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  RoadGame,
  roadAction,
  roadGoal,
  courier,
  bell,
  bakehouse,
  chargeTime,
} from '../src/road.js'
import { scout } from '../src/story.js'

const DT = 1 / 60
const count = (events, type) => events.filter((e) => e.type === type).length

test('stage checkpoints place the hero, and unknown stages fall back to Mira', () => {
  const b = new RoadGame('bell')
  assert.deepEqual([b.player.x, b.player.y], [45, 82])
  const g = new RoadGame('nope')
  assert.equal(g.road, 'mira')
  assert.deepEqual([g.player.x, g.player.y], [0, 0])
})

test('the bridge is closed before the bridge stage and open after it', () => {
  assert.equal(new RoadGame('bell').open, false)
  assert.equal(new RoadGame('bridge').open, true)
})

test('death respawns the hero at the current stage checkpoint', () => {
  const g = new RoadGame('courier')
  g.player.x = 300
  g.player.hp = 0
  const events = g.step(DT, {})
  assert.equal(count(events, 'respawn'), 1)
  assert.deepEqual([g.player.x, g.player.y], [-266, 73])
  assert.equal(events.find((e) => e.type === 'respawn').x, -266)
})

test('bandage heals the hero and moves the road to the sixth door', () => {
  const g = new RoadGame('courier')
  g.player.hp = 40
  g.player.mana = 10
  g.takeAction('bandage')
  assert.equal(g.road, 'doors')
  assert.equal(g.player.hp, 100)
  assert.equal(g.player.mana, 100)
})

test('the sixth door opens with or without Guard, and only then does the bell stage begin', () => {
  for (const guard of [false, true]) {
    const g = new RoadGame('doors')
    Object.assign(g.player, { x: bakehouse.x + 30, y: bakehouse.y, guard })
    const script = roadAction(g)
    assert.equal(script.action, 'knock')
    assert.ok(script.lines.length >= 3)
    assert.equal(script.effect.type, 'knock')
    g.takeAction(script.action)
    assert.equal(g.road, 'bell')
  }
})

test('the bakehouse window speaks on the bridge stage, and the house talks again after the orders', () => {
  const b = new RoadGame('bridge')
  Object.assign(b.player, { x: bakehouse.x, y: bakehouse.y })
  assert.equal(roadAction(b).name, 'Answer the window')
  assert.equal(roadAction(b).action, undefined)

  const o = new RoadGame('orders')
  o.finished = true
  Object.assign(o.player, { x: bakehouse.x, y: bakehouse.y })
  const script = roadAction(o)
  assert.equal(script.action, undefined)
  assert.ok(script.lines.length >= 2)
})

test('the well can be overheard without moving the road on', () => {
  const g = new RoadGame('doors')
  Object.assign(g.player, { x: -110, y: 140 })
  const script = roadAction(g)
  assert.equal(script.name, 'Listen at the well')
  assert.equal(script.action, undefined)
  assert.equal(g.road, 'doors')
})

test('the goal text points at the sixth door while the courier is hidden', () => {
  const g = new RoadGame('doors')
  assert.deepEqual(roadGoal(g), ['Find out who is behind the sixth door', bakehouse])
})

test('reaching the courier raids the hero, and defeating the raiders completes the rescue', () => {
  const g = new RoadGame('rescue')
  Object.assign(g.player, { x: courier.x, y: courier.y })
  const raid = g.step(DT, {})
  assert.equal(count(raid, 'raid'), 1)
  assert.equal(g.enemies.length, 4)

  for (const enemy of g.enemies) g._kill(enemy, [])
  const done = g.step(DT, {})
  assert.equal(g.road, 'courier')
  assert.equal(count(done, 'rescued'), 1)
})

test('ringing the bell starts the defence with the first raider pack and a chime', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  Object.assign(g.player, { x: bell.x, y: bell.y })
  const events = g.step(DT, {})
  assert.equal(g.road, 'defend')
  assert.equal(count(events, 'chime'), 1)
  assert.equal(g.enemies.length, 3)
})

test('charge builds only while the hero stands in the bell ward', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  g.pulse = 3
  Object.assign(g.player, { x: 600, y: 0 })
  g.step(DT, {})
  assert.equal(g.charge, 0)

  Object.assign(g.player, { x: bell.x, y: bell.y })
  g.step(DT, {})
  assert.ok(g.charge > 0)
})

test('finishing the charge with no raiders unseals the bridge and heals', () => {
  const g = new RoadGame('bell')
  g.takeAction('ring')
  g.pulse = 3
  g.charge = chargeTime - 0.05
  g.player.hp = 50
  Object.assign(g.player, { x: bell.x, y: bell.y })
  const events = g.step(0.1, {})
  assert.equal(g.road, 'bridge')
  assert.equal(count(events, 'unseal'), 1)
  assert.ok(Math.abs(g.player.hp - 72) < 1, 'heals 22 plus passive regen')
  assert.equal(g.open, true)
})

test('captain stage spawns a shielded warden that ignores frontal chip damage', () => {
  const g = new RoadGame('captain')
  const events = []
  g._beginWave(1, events)
  assert.equal(g.enemies.length, 3)
  const w = g.enemies.find((e) => e.warden)
  assert.equal(w.warden, true)
  assert.equal(w.hp, 14)
  assert.equal(count(events, 'captain'), 1)

  g._hitEnemy(w, 1, 18, { x: 1, y: 0 }, events)
  assert.equal(w.hp, 14)
  assert.equal(w.shield, 2)
})

test('roadAction and roadGoal follow the stage and the ward', () => {
  const m = new RoadGame('mira')
  Object.assign(m.player, { x: scout.x, y: scout.y })
  assert.equal(roadAction(m).action, 'rescue')

  const b = new RoadGame('bell')
  Object.assign(b.player, { x: bell.x, y: bell.y })
  assert.equal(roadAction(b).action, 'ring')
  b._spawnEnemy(300, 300)
  assert.equal(roadAction(b), null, 'no action while enemies are present')

  const d = new RoadGame('bell')
  d.takeAction('ring')
  d.pulse = 3
  Object.assign(d.player, { x: 600, y: 0 })
  assert.deepEqual(roadGoal(d), ['Return to the circle · 16s', bell])
  Object.assign(d.player, { x: bell.x, y: bell.y })
  assert.deepEqual(roadGoal(d), ['Hold the circle · 16s', null])
})
