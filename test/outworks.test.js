import test from 'node:test'
import assert from 'node:assert/strict'
import { RoadGame, roadGoal } from '../src/road.js'
import { createCrossbowman } from '../src/harbor.js'
import {
  OUTWORK_STAGES,
  BANK_POST,
  STORES_POST,
  BARRIER,
  barrierLineX,
  BREACH_EXIT,
  COVER,
  clipOutworkBolt,
  outworkBlocks,
  canBreach,
} from '../src/outworks.js'
import { encodeBackup, decodeBackup } from '../src/releaseSave.js'
const DT = 1 / 60
test('bridge opens the northern outworks, then distinct riverbank and supply yard encounters', () => {
  const g = new RoadGame('bridge')
  g._beginWave(1, [])
  assert.equal(g.road, 'eastwatch-bank')
  assert.equal(roadGoal(g)[1], BANK_POST)
  assert.equal(g.wave, -1)
  for (const [stage, post, next] of [
    ['eastwatch-bank', BANK_POST, 'eastwatch-stores'],
    ['eastwatch-stores', STORES_POST, 'eastwatch-breach'],
  ]) {
    Object.assign(g.player, post)
    g.step(DT, {})
    assert.equal(g.road, stage)
    assert.equal(g.enemies.length, 5)
    assert.equal(g.enemies.filter((e) => e.outworkBow).length, 2)
    assert.ok(g.enemies.every((e) => g.canStand(e.x, e.y, 6)))
    for (const e of g.enemies) g._kill(e, [])
    assert.ok(g.step(DT, {}).some((e) => e.type === 'checkpoint'))
    assert.equal(g.road, next)
  }
})
test('stone breastworks stop both locked shot telegraph and actual damage', () => {
  const e = { x: 760, y: -171 }
  const clipped = clipOutworkBolt('eastwatch-bank', e, 600, -125)
  assert.ok(clipped.covered && clipped.x > 600)
  assert.equal(clipOutworkBolt('eastwatch-bank', e, 685, -180).covered, false)
  assert.ok(outworkBlocks('eastwatch-bank', COVER[0].x, COVER[0].y))
  const g = new RoadGame('eastwatch-bank')
  g.outworkStarted = true
  Object.assign(g.player, { x: 600, y: -125 })
  const archer = createCrossbowman(e.x, e.y)
  archer.outworkBow = archer.wardBow = true
  g.enemies.push(archer)
  let shot, warning
  for (let i = 0; i < 420 && !shot; i++) {
    const events = g.step(DT, {})
    warning ??= events.find((e) => e.type === 'crossbowWarn')
    shot ??= events.find((e) => e.type === 'crossbowShot')
  }
  assert.ok(shot && warning)
  assert.ok(warning.tx > 600)
  assert.equal(shot.tx, warning.tx)
  assert.equal(shot.ty, warning.ty)
  assert.equal(g.player.hp, 100)
  Object.assign(g.player, { x: 685, y: -180 })
  let hit
  for (let i = 0; i < 420 && !hit; i++)
    hit = g.step(DT, {}).find((e) => e.type === 'crossbowShot')
  assert.ok(hit && g.player.hp < 100, 'exposed shot must still hurt')
})
test('stockade is real collision until a correctly aimed Flash Step reaches the cracked section', () => {
  const g = new RoadGame('eastwatch-breach')
  assert.equal(g.blocked(BARRIER.x, BARRIER.y), true)
  assert.equal(
    canBreach({ x: BARRIER.x - 25, y: BARRIER.y, dash: 0 }, { x: 1 }),
    false,
  )
  assert.equal(
    canBreach({ x: BARRIER.x - 25, y: BARRIER.y, dash: 1 }, { x: -1 }),
    false,
  )
  assert.equal(
    canBreach({ x: BARRIER.x - 25, y: BARRIER.y - 75, dash: 1 }, { x: 1 }),
    false,
  )
  Object.assign(g.player, { x: BARRIER.x - 48, y: BARRIER.y })
  for (let i = 0; i < 120; i++) g.step(DT, { x: 1 })
  assert.equal(g.road, 'eastwatch-breach')
  assert.ok(g.player.x < BARRIER.x)
  for (let i = 0; i < 120 && g.road === 'eastwatch-breach'; i++)
    g.step(DT, { x: 1, space: i === 0 })
  assert.equal(g.road, 'eastwatch-open')
  assert.equal(g.blocked(BARRIER.x, BARRIER.y), false)
  assert.equal(g.blocked(barrierLineX(BARRIER.y + 75), BARRIER.y + 75), true)
  for (let i = 0; i < 120 && g.road === 'eastwatch-open'; i++)
    g.step(DT, { x: 1 })
  assert.equal(g.road, 'eastwatch-watch')
})
test('all outwork checkpoints survive death and portable backup; old watchyard saves skip the outworks', () => {
  for (const stage of OUTWORK_STAGES) {
    const g = new RoadGame(stage)
    const pos = { x: g.player.x, y: g.player.y }
    assert.ok(g.canStand(pos.x, pos.y, 12))
    const data = decodeBackup(
      encodeBackup({ x: pos.x, y: pos.y, road: g.savedRoad }),
    )
    assert.equal(data.road, stage)
    g.player.hp = 0
    assert.ok(g.step(DT, {}).some((e) => e.type === 'respawn'))
    assert.equal(g.road, stage)
    assert.deepEqual({ x: g.player.x, y: g.player.y }, pos)
    assert.equal(new RoadGame(data.road).road, stage)
  }
  const old = new RoadGame('eastwatch-watch')
  assert.equal(old.blocked(BARRIER.x, BARRIER.y), false)
  assert.equal(old.road, 'eastwatch-watch')
})

test('seeded scenery leaves a real east-side descent from the stockade to the old watchyard', async () => {
  const { landscape } = await import('../src/world.js')
  const { nextWaypoint } = await import('../src/guidance.js')
  const { WATCH_POST } = await import('../src/eastwatch.js')
  // Build the same deterministic props/obstacles without requiring the canvas pixels.
  globalThis.document = {
    createElement: () => ({
      getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
    }),
  }
  try {
    landscape()
  } finally {
    delete globalThis.document
  }
  const g = new RoadGame('eastwatch-watch')
  Object.assign(g.player, BREACH_EXIT)
  const p = g.player
  let wp
  for (let i = 0; i < 600; i++) {
    if (Math.hypot(p.x - WATCH_POST.x, p.y - WATCH_POST.y) < 25) break
    if (i % 12 === 0 || !wp)
      wp = nextWaypoint(p, WATCH_POST, (x, y) => !g.canStand(x, y, 12))
    const dx = wp.x - p.x,
      dy = wp.y - p.y,
      l = Math.hypot(dx, dy) || 1
    g.moveBody(p, (dx / l) * 3, (dy / l) * 3, 12)
    assert.ok(
      p.x > 800,
      'the descent does not require backtracking to the west of the stockade',
    )
  }
  assert.ok(Math.hypot(p.x - WATCH_POST.x, p.y - WATCH_POST.y) < 25)
  for (const [stage, post] of [
    ['eastwatch-bank', BANK_POST],
    ['eastwatch-stores', STORES_POST],
  ]) {
    const court = new RoadGame(stage)
    Object.assign(court.player, post)
    court.step(DT, {})
    assert.equal(court.enemies.length, 5)
    assert.ok(court.enemies.every((e) => court.canStand(e.x, e.y, 6)))
  }
})
