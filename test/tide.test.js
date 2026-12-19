import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/engine.js'
import {
  DEFAULT_METAL_DAMAGE,
  DEFAULT_METAL_RADIUS,
  MAX_TIDE,
  Tide,
  WET_DURATION,
  createMetal,
  pointInPolygon,
  tideLevelFromChains,
} from '../src/tide.js'

const DT = 1 / 60
const open = () => false
const count = (events, type) => events.filter((e) => e.type === type).length
const approx = (actual, expected, eps = 1e-6, msg) =>
  assert.ok(Math.abs(actual - expected) <= eps, msg ?? `expected ${actual} ≈ ${expected}`)

const rect = (x1, y1, x2, y2) => [
  { x: x1, y: y1 },
  { x: x2, y: y1 },
  { x: x2, y: y2 },
  { x: x1, y: y2 },
]

const enemy = (x, y, extra = {}) => ({
  x,
  y,
  fx: -1,
  fy: 0,
  hp: 10,
  maxHp: 10,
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

test('pointInPolygon handles convex, concave, outside and degenerate polygons', () => {
  const square = rect(0, 0, 100, 100)
  assert.equal(pointInPolygon(50, 50, square), true)
  assert.equal(pointInPolygon(-10, 50, square), false)
  assert.equal(pointInPolygon(110, 50, square), false)

  // U-shape: inside the arms, outside the notch.
  const uShape = [
    { x: 0, y: 0 },
    { x: 100, y: 0 },
    { x: 100, y: 100 },
    { x: 70, y: 100 },
    { x: 70, y: 30 },
    { x: 30, y: 30 },
    { x: 30, y: 100 },
    { x: 0, y: 100 },
  ]
  assert.equal(pointInPolygon(15, 80, uShape), true)
  assert.equal(pointInPolygon(50, 80, uShape), false)
  assert.equal(pointInPolygon(50, 15, uShape), true)

  assert.equal(pointInPolygon(0, 0, [{ x: 0, y: 0 }, { x: 10, y: 10 }]), false)
  assert.equal(pointInPolygon(0, 0, null), false)
})

test('tide level is derived strictly from chains cut (0..3) with no timers', () => {
  assert.equal(MAX_TIDE, 3)
  assert.equal(tideLevelFromChains(-2), 0)
  assert.equal(tideLevelFromChains(0), 0)
  assert.equal(tideLevelFromChains(1), 1)
  assert.equal(tideLevelFromChains(2), 2)
  assert.equal(tideLevelFromChains(3), 3)
  assert.equal(tideLevelFromChains(9), 3)
  assert.equal(tideLevelFromChains(1.9), 1)

  const tide = new Tide({
    levels: {
      0: [{ id: 'puddle-a', points: rect(0, -30, 60, 30) }],
      1: [{ id: 'dock-1', points: rect(-20, -60, 140, 60) }],
      2: [{ id: 'dock-2', points: rect(-40, -100, 200, 100) }],
      3: [{ id: 'harbor-full', points: rect(-100, -160, 300, 160) }],
    },
  })

  assert.equal(tide.level, 0)
  assert.equal(tide.bodyAt(30, 0).id, 'puddle-a')
  assert.equal(tide.inWater(100, 0), false)

  // Advancing time in Game does not change the tide level.
  const g = new Game(open, undefined, { tide })
  stepSeconds(g, 5)
  assert.equal(tide.level, 0)

  // Cutting chains in any order increments level 0 -> 1 -> 2 -> 3.
  const cut = new Set()
  cut.add('crane')
  tide.setChainsCut(cut.size)
  assert.equal(tide.level, 1)
  assert.equal(tide.bodyAt(30, 0).id, 'dock-1', 'level 1 flood supersedes level 0 puddle inside it')
  assert.equal(tide.inWater(100, 0), true)
  assert.equal(tide.inWater(180, 0), false)

  cut.add('east')
  tide.setChainsCut(cut.size)
  assert.equal(tide.level, 2)
  assert.equal(tide.bodyAt(180, 0).id, 'dock-2')
  assert.equal(tide.inWater(260, 0), false)

  cut.add('warehouse')
  tide.setChainsCut(cut.size)
  assert.equal(tide.level, 3)
  assert.equal(tide.bodyAt(260, 0).id, 'harbor-full')
})

test('conduction hits every other enemy in the same water body once and never crosses bodies', () => {
  const tide = new Tide({
    levels: {
      0: [
        { id: 'pool-a', points: rect(50, -50, 350, 50) },
        { id: 'pool-b', points: rect(360, -50, 500, 50) },
      ],
    },
  })
  const g = new Game(open, undefined, { tide })
  g.player.x = 60
  g.player.y = 0

  const a1 = enemy(100, 0) // in pool-a, hit by Q
  const a2 = enemy(260, 0) // in pool-a, outside Q range (170)
  const a3 = enemy(320, 0) // in pool-a, outside Q range (170)
  const b1 = enemy(380, 0) // in pool-b, just across the gap
  const dry = enemy(260, 90) // dry ground
  g.enemies.push(a1, a2, a3, b1, dry)

  const events = g.step(DT, { q: true, aimX: 100, aimY: 0 })

  // Direct Q hit (2 + 1 wet) = 3; conduction (2 + 1 wet) = 3 each, exactly once.
  assert.equal(a1.hp, 7)
  assert.equal(a2.hp, 7)
  assert.equal(a3.hp, 7)
  assert.equal(b1.hp, 10, 'conduction must not cross into another water body')
  assert.equal(dry.hp, 10, 'dry enemy is untouched')
  assert.equal(g.player.hp, 100, 'Kael is never hurt by his own lightning even in pool-a')
  assert.equal(count(events, 'conduct'), 2)
})

test('conduction works for E and R without double-hitting or looping', () => {
  // E (Chain Lightning)
  const tideE = new Tide({
    bodies: [{ id: 'p1', level: 0, points: rect(50, -40, 600, 40) }],
  })
  const gE = new Game(open, undefined, { tide: tideE })
  const e1 = enemy(80, 0)
  const e2 = enemy(180, 0)
  const e3 = enemy(550, 0) // far outside chain link range (150), same water body
  gE.enemies.push(e1, e2, e3)
  const eventsE = gE.step(DT, { e: true })
  assert.equal(e1.hp, 7)
  assert.equal(e2.hp, 7)
  assert.equal(e3.hp, 7)
  assert.equal(count(eventsE, 'conduct'), 1, 'pool conducts once to the unhit enemy only')

  // R (Storm Dominion) with two enemies directly inside the blast and one outside in same pool
  const tideR = new Tide({
    bodies: [{ id: 'p1', level: 0, points: rect(50, -40, 600, 40) }],
  })
  const gR = new Game(open, undefined, { tide: tideR })
  const r1 = enemy(80, 0)
  const r2 = enemy(120, 0)
  const r3 = enemy(550, 0)
  gR.enemies.push(r1, r2, r3)
  const eventsR = gR.step(DT, { r: true, aimX: 100, aimY: 0 })
  assert.equal(r1.hp, 7)
  assert.equal(r2.hp, 7)
  assert.equal(r3.hp, 7)
  assert.equal(count(eventsR, 'conduct'), 1)
  assert.equal(gR.player.hp, 100)
})

test('conduction still fires when the struck enemy dies in water', () => {
  const tide = new Tide({
    bodies: [{ id: 'p1', level: 0, points: rect(50, -40, 400, 40) }],
  })
  const g = new Game(open, undefined, { tide })
  const frail = enemy(90, 0, { hp: 2, maxHp: 2 })
  const far = enemy(360, 0, { hp: 5, maxHp: 5 })
  g.enemies.push(frail, far)

  g.step(DT, { q: true, aimX: 90, aimY: 0 })
  assert.equal(frail.hp, 0)
  assert.equal(far.hp, 2, 'far enemy in the same puddle still took 3 conducted damage')
})

test('wet status lasts 4 seconds after leaving water and adds +1 lightning damage', () => {
  assert.equal(WET_DURATION, 4)
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(50, -40, 150, 40) }],
  })
  const g = new Game(open, undefined, { tide })
  const e = enemy(100, 0)
  g.enemies.push(e)

  // Standing in water refreshes wet to 4 s.
  g.step(DT, {})
  assert.equal(e.inWater, true)
  approx(e.wet, 4)

  // Move onto dry ground and wait 3 s: still wet, takes +1 lightning damage.
  e.x = 300
  e.y = 300
  stepSeconds(g, 3)
  assert.equal(e.inWater, false)
  assert.ok(e.wet > 0.9 && e.wet < 1.1, `expected ~1 s wet left, got ${e.wet}`)

  g.player.x = e.x - 60
  g.player.y = e.y
  g.step(DT, { q: true, aimX: e.x, aimY: e.y })
  assert.equal(e.hp, 7, 'wet enemy takes 2 + 1 = 3 lightning damage')

  // After another 1.1 s on dry land (total > 4 s), wet expires.
  stepSeconds(g, 1.1)
  assert.equal(e.wet, 0)
  assert.equal(tide.isWet(e), false)

  g.cooldowns.q = 0
  g.player.mana = 100
  g.player.x = e.x - 60
  g.player.y = e.y
  g.step(DT, { q: true, aimX: e.x, aimY: e.y })
  assert.equal(e.hp, 5, 'dry enemy takes base 2 lightning damage')

  // Wet bonus does not apply to melee.
  e.wet = 3
  g.player.x = e.x - 40
  g.player.y = e.y
  g.player.attack = 0
  g.step(DT, { attack: true, aimX: e.x, aimY: e.y })
  assert.equal(e.hp, 4, 'melee deals 1 even when wet')
})

test('wet bonus stacks with Storm eliteDamageMult on elites', () => {
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(50, -40, 150, 40) }],
  })
  const g = new Game(open, undefined, { sky: 'storm', tide })
  const elite = enemy(100, 0, { elite: true, hp: 10, maxHp: 10 })
  g.enemies.push(elite)
  g.step(DT, { q: true, aimX: 100, aimY: 0 })
  assert.equal(elite.hp, 6, 'storm elite wet lightning = 2 * 1.5 + 1 = 4')
})

test('metal defaults to radius 90 and damage 2, and single-use crane chain fires once', () => {
  const defaults = createMetal({ id: 'default-metal', x: 0, y: 0 })
  assert.equal(defaults.radius, DEFAULT_METAL_RADIUS)
  assert.equal(defaults.radius, 90)
  assert.equal(defaults.damage, DEFAULT_METAL_DAMAGE)
  assert.equal(defaults.damage, 2)

  // Enemies are outside BOLT_RANGE (260) from Kael while inside crane radius (180).
  const tide = new Tide()
  const crane = tide.addMetal({ id: 'yard-chain', x: 100, y: 0, radius: 180, damage: 2, singleUse: true })
  const g = new Game(open, undefined, { tide })
  g.player.x = -120
  g.player.y = 0 // 220 from crane (inside BOLT_RANGE 260)
  const yard1 = enemy(200, 0, { hp: 8, maxHp: 8 }) // 320 from Kael (outside BOLT_RANGE), 100 from crane
  const yard2 = enemy(250, 0, { hp: 8, maxHp: 8 }) // 370 from Kael, 150 from crane
  const outside = enemy(300, 0, { hp: 8, maxHp: 8 }) // 200 from crane (outside 180)
  g.enemies.push(yard1, yard2, outside)

  const first = g.step(DT, { e: true })
  assert.equal(count(first, 'bolt'), 1)
  assert.equal(count(first, 'metal'), 1)
  assert.equal(crane.used, true)
  assert.equal(yard1.hp, 6)
  assert.equal(yard2.hp, 6)
  assert.equal(outside.hp, 8)
  assert.equal(g.player.hp, 100)

  // Reset cooldown and mana, cast E again: spent single-use crane chain does nothing.
  g.cooldowns.e = 0
  g.player.mana = 100
  g.step(DT, {}) // release E key
  const second = g.step(DT, { e: true })
  assert.equal(count(second, 'metal'), 0)
  assert.equal(count(second, 'bolt'), 0)
  assert.equal(yard1.hp, 6, 'single-use crane chain must not fire twice')
  assert.equal(yard2.hp, 6)
  assert.equal(g.player.mana, 100)
})

test('metal hit via Q and R damages enemies in radius, and reusable mast can fire again', () => {
  const mast = createMetal({ id: 'mast', x: 100, y: 0, radius: 90, damage: 2, singleUse: false })
  const tide = new Tide({ metals: [mast] })
  const g = new Game(open, undefined, { tide })
  const target = enemy(185, 0, { hp: 10, maxHp: 10 }) // 85 from mast (inside 90), outside Q (170)
  g.enemies.push(target)

  const ev1 = g.step(DT, { q: true, aimX: 100, aimY: 0 })
  assert.equal(count(ev1, 'metal'), 1)
  assert.equal(target.hp, 8)

  // Cast R on mast: reusable metal triggers again.
  g.cooldowns.r = 0
  g.player.mana = 100
  const ev2 = g.step(DT, { r: true, aimX: 100, aimY: 0 })
  assert.equal(count(ev2, 'metal'), 1)
  assert.equal(target.hp, 6)
})

test('without a tide model, Game keeps original Chapter 1-2 lightning behaviour', () => {
  const g = new Game(open)
  assert.equal(g.tide, null)
  const e = enemy(100, 0, { hp: 10, maxHp: 10, wet: 4 })
  g.enemies.push(e)
  g.step(DT, { q: true, aimX: 100, aimY: 0 })
  assert.equal(e.hp, 8, 'no wet bonus when tide is not attached')
})
