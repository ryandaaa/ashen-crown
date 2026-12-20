import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame } from '../src/campaign.js'
import { CAPSTAN_START, capstanPoint, tickCapstan } from '../src/capstan.js'

test('The ratchet needs clockwise movement next to the bar', () => {
  const wheel = { x: 0, y: 0, previous: null, turn: 0 }
  const at = (a) => capstanPoint(wheel, CAPSTAN_START + a)
  for (let i = 0; i < 100; i++) assert.equal(tickCapstan(wheel, at(0)), false)
  assert.equal(wheel.turn, 0)
  for (let i = 0; i < 16; i++) tickCapstan(wheel, at(-i * 0.05))
  assert.equal(wheel.turn, 0)
  tickCapstan(wheel, at(0))
  for (let i = 1; i <= 20; i++) tickCapstan(wheel, at(i * 0.05))
  assert.ok(Math.abs(wheel.turn - 1) < 1e-9)
  for (let i = 0; i < 300; i++) tickCapstan(wheel, { x: 0, y: 0 })
  assert.ok(Math.abs(wheel.turn - 1) < 1e-9)
  assert.equal(tickCapstan(wheel, at(5)), false)
  tickCapstan(wheel, at(1))
  let completed = false
  for (let i = 21; i <= 126; i++) {
    if (tickCapstan(wheel, at(i * 0.05))) {
      completed = true
      break
    }
  }
  assert.equal(completed, true)
})

test('Old Mender checkpoints keep their actions and can finish the wheel with movement', () => {
  const saved = { chapter: 10, beat: 10, layout: 2 }
  const game = new CampaignGame(saved)
  const drive = () => {
    const t = game.target
    const steer = (d) => Math.max(-1, Math.min(1, d / 30))
    return game.step(1 / 60, {
      x: steer(t.x - game.player.x),
      y: steer(t.y - game.player.y),
    })
  }
  assert.equal(game.beat.kind, 'capstan')
  assert.deepEqual(game.act(), [])
  for (let i = 0; i < 240 && !game.prompt(); i++) drive()
  assert.equal(game.prompt()?.name, 'Take the capstan bar')
  assert.equal(game.act()[0]?.type, 'notice')
  for (let i = 0; i < 200 && game.capstan.turn < 0.5; i++) drive()
  assert.ok(game.capstan.turn >= 0.5)
  assert.equal(new CampaignGame(game.checkpointState()).capstan.turn, 0)
  for (let i = 0; i < 600 && game.index === 10; i++) drive()
  assert.equal(game.index, 11)
  assert.equal(game.capstan, null)
  assert.match(game.beat.name, /Brask/)
  assert.equal(new CampaignGame(game.checkpointState()).index, 11)
})
