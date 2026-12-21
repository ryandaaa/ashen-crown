import test from 'node:test'
import assert from 'node:assert/strict'
import { WoodsGame, interaction, objective } from '../src/chapter.js'
import { woodland, shrine } from '../src/woods.js'
import { nextWaypoint } from '../src/guidance.js'
import { encodeBackup, decodeBackup } from '../src/releaseSave.js'
import {
  TRAIL_POST,
  RUNNER_START,
  TRAIL_HORN,
  RIDGE_ENTRY,
  RIDGE_POST,
  DESCENT_ENTRY,
  PILGRIM_STAGES,
  pilgrimBlocked,
  riftCenter,
  RUNNER_PATH,
} from '../src/pilgrimTrail.js'
const DT = 1 / 60
function start() {
  const g = new WoodsGame('trail')
  Object.assign(g.player, TRAIL_POST)
  g.step(DT, {})
  return g
}
test('a real lightning hit intercepts the fleeing runner and prevents reinforcements', () => {
  const g = start(),
    runner = g.enemies.find((e) => e.signalRunner)
  assert.equal(g.enemies.length, 4)
  assert.equal(objective(g)[1], runner)
  assert.deepEqual({ x: runner.x, y: runner.y }, RUNNER_START)
  const hits = g.step(DT, { q: true, aimX: runner.x, aimY: runner.y })
  assert.ok(hits.some((e) => e.type === 'thunder'))
  if (runner.hp > 0)
    for (let i = 0; i < 75 && runner.hp > 0; i++)
      g.step(DT, { attack: true, aimX: runner.x, aimY: runner.y })
  assert.equal(runner.hp, 0)
  assert.equal(g.trailReserves, false)
  assert.equal(g.trailAlerted, false)
  for (const e of g.enemies) g._kill(e, [])
  g.step(DT, {})
  assert.equal(g.stage, 'trail-ridge')
})
test('an ignored runner walks the entire path and brings exactly two reserves, once', () => {
  const g = start(),
    runner = g.enemies.find((e) => e.signalRunner)
  let signal = false
  for (let i = 0; i < 400 && !g.trailAlerted; i++) {
    const prev = { x: runner.x, y: runner.y }
    const events = g.step(DT, { guard: true })
    assert.ok(
      Math.hypot(runner.x - prev.x, runner.y - prev.y) < 3,
      'runner may not teleport',
    )
    if (events.some((e) => e.type === 'bell')) signal = true
  }
  assert.equal(signal, true)
  assert.equal(runner.signalRunner, false)
  assert.ok(Math.hypot(runner.x - TRAIL_HORN.x, runner.y - TRAIL_HORN.y) < 13)
  assert.equal(g.enemies.length, 6)
  for (let i = 0; i < 40; i++) g.step(DT, { guard: true })
  assert.equal(g.enemies.length, 6)
  assert.equal(g.trailReserves, true)
})
test('actual fissure diverts the old road, then ridge sentries and the descent lead to the original oath', () => {
  const g = new WoodsGame('trail-ridge')
  assert.ok(pilgrimBlocked(riftCenter(0), 0))
  assert.equal(pilgrimBlocked(riftCenter(-245), -245), false)
  Object.assign(g.player, RIDGE_POST)
  g.step(DT, {})
  assert.equal(g.enemies.length, 5)
  assert.equal(g.enemies.filter((e) => e.crossbowman).length, 2)
  assert.ok(g.enemies.every((e) => g.canStand(e.x, e.y, 6)))
  for (const e of g.enemies) g._kill(e, [])
  g.step(DT, {})
  assert.equal(g.stage, 'trail-descent')
  Object.assign(g.player, { x: shrine.x - 30, y: shrine.y + 25 })
  g.step(DT, {})
  assert.equal(g.stage, 'shrine')
  assert.equal(interaction(g).action, 'awaken')
  assert.equal(new WoodsGame('awakened').stage, 'awakened')
})
test('each new checkpoint restores on death and survives portable backup', () => {
  for (const stage of PILGRIM_STAGES) {
    const g = new WoodsGame(stage)
    const p = { x: g.player.x, y: g.player.y }
    assert.ok(g.canStand(p.x, p.y, 12))
    const saved = decodeBackup(
      encodeBackup({ x: p.x, y: p.y, woods: true, woodsStage: g.savedStage }),
    )
    assert.equal(saved.woodsStage, stage)
    g.player.hp = 0
    assert.ok(g.step(DT, {}).some((e) => e.type === 'respawn'))
    assert.equal(g.stage, stage)
    assert.deepEqual({ x: g.player.x, y: g.player.y }, p)
  }
})
test('seeded roots leave the northern shoulder and return path physically reachable', () => {
  globalThis.document = {
    createElement: () => ({
      getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }),
    }),
  }
  try {
    woodland()
  } finally {
    delete globalThis.document
  }
  for (const [start, goal] of [
    [RIDGE_ENTRY, RIDGE_POST],
    [RIDGE_POST, DESCENT_ENTRY],
    [DESCENT_ENTRY, { x: 70, y: -7 }],
    [
      { x: 70, y: -7 },
      { x: -560, y: 0 },
    ],
  ]) {
    const g = new WoodsGame('trail-ridge'),
      p = g.player
    Object.assign(p, start)
    let wp
    for (let i = 0; i < 1700; i++) {
      if (Math.hypot(p.x - goal.x, p.y - goal.y) < 26) break
      if (i % 12 === 0 || !wp)
        wp = nextWaypoint(p, goal, (x, y) => !g.canStand(x, y, 12))
      const dx = wp.x - p.x,
        dy = wp.y - p.y,
        l = Math.hypot(dx, dy) || 1
      g.moveBody(p, (dx / l) * 3, (dy / l) * 3, 12)
    }
    assert.ok(
      Math.hypot(p.x - goal.x, p.y - goal.y) < 26,
      JSON.stringify({ start, goal, p: { x: p.x, y: p.y } }),
    )
  }
  // The actual signal runner's four landmarks and authored spawn coordinates stand on the seeded forest.
  const g = start()
  assert.ok(g.enemies.every((e) => g.canStand(e.x, e.y, 6)))
  assert.ok(RUNNER_PATH.every((p) => g.canStand(p.x, p.y, 6)))
})
