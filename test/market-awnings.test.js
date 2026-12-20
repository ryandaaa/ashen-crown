import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame } from '../src/campaign.js'
import {
  awningTarget,
  crossAwning,
  MARKET_AWNINGS,
  SHADOW_EDGE,
} from '../src/marketAwnings.js'

test('The cloth gap, lit edge and guidance share a boundary on both sides', () => {
  for (const spec of MARKET_AWNINGS) {
    const row = { ...spec, y: 30 }
    const lit = { x: row.x, y: row.y + row.side * (SHADOW_EDGE - 1) }
    assert.equal(crossAwning(row, { x: row.x - 1, y: lit.y }), 'approach')
    assert.equal(crossAwning(row, lit), 'lit')
    assert.equal(lit.x, row.x - 1)
    assert.equal(crossAwning(row, awningTarget(row)), 'clear')
    assert.equal(
      crossAwning(row, { x: row.x, y: row.y + row.side * SHADOW_EDGE }),
      'clear',
    )
  }
})

test('An old governor passage save requires all three crossings before the original order', () => {
  const seed = { chapter: 11, layout: 2, beat: 9 }
  const game = new CampaignGame(seed)
  assert.equal(game.beat.kind, 'awnings')
  const gate = game.awningRow
  const steer = (d) => Math.max(-1, Math.min(1, d / 30))
  function drive(t, guard = false) {
    return game.step(1 / 60, {
      x: steer(t.x - game.player.x),
      y: steer(t.y - game.player.y),
      q: true,
      guard,
    })
  }
  for (let i = 0; i < 150; i++) drive({ x: gate.x + 19, y: gate.y }, true)
  assert.ok(game.player.x < gate.x)
  assert.equal(game.awningIndex, 0)
  for (let i = 0; i < 600 && game.index === 9; i++) {
    drive(game.target)
    assert.equal(game.player.hp, 100)
  }
  assert.equal(game.index, 10)
  assert.equal(game.beat.item, 'seal')
  assert.equal(new CampaignGame(game.checkpointState()).index, 10)
  assert.equal(new CampaignGame(seed).awningIndex, 0)
})
