import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, pathY } from '../src/campaign.js'
import {
  heatAfterCrossing,
  LEE_BRAZIER,
  LOWER_BEACON,
} from '../src/beaconEmber.js'

test('Guard and the lee lane shelter coals from the exposed wind', () => {
  const open = heatAfterCrossing(1, { x: -140, y: 0 }, 0, 0.5)
  const guard = heatAfterCrossing(1, { x: -140, y: 0, guard: true }, 0, 0.5)
  const lee = heatAfterCrossing(1, { x: -140, y: 54 }, 0, 0.5)
  assert.ok(open < 0.5)
  assert.ok(guard > 0.9)
  assert.ok(lee > 0.9)
  assert.equal(heatAfterCrossing(1, { x: -12, y: 0 }, 0, 0.5), 1)
  assert.equal(heatAfterCrossing(0, { x: -140, y: 54 }, 0, 0.5), 0)
})

test('An old coal checkpoint can recover in place and light the lower beacon', () => {
  const game = new CampaignGame({ chapter: 5, layout: 2, beat: 3 })
  assert.equal(game.items.has('coals'), true)
  const x = -140
  Object.assign(game.player, { x, y: pathY(game.data.path, x) })
  for (let i = 0; i < 90; i++) game.step(1 / 60)
  assert.equal(game.heat, 0)
  assert.equal(game.index, 3)
  assert.equal(game.target, LEE_BRAZIER)
  Object.assign(game.player, LOWER_BEACON)
  assert.deepEqual(game.act(), [])
  Object.assign(game.player, LEE_BRAZIER)
  assert.equal(game.prompt().name, LEE_BRAZIER.name)
  game.act()
  assert.equal(game.heat, 1)
  assert.equal(game.index, 3)
  const steer = (d) => Math.max(-1, Math.min(1, d / 30))
  for (let i = 0; i < 300 && !game.prompt(); i++)
    game.step(1 / 60, {
      x: steer(LOWER_BEACON.x - game.player.x),
      y: steer(LOWER_BEACON.y - game.player.y),
      guard: true,
    })
  assert.equal(game.prompt()?.name, LOWER_BEACON.name)
  assert.ok(game.heat > 0)
  assert.ok(game.act().some((e) => e.type === 'checkpoint'))
  const restored = new CampaignGame(game.checkpointState())
  assert.equal(restored.index, 4)
  assert.equal(restored.items.has('coals'), false)
})
