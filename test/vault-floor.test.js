import test from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave } from '../src/campaign.js'
import { VAULT_FLOOR, crossSpan, spanGeometry } from '../src/vaultFloor.js'

test('vault chutes reject a dash and a diagonal shortcut but accept a guarded spine', () => {
  const span = VAULT_FLOOR[0]
  const deck = spanGeometry(span, 0, false)
  const before = { x: span.x - 31, y: deck.y }
  const landing = { x: span.x + 31, y: deck.y }
  const blocked = { ...landing }
  assert.equal(crossSpan(span, deck, blocked, before, false, false), 'blocked')
  assert.equal(blocked.x, span.x - 17)
  assert.equal(crossSpan(span, deck, { ...landing, y: 26 }, before, true, false), 'blocked')
  assert.equal(crossSpan(span, deck, landing, before, true, false), 'across')
})

test('vault trestle and crossed span survive a portable checkpoint without changing legacy beats', () => {
  const raw = { chapter: 7, layout: 2, beat: 7 }
  const game = new CampaignGame(raw)
  assert.equal(game.target.y, game.vaultGeometry.y)
  Object.assign(game.player, game.vaultGeometry.lever)
  assert.match(game.prompt().name, /Swing/)
  game.act()
  assert.equal(game.checkpointState().vault, 1)
  const changed = new CampaignGame(game.checkpointState())
  const deck = changed.vaultGeometry
  assert.equal(crossSpan(changed.vaultSpan, deck, { x: 676, y: deck.y }, { x: 623, y: deck.y }, false, true), 'across')
  const resumed = new CampaignGame({ ...raw, vault: 2 })
  assert.equal(resumed.vaultSpan, VAULT_FLOOR[1])
  assert.ok(resumed.player.x > VAULT_FLOOR[0].x + 17)
  assert.equal(readCampaignSave({ ...raw, beat: 8, circuit: 2 }).beat, 8)
  assert.equal(readCampaignSave({ ...raw, beat: 8, circuit: 2 }).circuit, undefined)
})
