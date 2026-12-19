import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/engine.js'
import { Tide } from '../src/tide.js'
import {
  HOOKMAN_HP,
  HOOKMAN_PARRY_STAGGER,
  HOOKMAN_PULL,
  HOOKMAN_RANGE,
  HOOKMAN_WINDUP,
  NETTER_HP,
  NETTER_RANGE,
  NET_DURATION,
  NET_SLOW_MULT,
  SERGEANT_HP,
  createHookman,
  createNetter,
  createSergeant,
  sergeantHit,
} from '../src/harbor.js'

const DT = 1 / 60
const open = () => false
const count = (events, type) => events.filter((e) => e.type === type).length
const approx = (actual, expected, eps = 1e-3, msg) =>
  assert.ok(Math.abs(actual - expected) <= eps, msg ?? `expected ${actual} ≈ ${expected}`)

const rect = (x1, y1, x2, y2) => [
  { x: x1, y: y1 },
  { x: x2, y: y1 },
  { x: x2, y: y2 },
  { x: x1, y: y2 },
]

const stepSeconds = (game, seconds, input = {}) => {
  const frames = Math.round(seconds / DT)
  const events = []
  for (let i = 0; i < frames; i++) events.push(...game.step(DT, input))
  return events
}

// ---------------------------------------------------------------------------
// Netter
// ---------------------------------------------------------------------------

test('netter has HP 2 and throws a net from range 160 that slows Kael by 50% for 1.5 s', () => {
  assert.equal(NETTER_HP, 2)
  assert.equal(NETTER_RANGE, 160)
  assert.equal(NET_SLOW_MULT, 0.5)
  assert.equal(NET_DURATION, 1.5)

  const g = new Game(open)
  const netter = createNetter(155, 0)
  g.enemies.push(netter)

  // Windup resolves and nets Kael.
  const events = stepSeconds(g, 0.7)
  assert.equal(count(events, 'net'), 1)
  assert.ok(g.player.netted > 1.3 && g.player.netted <= 1.5)

  // Compare netted walking speed against normal walking speed.
  const gNormal = new Game(open)
  stepSeconds(gNormal, 0.2, { x: -1, y: 0 })

  const gNetted = new Game(open)
  gNetted.player.netted = 1.5
  stepSeconds(gNetted, 0.2, { x: -1, y: 0 })
  approx(Math.abs(gNetted.player.x), Math.abs(gNormal.player.x) * 0.5, 0.5)

  // Net expires after 1.5 s.
  stepSeconds(gNetted, 1.4)
  assert.equal(gNetted.player.netted, 0)
})

test('dashing breaks the net immediately', () => {
  const g = new Game(open)
  g.player.netted = 1.5

  const events = g.step(DT, { space: true, x: 1, y: 0 })
  assert.equal(count(events, 'netBreak'), 1)
  assert.equal(count(events, 'dash'), 1)
  assert.equal(g.player.netted, 0)
})

// ---------------------------------------------------------------------------
// Hookman
// ---------------------------------------------------------------------------

test('hookman has HP 3, winds up for 0.7 s, and pulls Kael 80 units toward himself', () => {
  assert.equal(HOOKMAN_HP, 3)
  assert.equal(HOOKMAN_WINDUP, 0.7)
  assert.equal(HOOKMAN_PULL, 80)

  const g = new Game(open)
  const hook = createHookman(120, 0)
  g.enemies.push(hook)

  // First frame starts windup; at 0.5 s still winding up, Kael not pulled yet.
  g.step(DT, {})
  assert.ok(hook.windup > 0.65 && hook.windup <= 0.7)
  stepSeconds(g, 0.5)
  assert.equal(g.player.x, 0)

  // Finish the remaining windup: hook fires and pulls Kael 80 units toward hookman.
  const events = stepSeconds(g, 0.25)
  assert.equal(count(events, 'hook'), 1)
  approx(g.player.x, 80, 1e-2)
  assert.equal(hook.poleBroken, false)
})

test('hookman does not pull beyond his own position when Kael is closer than 80', () => {
  const g = new Game(open)
  const hook = createHookman(50, 0)
  g.enemies.push(hook)

  stepSeconds(g, 0.8)
  approx(g.player.x, 50, 1e-2)
})

test('timely parry breaks the hook pole and staggers hookman for 2 s', () => {
  assert.equal(HOOKMAN_PARRY_STAGGER, 2)
  const g = new Game(open)
  const hook = createHookman(110, 0)
  g.enemies.push(hook)

  // Advance close to the end of the 0.7 s windup, then press guard to parry.
  stepSeconds(g, 0.6)
  const events = []
  for (let i = 0; i < 15; i++) events.push(...g.step(DT, { guard: i === 0 }))

  assert.equal(count(events, 'parry'), 1)
  assert.equal(count(events, 'hookBreak'), 1)
  assert.equal(count(events, 'hook'), 0)
  assert.equal(hook.poleBroken, true)
  assert.equal(g.player.x, 0, 'parried hook does not pull Kael')

  // Verify hookman remains staggered for the rest of the 2 s window.
  const startX = hook.x
  stepSeconds(g, 1.5)
  assert.equal(hook.x, startX, 'still staggered and unable to move or attack')
  assert.equal(hook.windup, 0)
})

test('hookman takes hits from behind even during windup', () => {
  const g = new Game(open)
  const hook = createHookman(40, 0)
  g.enemies.push(hook)
  g.step(DT, {}) // starts windup facing west toward player at 0
  assert.equal(hook.fx, -1)

  // Place Kael behind the hookman (east side) and swing.
  g.player.x = 75
  g.player.y = 0
  g.step(DT, { attack: true, aimX: 40, aimY: 0 })
  assert.equal(hook.hp, 2)
})

test('hookman outside HOOKMAN_RANGE chases instead of hooking', () => {
  const g = new Game(open)
  const hook = createHookman(HOOKMAN_RANGE + 80, 0)
  g.enemies.push(hook)
  const startX = hook.x
  g.step(DT, {})
  assert.ok(hook.x < startX)
  assert.equal(hook.windup, 0)
})

// ---------------------------------------------------------------------------
// Guard Sergeant
// ---------------------------------------------------------------------------

test('guard sergeant is elite with HP 6, blocks frontal melee, and parries the third combo hit', () => {
  assert.equal(SERGEANT_HP, 6)
  const g = new Game(open)
  const sgt = createSergeant(40, 0)
  assert.equal(sgt.hp, 6)
  assert.equal(sgt.elite, true)
  assert.equal(sgt.highGuard, true)
  g.enemies.push(sgt)

  // Direct unit check on combo hits 1, 2, 3 against frontal high guard.
  const ev = []
  assert.equal(sergeantHit(g, sgt, 1, ev, { lightning: false, combo: 1 }), 0)
  assert.equal(sergeantHit(g, sgt, 1, ev, { lightning: false, combo: 2 }), 0)
  assert.equal(sergeantHit(g, sgt, 1, ev, { lightning: false, combo: 3 }), 0)
  assert.equal(count(ev, 'block'), 2)
  assert.equal(count(ev, 'sergeantParry'), 1)
  assert.equal(ev.find((e) => e.type === 'sergeantParry').first, true)

  // Even if high guard is lowered (e.g. after being parried), combo hit 3 is still parried.
  sgt.highGuard = false
  const ev2 = []
  assert.equal(sergeantHit(g, sgt, 1, ev2, { lightning: false, combo: 1 }), 1)
  assert.equal(sergeantHit(g, sgt, 1, ev2, { lightning: false, combo: 2 }), 1)
  assert.equal(sergeantHit(g, sgt, 1, ev2, { lightning: false, combo: 3 }), 0)
  assert.equal(count(ev2, 'sergeantParry'), 1)
  assert.equal(ev2.find((e) => e.type === 'sergeantParry').first, false)
})

test('guard sergeant parries the actual third combo swing inside Game.step', () => {
  const g = new Game(open)
  const sgt = createSergeant(40, 0)
  g.enemies.push(sgt)

  // Drive a full 3-hit combo in front of the sergeant.
  const events = []
  events.push(...g.step(DT, { attack: true, aimX: 40, aimY: 0 })) // hit 1
  stepSeconds(g, 0.36)
  events.push(...g.step(DT, { attack: true, aimX: 40, aimY: 0 })) // hit 2
  stepSeconds(g, 0.36)
  events.push(...g.step(DT, { attack: true, aimX: 40, aimY: 0 })) // hit 3

  assert.ok(count(events, 'block') >= 1)
  assert.equal(count(events, 'sergeantParry'), 1)
  assert.equal(sgt.hp, 6)
})

test('guard sergeant never blocks lightning (Q, E, R) and rear hits always land', () => {
  const g = new Game(open)
  const sgt = createSergeant(60, 0)
  g.enemies.push(sgt)

  // Q hits through high guard.
  g.step(DT, { q: true, aimX: 60, aimY: 0 })
  assert.equal(sgt.hp, 4)

  // E hits through high guard.
  g.step(DT, { e: true })
  assert.equal(sgt.hp, 2)

  // R hits through high guard and defeats him.
  g.step(DT, { r: true, aimX: sgt.x, aimY: sgt.y })
  assert.equal(sgt.hp, 0)

  // Rear melee hit lands even while high guard is up.
  const g2 = new Game(open)
  const sgt2 = createSergeant(40, 0)
  sgt2.fx = 1 // facing east, away from Kael at x=0
  sgt2.fy = 0
  g2.enemies.push(sgt2)
  const ev = []
  assert.equal(sergeantHit(g2, sgt2, 1, ev, { lightning: false, combo: 1 }), 1)
  assert.equal(count(ev, 'block'), 0)
})

// ---------------------------------------------------------------------------
// Plain loyalists avoid water
// ---------------------------------------------------------------------------

test('plain loyalists avoid stepping into water when a dry path is reachable', () => {
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(40, -30, 120, 30) }],
  })
  const g = new Game(open, undefined, { tide })
  g.player.x = 200
  g.player.y = 0

  const loyalist = {
    x: 30,
    y: 0,
    fx: 1,
    fy: 0,
    hp: 2,
    maxHp: 2,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
  }
  g.enemies.push(loyalist)

  stepSeconds(g, 1.0)
  assert.equal(tide.inWater(loyalist.x, loyalist.y), false, 'loyalist stayed on dry ground')
  assert.ok(loyalist.x > 30, 'loyalist made forward progress around the puddle')
})

test('plain loyalist starting in water moves toward reachable dry ground', () => {
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(0, -25, 120, 25) }],
  })
  const g = new Game(open, undefined, { tide })
  g.player.x = 300
  g.player.y = 0

  const loyalist = {
    x: 60,
    y: 10,
    fx: 1,
    fy: 0,
    hp: 2,
    maxHp: 2,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
  }
  g.enemies.push(loyalist)

  stepSeconds(g, 0.5)
  assert.equal(tide.inWater(loyalist.x, loyalist.y), false, 'loyalist stepped out of water')
})
