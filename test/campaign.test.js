import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAMPAIGN, INTERLUDES } from '../src/campaignData.js'
import { CampaignGame, nextCampaignSegment, readCampaignSave } from '../src/campaign.js'
const at = (chapter, beat, memory = null) => new CampaignGame({ chapter, memory, beat })

test('legacy and malformed late-campaign saves fall through; valid checkpoints survive', () => {
  for (const s of [
    null,
    { stage: 'complete' },
    { chapter: 13, beat: 0 },
    { chapter: 9, beat: 0, memory: 8 },
    { chapter: 4, beat: 90 },
    { chapter: 4, beat: -1 },
  ])
    assert.equal(readCampaignSave(s), null)
  const s = at(9, 6).checkpointState()
  assert.deepEqual(new CampaignGame(s).checkpointState(), s)
  assert.ok(at(9, 6).items.has('treaty'))
  assert.equal(at(9, 6).items.has('flour'), false)
})

test('the late campaign traverses all nine main chapters and twelve memories before credits', () => {
  let s = { chapter: 4, memory: 2, beat: 0 }
  const main = [],
    memory = []
  while (s) {
    if (s.memory) memory.push(s.memory)
    else main.push(s.chapter)
    s = nextCampaignSegment(s)
  }
  assert.deepEqual(main, [4, 5, 6, 7, 8, 9, 10, 11, 12])
  assert.deepEqual(memory, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'chapel', 12])
})

test('each objective advances to a restorable checkpoint; starting before a trigger does not clear combat', () => {
  for (const [key, data] of Object.entries(CAMPAIGN)) {
    const chapter = Number(key),
      game = at(chapter, 0)
    for (const [i, beat] of data.beats.entries()) {
      assert.equal(game.index, i)
      assert.ok(game.objective()[0].includes(beat.name))
      assert.equal(game.blocked(game.target.x, game.target.y), false)
      Object.assign(game.player, game.target)
      if (beat.kind === 'talk') {
        assert.ok(game.speak().length)
        assert.deepEqual(game.step(1 / 60), [])
        game.advance([])
      } else if (['clash', 'hold'].includes(beat.kind)) {
        game.step(1 / 60)
        assert.equal(game.index, i)
        assert.ok(game.enemies.length > 0)
        // Resolve encounter state independently of enemy balancing.
        game.enemies.length = 0
        for (let j = 0; j < Math.max(2, (beat.seconds || 0) * 60 + 2) && game.index === i; j++)
          game.step(1 / 60)
      } else if (['use', 'collect', 'deliver'].includes(beat.kind)) game.act()
      else game.step(1 / 60, { guard: true })
      assert.equal(game.index, i + 1, `chapter ${chapter} objective ${beat.name}`)
      const loaded = new CampaignGame(game.checkpointState())
      assert.equal(loaded.index, i + 1)
      assert.equal(loaded.blocked(loaded.player.x, loaded.player.y), false)
    }
  }
})

test('night memories and the market disallow combat without a failure reset', () => {
  for (const k of Object.keys(INTERLUDES)) {
    const id = k === 'chapel' ? k : Number(k)
    const game = at(id === 'chapel' ? 12 : Math.max(4, id), 0, id)
    for (let i = 0; i < game.data.beats.length; i++) {
      Object.assign(game.player, game.target)
      const b = game.beat
      if (b.kind === 'talk') {
        assert.ok(game.speak().length)
        game.advance([])
      } else if (b.kind === 'use') game.act()
      else
        game.step(1 / 60, {
          guard: true,
          attack: true,
          q: true,
          e: true,
          r: true,
        })
      assert.equal(game.index, i + 1)
      assert.equal(game.player.mana, 100)
      assert.equal(game.enemies.length, 0)
    }
  }
  const market = at(11, 0)
  assert.equal(
    market.step(0.016, { q: true, r: true, attack: true }).some((e) => e.type === 'slash'),
    false,
  )
})

test('death restores the current checkpoint and resets only the unfinished encounter', () => {
  const game = at(12, 1)
  Object.assign(game.player, game.target)
  game.step(1 / 60)
  assert.ok(game.enemies.length)
  const events = []
  game._respawn(events)
  assert.equal(game.index, 1)
  assert.deepEqual({ x: game.player.x, y: game.player.y }, game.checkpoint())
  assert.equal(game.enemies.length, 0)
  assert.equal(game.squadStarted, false)
  assert.equal(game.held, 0)
  assert.equal(events[0].type, 'respawn')
})

test('scripted combat clears each late encounter using real engine damage', () => {
  for (const [chapter, data] of Object.entries(CAMPAIGN)) {
    for (const [index, beat] of data.beats.entries()) {
      if (!['clash', 'hold'].includes(beat.kind)) continue
      const g = at(Number(chapter), index)
      for (let turn = 1; turn <= 5400 && g.index === index; turn++) {
        if (!g.squadStarted) Object.assign(g.player, g.target)
        const p = g.player
        const e = g.enemies.reduce(
          (nearest, enemy) =>
            !nearest ||
            Math.hypot(enemy.x - p.x, enemy.y - p.y) < Math.hypot(nearest.x - p.x, nearest.y - p.y)
              ? enemy
              : nearest,
          null,
        )
        const x = e ? e.x + (e.tarshield ? 22 : 0) : g.target.x
        const y = e ? e.y : g.target.y
        g.step(1 / 60, {
          x: Math.abs(x - p.x) > 28 ? Math.sign(x - p.x) : 0,
          y: Math.abs(y - p.y) > 22 ? Math.sign(y - p.y) : 0,
          aimX: e?.x,
          aimY: e?.y,
          attack: true,
          q: turn % 9 === 0,
          e: turn % 11 === 0,
          r: turn % 13 === 0,
          guard: turn % 24 < 13,
        })
      }
      assert.equal(g.index, index + 1, `chapter ${chapter}: ${beat.name}`)
    }
  }
})
