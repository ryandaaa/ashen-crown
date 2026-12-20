import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave } from '../src/campaign.js'
import { decodeBackup, encodeBackup } from '../src/releaseSave.js'
import {
  CHOIR_LATCH,
  CHOIR_MIRRORS,
  relayBeams,
  relayTarget,
  relayTurn,
} from '../src/choirRelay.js'

const start = { chapter: 6, layout: 2, beat: 4 }

test('The latch receives the light only when both mirrors are aligned', () => {
  for (let relay = 0; relay < 9; relay++) {
    const lit = relayBeams(relay).at(-1) === CHOIR_LATCH
    assert.equal(lit, relay === 5)
    assert.equal(lit, relayTarget(relay) === CHOIR_LATCH)
  }
  assert.deepEqual([0, 1, 2, 5].map(relayTurn), [1, 2, 5, 5])
})

test('The existing choir circuit resumes at the corresponding dial and backups preserve it', () => {
  assert.equal(
    new CampaignGame({ ...start, circuit: 1 }).target,
    CHOIR_MIRRORS[1],
  )
  assert.equal(new CampaignGame({ ...start, circuit: 2 }).target, CHOIR_LATCH)
  assert.ok(!('relay' in readCampaignSave({ ...start, relay: 200 })))
  assert.ok(!('relay' in readCampaignSave({ ...start, beat: 5, relay: 5 })))
  const save = decodeBackup(encodeBackup({ campaign: { ...start, relay: 2 } }))
  assert.equal(new CampaignGame(save.campaign).relay, 2)
})

test('A dark latch cannot advance the chapter; the lit latch restores a normal checkpoint', () => {
  const game = new CampaignGame(start)
  Object.assign(game.player, CHOIR_LATCH)
  assert.deepEqual(game.act(), [])
  for (let i = 0; i < 4; i++) {
    assert.equal(game.blocked(game.target.x, game.target.y), false)
    Object.assign(game.player, game.target)
    assert.ok(game.act().some((e) => e.type === 'checkpoint'))
  }
  assert.equal(game.index, 5)
  const after = game.checkpointState()
  assert.ok(!('relay' in after))
  assert.equal(new CampaignGame(after).beat.item, 'plate')
})
