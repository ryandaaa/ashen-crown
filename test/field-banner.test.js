import test from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave } from '../src/campaign.js'
import { bannerStatus, stepBanner } from '../src/fieldBanner.js'

const move = (actor, dx, dy) => { actor.x += dx; actor.y += dy }
test('Hadda lowers her standard when separated or boxed in, moves again when the lane is clear', () => {
  const carrier = { x: 0, y: 0 }, player = { x: 8, y: 0 }, goal = { x: 120, y: 60 }
  const foe = { x: -28, y: 0, hp: 2 }
  assert.equal(stepBanner(carrier, player, [foe], goal, .1, move), 'blocked')
  assert.equal(carrier.bannerLow, true)
  assert.equal(carrier.x, 0)
  assert.equal(stepBanner(carrier, { x: 260, y: 0 }, [], goal, .1, move), 'separated')
  assert.equal(carrier.x, 0)
  foe.x = -120
  assert.equal(stepBanner(carrier, player, [foe], goal, .1, move), 'walking')
  assert.ok(carrier.x > 0)
  assert.equal(carrier.bannerLow, false)
  foe.hp = 0
  foe.x = 1
  assert.equal(bannerStatus(carrier, player, [foe], goal), 'walking')
})

test('the western furrow stores real banner arrival, restores it, and resolves once the escort reaches the wagon', () => {
  const seed = { chapter: 8, layout: 2, beat: 5 }
  const game = new CampaignGame(seed)
  const first = game.bannerStop(0)
  // Kael cannot advance merely by running to the objective or standing away from Hadda.
  game.step(1 / 60)
  Object.assign(game.player, { x: 570, y: 72 })
  for (let i = 0; i < 60; i++) game.step(1 / 60)
  assert.equal(game.index, 5)
  assert.equal(game.rally, 0)
  assert.equal(game.escort.bannerLow, true)
  Object.assign(game.player, first)
  for (let i = 0; i < 360 && !game.rally; i++) game.step(1 / 60)
  assert.equal(game.rally, 1)
  assert.ok(Math.hypot(game.escort.x - first.x, game.escort.y - first.y) < 9)
  const saved = game.checkpointState()
  assert.equal(saved.rally, 1)
  const loaded = new CampaignGame(saved)
  loaded.step(1 / 60)
  assert.equal(loaded.squadStarted, true)
  assert.equal(loaded.enemies.length, 4)
  assert.ok(Math.hypot(loaded.escort.x-first.x,loaded.escort.y-first.y)<3)
  const second = loaded.bannerStop(1)
  // Move Hadda and Kael using game time after forming the lane, not a fake hold timer.
  loaded.enemies.length = 0
  const steer = d => Math.max(-1, Math.min(1, d/32))
  for (let i = 0; i < 360 && loaded.index === 5; i++) {
    const target = loaded.target
    loaded.step(1/60, {x:steer(target.x-loaded.player.x), y:steer(target.y-loaded.player.y)})
  }
  assert.equal(loaded.index, 6)
  assert.equal(loaded.checkpointState().rally, undefined)
  assert.equal(readCampaignSave({...seed, rally: 9}).rally, undefined)
  assert.equal(readCampaignSave({...seed,beat:6,rally:1}).rally, undefined)
})
