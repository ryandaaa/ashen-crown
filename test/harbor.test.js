import { test } from 'node:test'
import assert from 'node:assert/strict'
import { Game } from '../src/engine.js'
import { Tide } from '../src/tide.js'
import {
  CROSSBOW_HP,
  CROSSBOW_INTERVAL,
  CROSSBOW_WARN_TIME,
  FIRST_SIGHT_NOTICES,
  HOOKMAN_HP,
  HOOKMAN_PARRY_STAGGER,
  HOOKMAN_PULL,
  HOOKMAN_RANGE,
  HOOKMAN_WINDUP,
  NETTER_HP,
  NETTER_RANGE,
  NET_DURATION,
  NET_SLOW_MULT,
  RODBEARER_HP,
  RODBEARER_PLANT_TIME,
  RODBEARER_REPLANT_DELAY,
  ROD_ABSORB_MAX,
  ROD_HP,
  ROD_OVERLOAD_DAMAGE,
  ROD_OVERLOAD_RADIUS,
  ROD_PULL_RADIUS,
  SERGEANT_HP,
  TARSHIELD_HP,
  TARSHIELD_PARRY_STAGGER,
  TARSHIELD_PUSH,
  TARSHIELD_Q_BREAK,
  TARSHIELD_SPEED,
  TARSHIELD_WINDUP,
  createCrossbowman,
  createHookman,
  createNetter,
  createPerch,
  createRod,
  createRodbearer,
  createSergeant,
  createTarshield,
  inPerch,
  nearPerchStair,
  sergeantHit,
  updatePlayerPerch,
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

// ---------------------------------------------------------------------------
// Tarshield
// ---------------------------------------------------------------------------

test('tarshield has HP 3, walks slowly, emits verbatim first-sight notice once', () => {
  assert.equal(TARSHIELD_HP, 3)
  assert.ok(TARSHIELD_SPEED < 105, 'tarshield walks slower than plain loyalists')
  assert.equal(FIRST_SIGHT_NOTICES.tarshield, 'Tar turns the lightning.')

  const g = new Game(open)
  const t1 = createTarshield(200, 0)
  const t2 = createTarshield(260, 0)
  g.enemies.push(t1, t2)

  const ev = g.step(DT, {})
  const notices = ev.filter((e) => e.type === 'notice' && e.text === 'Tar turns the lightning.')
  assert.equal(notices.length, 1)

  const ev2 = g.step(DT, {})
  assert.equal(ev2.filter((e) => e.type === 'notice').length, 0)
})

test('tarshield blocks frontal sword and frontal lightning even when wet', () => {
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(20, -40, 120, 40) }],
  })
  const g = new Game(open, undefined, { tide })
  const tar = createTarshield(50, 0)
  tar.fx = -1
  tar.fy = 0
  g.enemies.push(tar)

  // Step once so Tide marks tarshield wet
  g.step(DT, {})
  assert.equal(tide.isWet(tar), true)

  // Frontal sword blocked
  const evSword = g.step(DT, { attack: true, aimX: 50, aimY: 0 })
  assert.equal(tar.hp, 3)
  const b1 = evSword.find((e) => e.type === 'tarBlock')
  assert.ok(b1 && b1.lightning === false && b1.knockedAside === false)

  // Frontal E blocked even when wet
  const evE = g.step(DT, { e: true })
  assert.equal(tar.hp, 3)
  const b2 = evE.find((e) => e.type === 'tarBlock')
  assert.ok(b2 && b2.lightning === true && b2.knockedAside === false && b2.wet === true)

  // Frontal R blocked even when wet
  const evR = g.step(DT, { r: true, aimX: 50, aimY: 0 })
  assert.equal(tar.hp, 3)
  const b3 = evR.find((e) => e.type === 'tarBlock')
  assert.ok(b3 && b3.lightning === true && b3.knockedAside === false && b3.wet === true)
})

test('tarshield Q knocks shield aside for 2 s and rear hits always land with wet bonus', () => {
  assert.equal(TARSHIELD_Q_BREAK, 2.0)
  const tide = new Tide({
    bodies: [{ id: 'puddle', level: 0, points: rect(20, -40, 120, 40) }],
  })
  const g = new Game(open, undefined, { tide })
  const tar = createTarshield(50, 0)
  tar.fx = -1
  tar.fy = 0
  g.enemies.push(tar)

  // Q knocks shield aside for 2 s, dealing 0 on that hit
  const evQ = g.step(DT, { q: true, aimX: 50, aimY: 0 })
  assert.equal(tar.hp, 3)
  assert.equal(tar.shieldUp, false)
  approx(tar.shieldDown, 2.0, 0.05)
  const blk = evQ.find((e) => e.type === 'tarBlock')
  assert.ok(blk && blk.lightning === true && blk.knockedAside === true)

  // While shield is knocked aside, wet lightning lands with +1 wet bonus (2 + 1 = 3 -> kill!)
  g.step(DT, { e: true })
  assert.equal(tar.hp, 0)

  // Shield recovers after 2 s if tarshield survives
  const g2 = new Game(open)
  const t2 = createTarshield(50, 0)
  g2.enemies.push(t2)
  g2.step(DT, { q: true, aimX: 50, aimY: 0 })
  assert.equal(t2.shieldUp, false)
  stepSeconds(g2, 2.05)
  assert.equal(t2.shieldUp, true)

  // Rear hit always lands even when shield is up (place Kael behind Tarshield while he faces west)
  const g3 = new Game(open, undefined, { tide })
  const t3 = createTarshield(50, 0)
  t3.fx = -1
  t3.fy = 0
  g3.enemies.push(t3)
  g3.step(DT, {}) // wet update while Kael is in front (at x=0) and Tarshield starts bash windup
  assert.equal(tide.isWet(t3), true)
  // Step behind Tarshield during locked bash windup and strike from behind
  g3.player.x = 85
  g3.player.y = 0
  g3.step(DT, { attack: true, aimX: 50, aimY: 0 })
  assert.equal(t3.hp, 2)
})

test('tarshield bash winds up 0.8 s and pushes Kael 60 units; parry staggers 1.5 s', () => {
  assert.equal(TARSHIELD_WINDUP, 0.8)
  assert.equal(TARSHIELD_PUSH, 60)
  assert.equal(TARSHIELD_PARRY_STAGGER, 1.5)

  const g = new Game(open)
  const tar = createTarshield(40, 0)
  g.enemies.push(tar)

  // Starts 0.8 s windup
  g.step(DT, {})
  assert.ok(tar.windup > 0.75 && tar.windup <= 0.8)
  stepSeconds(g, 0.6)
  assert.equal(g.player.x, 0, 'not pushed before windup finishes')

  // Completes bash and pushes Kael 60 units away (west -> -60)
  const ev = stepSeconds(g, 0.25)
  assert.equal(count(ev, 'tarBash'), 1)
  approx(g.player.x, -60, 0.5)

  // Parry test
  const g2 = new Game(open)
  const t2 = createTarshield(40, 0)
  g2.enemies.push(t2)
  stepSeconds(g2, 0.7)
  const pEv = []
  for (let i = 0; i < 15; i++) pEv.push(...g2.step(DT, { guard: i === 0 }))
  assert.equal(count(pEv, 'parry'), 1)
  assert.equal(count(pEv, 'tarStagger'), 1)
  assert.equal(t2.shieldUp, false)
  assert.equal(g2.player.x, 0, 'parried bash does not push Kael')

  // Stagger holds for 1.5 s
  const m = g2._meta(t2)
  assert.ok(m.stagger > 1.2 && m.stagger <= 1.5)
  stepSeconds(g2, 1.0)
  assert.ok(m.stagger > 0)
})

// ---------------------------------------------------------------------------
// Rodbearer & Iron Rod
// ---------------------------------------------------------------------------

test('rodbearer has HP 2, plants rod over 1.2 s, emits verbatim first-sight notice once', () => {
  assert.equal(RODBEARER_HP, 2)
  assert.equal(RODBEARER_PLANT_TIME, 1.2)
  assert.equal(RODBEARER_REPLANT_DELAY, 6.0)
  assert.equal(ROD_HP, 3)
  assert.equal(ROD_PULL_RADIUS, 150)
  assert.equal(ROD_ABSORB_MAX, 3)
  assert.equal(ROD_OVERLOAD_RADIUS, 90)
  assert.equal(ROD_OVERLOAD_DAMAGE, 2)
  assert.equal(FIRST_SIGHT_NOTICES.rodbearer, 'The rod drinks the lightning.')

  const g = new Game(open)
  const rb = createRodbearer(100, 0)
  g.enemies.push(rb)

  const ev0 = g.step(DT, {})
  assert.equal(ev0.filter((e) => e.type === 'notice' && e.text === 'The rod drinks the lightning.').length, 1)
  assert.equal(rb.planting, true)
  assert.equal(g.rods.length, 0)

  // Still planting at 1.0 s
  stepSeconds(g, 1.0)
  assert.equal(g.rods.length, 0)

  // Finishes planting at 1.2 s
  const evPlant = stepSeconds(g, 0.3)
  assert.equal(count(evPlant, 'rodPlant'), 1)
  assert.equal(g.rods.length, 1)
  assert.equal(g.rods[0].hp, 3)
  assert.equal(g.rods[0].absorbed, 0)
})

test('iron rod attracts Q, E, R within radius 150 and leaves enemies unharmed until overload', () => {
  const g = new Game(open)
  const rod = createRod(120, 0, null)
  g.rods.push(rod)
  const foe = { x: 80, y: 0, fx: -1, fy: 0, hp: 10, maxHp: 10, moving: false, attack: 0, windup: 0, hit: 0 }
  g.enemies.push(foe)

  // Q absorbed (1/3)
  const evQ = g.step(DT, { q: true, aimX: 80, aimY: 0 })
  assert.equal(foe.hp, 10)
  assert.equal(rod.absorbed, 1)
  assert.equal(count(evQ, 'rodAbsorb'), 1)

  // E absorbed (2/3)
  const evE = g.step(DT, { e: true })
  assert.equal(foe.hp, 10)
  assert.equal(rod.absorbed, 2)
  assert.equal(count(evE, 'rodAbsorb'), 1)

  // R absorbed (3/3) -> overload! (foe is 40 px from rod, inside radius 90 -> takes 2 metal damage)
  const evR = g.step(DT, { r: true, aimX: 80, aimY: 0 })
  assert.equal(count(evR, 'rodAbsorb'), 1)
  assert.equal(count(evR, 'rodOverload'), 1)
  assert.equal(count(evR, 'metal'), 1)
  assert.equal(g.rods.length, 0)
  assert.equal(foe.hp, 8)
})

test('iron rod does not pull lightning outside radius 150', () => {
  const g = new Game(open)
  const rod = createRod(320, 0, null)
  g.rods.push(rod)
  const foe = { x: 100, y: 0, fx: -1, fy: 0, hp: 10, maxHp: 10, moving: false, attack: 0, windup: 0, hit: 0 }
  g.enemies.push(foe)

  g.step(DT, { q: true, aimX: 100, aimY: 0 })
  assert.equal(rod.absorbed, 0)
  assert.equal(foe.hp, 8)

  g.step(DT, { e: true })
  assert.equal(rod.absorbed, 0)
  assert.equal(foe.hp, 6)

  g.step(DT, { r: true, aimX: 100, aimY: 0 })
  assert.equal(rod.absorbed, 0)
  assert.equal(foe.hp, 4)
})

test('iron rod overload respects radius 90, wet bonus, and Tarshield frontal block', () => {
  const tide = new Tide({
    bodies: [{ id: 'pool', level: 0, points: rect(50, -50, 160, 50) }],
  })
  const g = new Game(open, undefined, { tide })
  const rod = createRod(100, 0, null)
  g.rods.push(rod)

  const wetFoe = { x: 140, y: 0, fx: -1, fy: 0, hp: 10, maxHp: 10, moving: false, attack: 0, windup: 0, hit: 0 }
  const farFoe = { x: 220, y: 0, fx: -1, fy: 0, hp: 10, maxHp: 10, moving: false, attack: 0, windup: 0, hit: 0 }
  const tar = createTarshield(60, 0)
  // Stand east of the rod so Tarshield turns east to face both Kael and the rod at x=100
  g.player.x = 180
  g.player.y = 0
  g.enemies.push(wetFoe, farFoe, tar)
  g.step(DT, {}) // wet update + facing east toward rod

  // Absorb 3 strikes directly via rising-edge E presses with cooldown resets
  g.step(DT, { e: true })
  g.step(DT, {})
  g.cooldowns.e = 0
  g.player.mana = 100
  g.step(DT, { e: true })
  g.step(DT, {})
  g.cooldowns.e = 0
  g.player.mana = 100
  const ev = g.step(DT, { e: true })

  assert.equal(count(ev, 'rodOverload'), 1)
  assert.equal(wetFoe.hp, 7, 'wet enemy in radius 90 takes 2 + 1 wet bonus')
  assert.equal(farFoe.hp, 10, 'enemy outside radius 90 is untouched')
  assert.equal(tar.hp, 3, 'wet Tarshield facing the rod still blocks overload lightning')
  assert.ok(ev.some((e) => e.type === 'tarBlock' && e.lightning === true))
})

test('iron rod has 3 HP from sword and living rodbearer replants after 6 s (dead one does not)', () => {
  const g = new Game(open)
  const rb = createRodbearer(100, 0)
  g.enemies.push(rb)
  stepSeconds(g, 1.35)
  assert.equal(g.rods.length, 1)
  const rod = g.rods[0]

  // Stand west of the rod so melee hits only the rod (not the rodbearer behind it)
  g.player.x = rod.x - 58
  g.player.y = rod.y
  rb.x = rod.x + 80
  g.step(DT, { attack: true, aimX: rod.x, aimY: rod.y })
  assert.equal(rod.hp, 2)
  stepSeconds(g, 0.36)
  g.step(DT, { attack: true, aimX: rod.x, aimY: rod.y })
  assert.equal(rod.hp, 1)
  stepSeconds(g, 0.36)
  const evBreak = g.step(DT, { attack: true, aimX: rod.x, aimY: rod.y })
  assert.equal(count(evBreak, 'rodBreak'), 1)
  assert.equal(g.rods.length, 0)
  assert.equal(rb.hp, 2, 'rodbearer is still alive')

  // Not replanted yet at 5.5 s
  stepSeconds(g, 5.5)
  assert.equal(g.rods.length, 0)

  // Replants after 6.0 s delay + 1.2 s plant time
  const evReplant = stepSeconds(g, 2.0)
  assert.equal(count(evReplant, 'rodPlant'), 1)
  assert.equal(g.rods.length, 1)

  // Kill the rodbearer while the rod stands; rod stays, then break it -> no replant
  rb.hp = 0
  g._meta(rb).dead = true
  g.enemies.length = 0
  assert.equal(g.rods.length, 1, 'rod stays standing after rodbearer dies')
  const rod2 = g.rods[0]
  g.player.x = rod2.x - 30
  g.player.y = rod2.y
  for (let i = 0; i < 3; i++) {
    g.step(DT, { attack: true, aimX: rod2.x, aimY: rod2.y })
    stepSeconds(g, 0.36)
  }
  assert.equal(g.rods.length, 0)
  stepSeconds(g, 8.0)
  assert.equal(g.rods.length, 0, 'dead rodbearer does not replant')
})

// ---------------------------------------------------------------------------
// Crossbowman & Perch
// ---------------------------------------------------------------------------

test('crossbowman has HP 2, warns 0.7 s before shot every 3 s, emits verbatim notice once', () => {
  assert.equal(CROSSBOW_HP, 2)
  assert.equal(CROSSBOW_WARN_TIME, 0.7)
  assert.equal(CROSSBOW_INTERVAL, 3.0)
  assert.equal(FIRST_SIGHT_NOTICES.crossbowman, 'Crossbows on the gantry.')

  const g = new Game(open)
  const cb = createCrossbowman(240, 0, 'gantry')
  g.enemies.push(cb)

  // First frame emits first-sight notice + first warning line
  const evStart = g.step(DT, {})
  assert.equal(evStart.filter((e) => e.type === 'notice' && e.text === 'Crossbows on the gantry.').length, 1)
  const warn1 = evStart.find((e) => e.type === 'crossbowWarn')
  assert.ok(warn1)
  assert.equal(warn1.duration, 0.7)
  assert.equal(cb.warning?.kind, 'line')

  // Player standing on line takes bolt after 0.7 s
  stepSeconds(g, 0.5)
  assert.equal(g.player.hp, 100)
  const evShot1 = stepSeconds(g, 0.25)
  assert.equal(count(evShot1, 'crossbowShot'), 1)
  assert.ok(g.player.hp < 100)

  // Next shot fires ~3.0 s after shot 1 (warning starts at ~2.3 s after shot 1)
  const evWait = stepSeconds(g, 2.15)
  assert.equal(count(evWait, 'crossbowWarn'), 0)
  assert.equal(count(evWait, 'crossbowShot'), 0)
  const evCycle = stepSeconds(g, 0.95)
  assert.equal(count(evCycle, 'crossbowWarn'), 1)
  assert.equal(count(evCycle, 'crossbowShot'), 1)
})

test('crossbowman warning line can be dodged by moving or dashing', () => {
  // Sideways dodge
  const g1 = new Game(open)
  g1.enemies.push(createCrossbowman(240, 0, 'gantry'))
  g1.step(DT, {})
  g1.player.y = 40
  const ev1 = stepSeconds(g1, 0.8)
  assert.equal(count(ev1, 'crossbowShot'), 1)
  assert.equal(g1.player.hp, 100)

  // Dash invulnerability dodge
  const g2 = new Game(open)
  g2.enemies.push(createCrossbowman(240, 0, 'gantry'))
  g2.step(DT, {})
  stepSeconds(g2, 0.6)
  g2.step(DT, { space: true, x: 0, y: 1 })
  const ev2 = stepSeconds(g2, 0.2)
  assert.equal(count(ev2, 'crossbowShot'), 1)
  assert.equal(g2.player.hp, 100)
})

test('perch restricts melee to same elevation via stairs while E hits from below unless rod pulls it', () => {
  const perch = createPerch({
    id: 'loft',
    bounds: { x0: 100, y0: -60, x1: 260, y1: 60 },
    stairs: [{ id: 'west-stair', x: 105, y: 0, radius: 30 }],
  })
  assert.equal(inPerch(120, 0, perch), true)
  assert.equal(inPerch(80, 0, perch), false)
  assert.ok(nearPerchStair(105, 0, perch))
  assert.equal(nearPerchStair(220, 0, perch), null)

  // Cannot enter perch without stair entry point
  const g = new Game(open)
  g.player.x = 180
  g.player.y = 0
  assert.equal(updatePlayerPerch(g, [perch]), null)

  // Entering via stair sets player.perch
  g.player.x = 110
  g.player.y = 0
  assert.equal(updatePlayerPerch(g, [perch]), 'loft')
  assert.equal(g.player.perch,'loft')
  // Crossing off the far footprint must not leave the player floating at an
  // apparently ground-level interaction (such as the crane cleat).
  Object.assign(g.player,{x:280,y:90})
  assert.equal(updatePlayerPerch(g,[perch]),null)

  assert.equal(g.player.perch,null)

  // Ground melee misses perched Crossbowman; same-perch melee hits
  const g2 = new Game(open)
  const cb = createCrossbowman(40, 0, 'loft')
  g2.enemies.push(cb)
  g2.step(DT, { attack: true, aimX: 40, aimY: 0 })
  assert.equal(cb.hp, 2, 'ground melee cannot reach perched crossbowman')

  g2.player.perch = 'loft'
  stepSeconds(g2, 0.36)
  g2.step(DT, { attack: true, aimX: 40, aimY: 0 })
  assert.equal(cb.hp, 1, 'same-perch melee hits crossbowman')

  // E from ground hits perched crossbowman when no rod is nearby
  const g3 = new Game(open)
  const cb3 = createCrossbowman(180, 0, 'loft')
  g3.enemies.push(cb3)
  g3.step(DT, { e: true })
  assert.equal(cb3.hp, 0)

  // E from ground is pulled by a nearby rod instead of hitting perched crossbowman
  const g4 = new Game(open)
  const cb4 = createCrossbowman(180, 0, 'loft')
  const rod = createRod(195, 0, null)
  g4.enemies.push(cb4)
  g4.rods.push(rod)
  const ev = g4.step(DT, { e: true })
  assert.equal(cb4.hp, 2)
  assert.equal(rod.absorbed, 1)
  assert.equal(count(ev, 'rodAbsorb'), 1)
})
