import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave, pathY } from '../src/campaign.js'
import { NORTH_CUTS, NORTH_BARRIER, NORTH_STOPS } from '../src/northPass.js'
import { encodeBackup, decodeBackup } from '../src/releaseSave.js'

const at = (north) =>
  new CampaignGame({ chapter: 9, beat: 1, layout: 2, north })
const yAt = (g, x) => pathY(g.data.path, x)
test('the stone wall, frozen cut and supply gate have real collision, including dash-size moves', () => {
  const g = at(0)
  for (const cut of NORTH_CUTS) {
    const actor = { x: cut.x - cut.half - 14, y: yAt(g, cut.x) }
    g.moveBody(actor, 140, 0, 11)
    assert.ok(actor.x < cut.x - cut.half, JSON.stringify(actor))
    assert.equal(g.canStand(cut.x, yAt(g, cut.x) + cut.gap, 11), true)
    assert.equal(g.canStand(cut.x, yAt(g, cut.x), 11), false)
  }
  assert.equal(g.blocked(NORTH_BARRIER, yAt(g, NORTH_BARRIER)), true)
  const old = new CampaignGame({ chapter: 9, beat: 2, layout: 2 })
  assert.equal(old.blocked(NORTH_BARRIER, yAt(old, NORTH_BARRIER)), false)
  assert.ok(old.items.has('flour'))
})
test('every saved road stop is valid, portable and spawns at a walkable checkpoint', () => {
  for (let n = 0; n < NORTH_STOPS.length; n++) {
    const g = at(n)
    assert.ok(g.canStand(g.player.x, g.player.y, 11), JSON.stringify(g.player))
    assert.ok(g.canStand(g.target.x, g.target.y, 11))
    const save = g.checkpointState()
    assert.deepEqual(
      decodeBackup(encodeBackup({ campaign: save })).campaign,
      save,
    )
    assert.deepEqual(new CampaignGame(save).target, g.target)
  }
  assert.equal(
    readCampaignSave({ chapter: 9, beat: 1, layout: 2, north: 99 }).north,
    undefined,
  )
  assert.equal(
    readCampaignSave({ chapter: 8, beat: 1, layout: 2, north: 5 }).north,
    undefined,
  )
  assert.equal(
    readCampaignSave({ chapter: 9, beat: 8, layout: 2, cargo: 1, north: 6 })
      .north,
    undefined,
  )
})
test('two finite stationed squads, no advance until cleared; final lever opens gate only nearby', () => {
  for (const n of [2, 5]) {
    const g = at(n)
    Object.assign(g.player, { x: g.target.x, y: g.target.y })
    g.step(1 / 60)
    assert.equal(g.enemies.length, 4)
    for (let i = 0; i < 30; i++) g.step(1 / 60)
    assert.equal(g.north, n)
    assert.equal(g.enemies.length, 4)
    g.enemies.length = 0
    assert.ok(g.step(1 / 60).some((e) => e.type === 'checkpoint'))
    assert.equal(g.north, n + 1)
    const restored = new CampaignGame(g.checkpointState())
    assert.equal(restored.enemies.length, 0)
    assert.equal(restored.north, n + 1)
    const events = []
    restored._respawn(events)
    assert.equal(restored.north, n + 1)
    assert.deepEqual({ x: restored.player.x, y: restored.player.y }, restored.checkpoint())
    assert.equal(restored.squadStarted, false)
  }
  const g = at(6)
  assert.equal(g.prompt(), null)
  assert.equal(g.act().length, 0)
  Object.assign(g.player, { x: g.target.x, y: g.target.y })
  assert.equal(g.blocked(NORTH_BARRIER, yAt(g, NORTH_BARRIER)), true)
  assert.match(g.prompt().name, /bar/)
  assert.ok(g.act().some((e) => e.type === 'checkpoint'))
  assert.equal(g.index, 2)
  assert.equal(g.blocked(NORTH_BARRIER, yAt(g, NORTH_BARRIER)), false)
  assert.ok(g.items.has('flour'))
})
