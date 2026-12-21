import { test } from 'node:test'
import assert from 'node:assert/strict'
import { createCrossbowman } from '../src/harbor.js'
import { CampaignGame, pathY, readCampaignSave } from '../src/campaign.js'
import {
  WEST_KEEP,
  WEST_PORTCULLIS,
  westEntry,
  chainRatchet,
  chainHandle,
  portcullisExit,
} from '../src/westPass.js'
import { decodeBackup, encodeBackup } from '../src/releaseSave.js'
const at = (beat, extra = {}) =>
  new CampaignGame({ chapter: 12, beat, layout: 2, ...extra })
const yAt = (g) => (x) => pathY(g.data.path, x)
test('the ruin obstructs the middle, both lanes fit a player and masonry clips crossbow lines', () => {
  const g = at(2),
    x = -282,
    y = pathY(g.data.path, x)
  assert.equal(g.canStand(x, y, 11), false)
  assert.equal(g.canStand(x, y - 96, 11), true)
  assert.equal(g.canStand(x, y + 96, 11), true)
  const shot = g.crossbowCover({ x, y: y - 96 }, x, y + 96)
  assert.equal(shot.covered, true)
  assert.ok(shot.y < y)
  assert.equal(
    g.crossbowCover({ x, y: y - 96 }, x + 75, pathY(g.data.path, x + 75) - 96)
      .covered,
    false,
  )
  const body = { x: WEST_KEEP.left - 13, y: pathY(g.data.path, WEST_KEEP.left) }
  g.moveBody(body, 300, 0, 11)
  assert.ok(body.x < WEST_KEEP.left)
  // The game must use the clip for damage as well as the preview line.
  for (const covered of [true, false]) {
    const fight = at(2, { westLane: 1 })
    fight.squadStarted = true
    const bow = createCrossbowman(x, y - 96)
    bow.wardBow = true
    fight.enemies.push(bow)
    const px = covered ? x : x + 75
    Object.assign(fight.player, {
      x: px,
      y: pathY(fight.data.path, px) + (covered ? 96 : -96),
    })
    let warning, impact
    for (let i = 0; i < 180 && !impact; i++) {
      const events = fight.step(1 / 60)
      warning ??= events.find((e) => e.type === 'crossbowWarn')
      impact ??= events.find((e) => e.type === 'crossbowShot')
    }
    assert.ok(warning && impact)
    assert.equal(impact.tx, warning.tx)
    assert.equal(impact.ty, warning.ty)
    assert.equal(fight.player.hp === 100, covered)
  }
})
test('both lanes are chosen by walking in, contain distinct real groups and preserve cleared choice', () => {
  for (const lane of [1, 2]) {
    const g = at(2)
    Object.assign(g.player, westEntry(lane, yAt(g)))
    assert.ok(g.step(1 / 60).some((e) => e.type === 'checkpoint'))
    assert.equal(g.westLane, lane)
    const restore = new CampaignGame(
      decodeBackup(encodeBackup({ campaign: g.checkpointState() })).campaign,
    )
    assert.equal(restore.westLane, lane)
    Object.assign(restore.player, { x: restore.target.x, y: restore.target.y })
    restore.step(1 / 60)
    assert.equal(
      restore.enemies.some((e) => e.crossbowman),
      lane === 1,
    )
    assert.equal(
      restore.enemies.some((e) => e.tarshield),
      lane === 2,
    )
    assert.equal(restore.enemies.length, lane === 1 ? 3 : 4)
    restore.enemies.length = 0
    restore.step(1 / 60)
    assert.equal(restore.westLane, lane + 2)
    const cleared = new CampaignGame(restore.checkpointState())
    assert.equal(cleared.westLane, lane + 2)
    assert.equal(cleared.enemies.length, 0)
    assert.ok(cleared.canStand(cleared.player.x, cleared.player.y, 11))
    cleared._respawn([])
    assert.equal(cleared.westLane, lane + 2)
    Object.assign(cleared.player, { x: cleared.target.x, y: cleared.target.y })
    cleared.step(1 / 60)
    assert.equal(cleared.index, 3)
  }
})
test('portcullis cannot be dashed through until the chain is pulled with Guard to the ratchet', () => {
  const g = at(3),
    y = yAt(g)
  assert.equal(g.blocked(WEST_PORTCULLIS, y(WEST_PORTCULLIS)), true)
  assert.equal(g.prompt(), null)
  Object.assign(g.player, chainHandle(g.westChain, y))
  g.act()
  for (let i = 0; i < 60; i++) g.step(1 / 60, { guard: true })
  assert.equal(g.westChain.pull, 0) // holding still does not raise the gate
  // Walking away unguarded releases the handle and the gate is still shut.
  for (let i = 0; i < 40; i++) g.step(1 / 60, { x: -1 })
  assert.equal(g.westChain.engaged, false)
  assert.equal(g.portcullis, false)
  Object.assign(g.player, chainHandle(g.westChain, y))
  g.act()
  const t = chainRatchet(y)
  for (let i = 0; i < 600 && !g.portcullis; i++) {
    g.step(1 / 60, {
      guard: true,
      x: Math.max(-1, (t.x - g.player.x) / 28),
      y: Math.max(-1, Math.min(1, (t.y - g.player.y) / 28)),
    })
  }
  assert.equal(g.portcullis, true)
  assert.equal(g.blocked(WEST_PORTCULLIS, y(WEST_PORTCULLIS)), false)
  const restore = new CampaignGame(
    decodeBackup(encodeBackup({ campaign: g.checkpointState() })).campaign,
  )
  assert.equal(restore.westChain.latched, true)
  assert.deepEqual(restore.checkpoint(), t)
  Object.assign(restore.player, portcullisExit(y))
  restore.step(1 / 60)
  assert.equal(restore.index, 4)
  assert.equal(restore.blocked(WEST_PORTCULLIS, y(WEST_PORTCULLIS)), false)
  assert.equal(
    readCampaignSave({
      chapter: 12,
      beat: 4,
      layout: 2,
      westLane: 3,
      portcullis: true,
    }).portcullis,
    undefined,
  )
  assert.equal(at(3, { circuit: 2 }).portcullis, false)
})
