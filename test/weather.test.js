import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/engine.js'
import {
  SKIES,
  WEATHER_RAMP_TIME,
  cooldownMultiplier,
  getWeather,
  isSky,
  lerpWeather,
} from '../src/weather.js'

const DT = 1 / 60
const open = () => false
const count = (events, type) => events.filter((e) => e.type === type).length
const approx = (actual, expected, eps = 1e-6, msg) =>
  assert.ok(Math.abs(actual - expected) <= eps, msg ?? `expected ${actual} ≈ ${expected}`)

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

const stepSeconds = (game, seconds, input = {}) => {
  const frames = Math.round(seconds / DT)
  const events = []
  for (let i = 0; i < frames; i++) events.push(...game.step(DT, input))
  return events
}

test('baseline matches the original Chapter 1-2 constants exactly', () => {
  const b = getWeather('baseline')
  assert.equal(b.qCooldownMult, 1)
  assert.equal(b.eCooldownMult, 1)
  assert.equal(b.rCooldownMult, 1)
  assert.equal(b.manaRegen, 6)
  assert.equal(b.boltTargets, 4)
  assert.equal(b.stormRadius, 170)
  assert.equal(b.stormCost, 40)
  assert.equal(b.eliteDamageMult, 1)

  const g = new Game(open)
  assert.equal(g.sky, 'baseline')
  assert.equal(g.lightningDisabled, false)
  g.enemies.push(enemy(80, 0), enemy(150, 0), enemy(230, 0), enemy(340, 0), enemy(435, 0))
  const eEvents = g.step(DT, { e: true })
  assert.equal(count(eEvents, 'bolt'), 4)
  assert.equal(g.player.mana, 75)
  assert.equal(g.cooldowns.e, 5)

  g.step(DT, {})
  g.step(DT, { q: true })
  assert.equal(g.cooldowns.q, 3)

  g.player.mana = 100
  g.enemies.push(enemy(169, 0, { hp: 2 }), enemy(171, 0, { hp: 2 }))
  g.step(DT, { r: true, aimX: 0, aimY: 0 })
  assert.equal(g.cooldowns.r, 12)
  assert.equal(g.player.mana, 60)
  assert.equal(g.enemies.length, 2, 'enemy at 171 is outside baseline radius 170')

  g.player.mana = 0
  stepSeconds(g, 1)
  approx(g.player.mana, 6)
})

test('all six skies report the specified cooldown multipliers and Storm Dominion costs', () => {
  const expected = {
    clear: [1.5, 1.5, 1.5, 4, 3, 140, 40, 1],
    baseline: [1, 1, 1, 6, 4, 170, 40, 1],
    rain: [0.8, 0.8, 0.8, 8, 5, 190, 35, 1.25],
    storm: [0.5, 0.5, 0.5, 12, 6, 230, 25, 1.5],
    snow: [1.3, 1.3, 1.3, 5, 4, 160, 40, 1],
    indoors: [1, 2, 2, 4, 3, 120, 40, 1],
  }
  assert.deepEqual(Object.keys(SKIES).sort(), Object.keys(expected).sort())

  for (const [sky, [qm, em, rm, regen, targets, radius, cost, eliteMult]] of Object.entries(
    expected,
  )) {
    assert.equal(isSky(sky), true)
    const w = getWeather(sky)
    assert.equal(cooldownMultiplier(w, 'q'), qm, `${sky} Q mult`)
    assert.equal(cooldownMultiplier(w, 'e'), em, `${sky} E mult`)
    assert.equal(cooldownMultiplier(w, 'r'), rm, `${sky} R mult`)
    assert.equal(cooldownMultiplier(w, 'space'), 1, `${sky} dash mult`)
    assert.equal(w.manaRegen, regen, `${sky} manaRegen`)
    assert.equal(w.boltTargets, targets, `${sky} boltTargets`)
    assert.equal(w.stormRadius, radius, `${sky} stormRadius`)
    assert.equal(w.stormCost, cost, `${sky} stormCost`)
    assert.equal(w.eliteDamageMult, eliteMult, `${sky} eliteDamageMult`)

    const g = new Game(open, undefined, { sky })
    g.enemies.push(enemy(80, 0, { hp: 10, maxHp: 10 }))
    g.step(DT, { q: true, e: true, r: true, aimX: 0, aimY: 0 })
    approx(g.cooldowns.q, 3 * qm, 1e-9, `${sky} actual Q cooldown`)
    approx(g.cooldowns.e, 5 * em, 1e-9, `${sky} actual E cooldown`)
    approx(g.cooldowns.r, 12 * rm, 1e-9, `${sky} actual R cooldown`)
    approx(g.player.mana, 100 - 20 - 25 - cost, 1e-9, `${sky} actual Storm Dominion cost`)
  }

  assert.equal(isSky('tornado'), false)
  assert.equal(getWeather('tornado'), SKIES.baseline)
  assert.equal(new Game(open, undefined, { sky: 'tornado' }).sky, 'baseline')
})

test('indoors only slows E and R while Q and dash stay at x1', () => {
  const g = new Game(open, undefined, { sky: 'indoors' })
  g.enemies.push(enemy(80, 0, { hp: 10, maxHp: 10 }))
  g.step(DT, { q: true, e: true, r: true, space: true, aimX: 0, aimY: 0 })
  assert.equal(g.cooldowns.q, 3)
  assert.equal(g.cooldowns.e, 10)
  assert.equal(g.cooldowns.r, 24)
  assert.equal(g.cooldowns.space, 1.2)
})

test('sky change ramps smoothly over 8 s and reaches the exact target', () => {
  assert.equal(WEATHER_RAMP_TIME, 8)
  const g = new Game(open, undefined, { sky: 'baseline' })
  g.setSky('storm')

  assert.equal(g.sky, 'storm')
  assert.equal(g.weather.manaRegen, 6, 'does not jump immediately')

  stepSeconds(g, 4)
  approx(g.weather.manaRegen, 9, 1e-4)
  approx(g.weather.stormCost, 32.5, 1e-4)
  approx(g.weather.stormRadius, 200, 1e-4)
  approx(g.weather.qCooldownMult, 0.75, 1e-4)

  stepSeconds(g, 4)
  assert.deepEqual(g.weather, SKIES.storm)
  assert.equal(lerpWeather(SKIES.baseline, SKIES.storm, 0), SKIES.baseline)
  assert.equal(lerpWeather(SKIES.baseline, SKIES.storm, 1), SKIES.storm)
})

test('running cooldowns follow the new multiplier from their remaining time', () => {
  const instant = new Game(open, undefined, { sky: 'baseline' })
  instant.cooldowns.q = 3
  instant.cooldowns.e = 4
  instant.cooldowns.r = 10
  instant.cooldowns.space = 1.2
  instant.setSky('storm', 0)
  approx(instant.cooldowns.q, 1.5)
  approx(instant.cooldowns.e, 2)
  approx(instant.cooldowns.r, 5)
  approx(instant.cooldowns.space, 1.2, 1e-9, 'dash cooldown is unaffected by weather')

  const ramping = new Game(open, undefined, { sky: 'baseline' })
  ramping.cooldowns.r = 12
  ramping.setSky('storm')
  stepSeconds(ramping, 4)
  // Without scaling, 12 s minus 4 s would be 8 s; ramping toward x0.5 pulls it well below 8 s.
  assert.ok(ramping.cooldowns.r < 6, `expected < 6 s remaining, got ${ramping.cooldowns.r}`)
  // Analytical solution for b(t) = 12 - integral_0^t ds/(1 - s/16), cd(4) = b(4)*0.75.
  const expectedR = (12 + 16 * Math.log(0.75)) * 0.75
  approx(ramping.cooldowns.r, expectedR, 0.05)

  const indoors = new Game(open, undefined, { sky: 'baseline' })
  indoors.cooldowns.q = 3
  indoors.cooldowns.e = 5
  indoors.setSky('indoors', 0)
  assert.equal(indoors.cooldowns.q, 3, 'Q stays unchanged when entering indoors')
  assert.equal(indoors.cooldowns.e, 10, 'E doubles when entering indoors')
})

test('lightning-disabled rule blocks Q, E and R while melee and dash still work', () => {
  const g = new Game(open, undefined, { sky: 'storm', lightningDisabled: true })
  g.enemies.push(enemy(0, 30, { hp: 2 }))

  const events = g.step(DT, { q: true, e: true, r: true, aimX: 0, aimY: 30 })
  assert.equal(count(events, 'thunder'), 0)
  assert.equal(count(events, 'bolt'), 0)
  assert.equal(count(events, 'storm'), 0)
  assert.equal(g.player.mana, 100)
  assert.deepEqual(g.cooldowns, { q: 0, e: 0, r: 0, space: 0 })
  assert.equal(g.enemies[0].hp, 2)

  const attackEvents = g.step(DT, { attack: true })
  assert.equal(count(attackEvents, 'slash'), 1)
  const dashEvents = g.step(DT, { space: true, x: 1, y: 0 })
  assert.equal(count(dashEvents, 'dash'), 1)
})

test('storm lightning damage multiplier applies only to bosses, elites and wardens', () => {
  const g = new Game(open, undefined, { sky: 'storm' })
  g.enemies.push(
    enemy(80, 0, { hp: 10, maxHp: 10 }),
    enemy(120, 0, { hp: 10, maxHp: 10, boss: true }),
    enemy(140, 0, { hp: 10, maxHp: 10, elite: true }),
    enemy(160, 0, { hp: 10, maxHp: 10, warden: true }),
  )

  g.step(DT, { r: true, aimX: 120, aimY: 0 })
  assert.equal(g.enemies[0].hp, 8, 'regular enemy takes base 2')
  assert.equal(g.enemies[1].hp, 7, 'boss takes 2 * 1.5 = 3')
  assert.equal(g.enemies[2].hp, 7, 'elite takes 2 * 1.5 = 3')
  assert.equal(g.enemies[3].hp, 7, 'warden takes 2 * 1.5 = 3')
})
