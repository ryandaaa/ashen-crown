import { test } from 'node:test'
import assert from 'node:assert/strict'
import { WoodsGame, objective, interaction } from '../src/chapter.js'
import { FORD, stoneCenter } from '../src/woodFord.js'
import { encodeBackup, decodeBackup, chapterFromSave } from '../src/releaseSave.js'

test('washed out road blocks the direct route; both actual crossing paths are walkable', () => {
  const game = new WoodsGame('oath-crossing'),
    p = game.player
  Object.assign(p, { x: 650, y: 0 })
  game.moveBody(p, 180, 0, 8)
  assert.ok(p.x < 665)
  for (const y of [FORD.bridgeY, FORD.stonesY]) {
    Object.assign(p, { x: 640, y })
    // Walk rather than teleport through the cut, following the bent stone ford.
    for (let i = 0; i < 110; i++) {
      const target =
        y === FORD.bridgeY ? y : stoneCenter(Math.max(FORD.west, Math.min(FORD.east, p.x + 2)))
      game.moveBody(p, 2, Math.max(-1, Math.min(1, target - p.y)), 8)
    }
    assert.ok(p.x > 800)
  }
})

test('new oath route has two saved stages and never allows skipping the lookout or shield sentry', () => {
  const g = new WoodsGame('shrine')
  g.awaken()
  assert.equal(g.stage, 'oath-crossing')
  Object.assign(g.player, { x: 575, y: -74 })
  g.step(1 / 60, {})
  assert.ok(g.enemies[0].crossbowman)
  // Cross and defeat the lookout with actual engine damage.
  Object.assign(g.player, { x: 815, y: -74 })
  g.step(1 / 60, {})
  assert.equal(g.stage, 'oath-crossing')
  assert.equal(interaction(g), null)
  for (let i = 0; i < 300 && g.stage === 'oath-crossing'; i++)
    g.step(1 / 60, { attack: true, aimX: 840, aimY: -80, q: i === 0 })
  assert.equal(g.stage, 'oath-yard')
  assert.equal(g.savedStage, 'oath-yard')
  g.step(1 / 60, {})
  assert.ok(g.enemies.some((e) => e.warden && e.shielded))
  assert.equal(interaction(g), null)
  // Death restarts this encounter, not the crossing.
  g.player.hp = 0
  g.step(1 / 60, {})
  assert.equal(g.stage, 'oath-yard')
  assert.equal(g.player.x, 815)
  assert.equal(g.enemies.length, 0)
  g.step(1 / 60, {})
  assert.equal(g.enemies.length, 2)
  for (let i = 0; i < 1800 && g.stage === 'oath-yard'; i++) {
    const enemy = g.enemies[0]
    g.step(1 / 60, {
      attack: true,
      aimX: enemy?.x,
      aimY: enemy?.y,
      guard: true,
      q: i % 193 === 0,
      e: i % 241 === 0,
      r: i % 421 === 0,
    })
  }
  assert.equal(g.stage, 'awakened')
  Object.assign(g.player, { x: 850, y: 0 })
  assert.equal(interaction(g).action, 'duel')
  for (const woodsStage of ['oath-crossing', 'oath-yard', 'awakened']) {
    const save = decodeBackup(encodeBackup({ woods: true, woodsStage }))
    assert.equal(save.woodsStage, woodsStage)
    assert.equal(chapterFromSave(save), 2)
  }
})
