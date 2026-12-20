import assert from 'node:assert/strict'
import { test } from 'node:test'
import { IronholdGame } from '../src/ironhold.js'
import { stepBackwash, WASH } from '../src/backwash.js'

const DT = 1 / 60
const start = (player = {}) => {
  const game = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  Object.assign(game.player, { x: 1800, y: 60, ...player })
  return game
}
function ticks(game, seconds, events = []) {
  for (let i = 0; i < Math.round(seconds / DT); i++)
    stepBackwash(game, DT, events)
  return events
}

test('warning precedes the westbound front; waiting in water costs mana once per wash', () => {
  const g = start()
  const events = ticks(g, WASH.warning - 0.1)
  assert.equal(g.backwash.warning, true)
  assert.equal(g.backwash.x, WASH.east)
  assert.ok(events.some(({ type }) => type === 'notice'))
  assert.equal(g.player.mana, 100)
  ticks(g, 0.85, events)
  assert.equal(g.player.mana, 88)
  assert.ok(Math.abs(g.player.x - 1734) < 1e-6)
  assert.equal(
    events.filter(({ type, hero }) => type === 'washSplash' && hero).length,
    1,
  )
  ticks(g, 2, events)
  assert.ok(Math.abs(g.player.x - 1734) < 1e-6)
  assert.equal(g.player.mana, 88)
})

test('Guard braces; dash, high ground and channel edges avoid the same crest', () => {
  for (const player of [
    { guard: true },
    { dash: 1 },
    { perch: 'gangway' },
    { y: WASH.north - 16 },
  ]) {
    const g = start(player)
    const events = ticks(g, 2)
    assert.equal(g.player.x, 1800)
    assert.equal(g.player.mana, 100)
    assert.equal(
      events.some(({ type }) => type === 'washBrace'),
      player.guard === true,
    )
  }
})

test('surge also scatters loyalists in the water without moving raised crossbowmen', () => {
  const g = start({ guard: true })
  const guard = g.enemies.find((e) => e.x === 705)
  assert.ok(guard)
  Object.assign(guard, { x: 1800, y: 30 })
  const archer = g.enemies.find((e) => e.crossbowman)
  const { x, y } = archer
  ticks(g, 2)
  assert.equal(guard.x, 1692)
  assert.deepEqual({ x: archer.x, y: archer.y }, { x, y })
  assert.equal(guard.hp, guard.maxHp)
})

test('ferry boarding and death clear the transient surge without changing saves', () => {
  const g = start()
  ticks(g, 2)
  assert.ok(g.backwash)
  g.player.hp = 0
  assert.ok(g.step(DT, {}).some(({ type }) => type === 'respawn'))
  assert.equal(g.stage, 'run')
  assert.equal(g.backwash, null)
  Object.assign(g.player, { x: 1800, y: 60 })
  ticks(g, 0.5)
  assert.ok(g.backwash)
  g.takeAction('boardBoat')
  assert.equal(g.stage, 'boat')
  assert.equal(g.backwash, null)
})
