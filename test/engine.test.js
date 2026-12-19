import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/engine.js'

const DT = 1 / 60
const open = () => false

const count = (events, type) => events.filter((e) => e.type === type).length

const run = (game, frames, input = {}) => {
  const events = []
  for (let i = 0; i < frames; i++) events.push(...game.step(DT, input))
  return events
}

const enemy = (x, y, extra = {}) => ({
  x,
  y,
  fx: 0,
  fy: -1,
  hp: 2,
  maxHp: 2,
  moving: false,
  attack: 0,
  windup: 0,
  hit: 0,
  ...extra,
})

test('encounter progresses through waves 1, 2, then clears to wave 3', () => {
  const g = new Game(open)
  g.player.x = 700

  const first = g.step(DT, {})
  assert.equal(g.wave, 1)
  assert.equal(g.enemies.length, 5)
  assert.ok(first.some((e) => e.type === 'wave' && e.amount === 1))
  for (const e of g.enemies) {
    assert.ok(e.x >= 760 && e.x <= 1285 && e.y >= -215 && e.y <= 215, 'spawn stays in box')
  }

  g.enemies.length = 0
  const second = g.step(DT, {})
  assert.equal(g.wave, 2)
  assert.equal(g.enemies.length, 8)
  assert.ok(second.some((e) => e.type === 'wave' && e.amount === 2))

  g.enemies.length = 0
  const third = g.step(DT, {})
  assert.equal(g.wave, 3)
  assert.equal(count(third, 'clear'), 1)
})

test('melee hit that drops an enemy emits death and counts a kill', () => {
  const g = new Game(open)
  g.enemies.push(enemy(0, 30, { hp: 1 }))

  const events = g.step(DT, { attack: true })
  assert.equal(count(events, 'death'), 1)
  assert.equal(g.kills, 1)
  assert.equal(g.enemies.length, 0)
})

test('guard pressed just before impact parries the enemy swing', () => {
  const g = new Game(open)
  g.enemies.push(enemy(0, 30, { windup: 0.01 }))

  const events = []
  for (let f = 0; f < 20; f++) events.push(...g.step(DT, { guard: f === 5 }))

  assert.equal(count(events, 'parry'), 1)
  assert.equal(count(events, 'hurt'), 0)
  assert.equal(g.player.hp, 100)
})

test('without guard the same swing hurts the player', () => {
  const g = new Game(open)
  g.enemies.push(enemy(0, 30, { windup: 0.01 }))

  const events = run(g, 20)

  assert.equal(count(events, 'parry'), 0)
  assert.equal(events.find((e) => e.type === 'hurt').amount, 14)
  assert.equal(g.player.hp, 86)
})

test('dash moves farther than walking, grants invulnerability, and ends', () => {
  const g = new Game(open)

  const events = g.step(DT, { space: true, x: 1, y: 0 })
  assert.equal(count(events, 'dash'), 1)
  assert.ok(g.player.x > 9, 'one dash frame covers more ground than walking (3.6 px)')
  assert.ok(g.player.dash > 0.2)
  assert.ok(g.player.invuln >= 0.25)

  run(g, 15)
  assert.equal(g.player.dash, 0)
})

test('dash cooldown blocks repeat presses until 1.2 s have passed', () => {
  const g = new Game(open)
  let dashes = count(g.step(DT, { space: true }), 'dash')
  assert.ok(g.cooldowns.space > 1.1 && g.cooldowns.space <= 1.2)

  run(g, 30)
  dashes += count(g.step(DT, { space: true }), 'dash')
  assert.equal(dashes, 1, 'press during cooldown is ignored')

  run(g, 50)
  dashes += count(g.step(DT, { space: true }), 'dash')
  assert.equal(dashes, 2, 'press after cooldown dashes again')
})

test('death respawns the player at the origin with full stats and reset cooldowns', () => {
  const g = new Game(open)
  g.player.x = 300
  g.player.y = -50
  g.player.hp = 0
  g.player.mana = 10
  g.cooldowns.q = 2

  const events = g.step(DT, {})
  assert.equal(count(events, 'respawn'), 1)
  assert.deepEqual([g.player.x, g.player.y], [0, 0])
  assert.equal(g.player.hp, 100)
  assert.equal(g.player.mana, 100)
  assert.equal(g.cooldowns.q, 0)
})

test('respawn mid-encounter resets the wave and removes enemies silently', () => {
  const g = new Game(open)
  g.wave = 1
  g.enemies.push(enemy(900, 0))
  g.player.hp = 0

  const events = g.step(DT, {})
  assert.equal(g.wave, 0)
  assert.equal(g.enemies.length, 0)
  assert.equal(count(events, 'death'), 0)
  assert.equal(g.kills, 0)
})

test('respawn after a cleared encounter keeps wave 3', () => {
  const g = new Game(open)
  g.wave = 3
  g.player.hp = 0

  g.step(DT, {})
  assert.equal(g.wave, 3)
})

test('the west bank does not trigger the ambush even when the river turns east', () => {
  const g = new Game(open, (x, y) => x > 460 + 1.3 * y)
  g.player.x = 700
  g.player.y = 350
  run(g, 4)
  assert.equal(g.wave, 0)
  g.player.y = -60
  run(g, 1)
  assert.equal(g.wave, 1)
})

test('chain lightning needs a target and cannot hit a guard twice', () => {
  const g = new Game(open)
  g.step(DT, { e: true })
  assert.equal(g.player.mana, 100)
  assert.equal(g.cooldowns.e, 0)
  g.step(DT, {})
  for (const x of [80, 150, 230, 340, 435]) g.enemies.push(enemy(x, 0))
  const events = g.step(DT, { e: true })
  assert.equal(count(events, 'bolt'), 4)
  assert.equal(g.kills, 4)
  assert.equal(g.player.mana, 75)
  assert.equal(g.cooldowns.e, 5)
})

test('a dash cannot tunnel through a narrow obstacle', () => {
  const g = new Game((x) => x > 33 && x < 41)
  run(g, 15, { x: 1, space: true })
  assert.ok(g.player.x <= 28)
})
