import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave } from '../src/campaign.js'
import { decodeBackup, encodeBackup } from '../src/releaseSave.js'
import {
  WEST_BRACES,
  WEST_BRACED,
  WEST_WINCH,
  bracePrompt,
} from '../src/gateBraces.js'

const seed = { chapter: 12, layout: 2, beat: 1 }

test('Both West Gate braces can be reached and used in either order', () => {
  for (const order of [WEST_BRACES, [...WEST_BRACES].reverse()]) {
    const game = new CampaignGame(seed)
    assert.equal(game.braces, 0)
    assert.equal(game.prompt(), null)
    Object.assign(game.player, WEST_WINCH)
    game.step(1 / 60)
    assert.ok(game.enemies.length > 0)
    for (const brace of order) {
      assert.equal(game.blocked(brace.x, brace.y), false)
      Object.assign(game.player, brace)
      assert.equal(game.prompt()?.id, brace.id)
      assert.ok(game.act().some((e) => e.type === 'checkpoint'))
      assert.equal(bracePrompt(brace, game.braces)?.id, undefined)
    }
    assert.equal(game.braces, WEST_BRACED)
    assert.equal(
      game.index,
      1,
      'opening the braces alone cannot skip the defenders',
    )
    game.enemies.length = 0
    game.step(1 / 60)
    assert.equal(game.index, 2)
    assert.ok(!('braces' in game.checkpointState()))
  }
})

test('Waiting after combat does not unlock the gate', () => {
  const game = new CampaignGame(seed)
  Object.assign(game.player, WEST_WINCH)
  game.step(1 / 60)
  game.enemies.length = 0
  for (let i = 0; i < 160; i++) game.step(0.1, { guard: true })
  assert.equal(game.index, 1)
  assert.equal(game.braces, 0)
})

test('Braces survive normal checkpoints and backup import without leaking into other beats', () => {
  const save = decodeBackup(encodeBackup({ campaign: { ...seed, braces: 2 } }))
  assert.equal(new CampaignGame(save.campaign).braces, 2)
  assert.ok(!('braces' in readCampaignSave({ ...seed, braces: 4 })))
  assert.ok(!('braces' in readCampaignSave({ ...seed, beat: 2, braces: 3 })))
})
