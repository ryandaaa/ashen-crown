import { test } from 'node:test'
import assert from 'node:assert/strict'
import { updateBoss } from '../src/boss.js'

const DT = 1 / 60

function setup(px, py) {
  const game = {
    player: { x: px, y: py, hp: 100, mana: 100, guard: false, invuln: 0 },
    _s: { parryTimer: 0 },
    hurts: [],
    moveBody(body, dx, dy) {
      body.x += dx
      body.y += dy
      return Math.hypot(dx, dy)
    },
    _hurtPlayer(amount, events) {
      this.hurts.push(amount)
      this.player.hp -= amount
      events.push({ type: 'hurt', amount })
    },
  }
  const e = {
    x: 0,
    y: 0,
    fx: 0,
    fy: 1,
    hp: 32,
    maxHp: 32,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
    boss: true,
    warning: null,
  }
  const m = { cool: 0, stagger: 0, struck: true, dead: false }
  return { game, e, m }
}

function tick(ctx, events = []) {
  updateBoss(ctx.game, ctx.e, ctx.m, DT, events)
  return events
}

function runUntil(ctx, type, max = 200) {
  const events = []
  for (let i = 0; i < max; i++) {
    tick(ctx, events)
    if (events.some((ev) => ev.type === type)) break
  }
  return events
}

// Opens the boss's first smash, then advances to the start of its fire blast
// with the hero standing at (0, 35).
function reachFireWindup(ctx) {
  ctx.game.player.invuln = 100
  runUntil(ctx, 'impact')
  ctx.game.player.invuln = 0
  ctx.game.player.x = 0
  ctx.game.player.y = 35
  for (
    let i = 0;
    i < 200 && !(ctx.e.warning && ctx.e.warning.radius === 85);
    i++
  ) {
    tick(ctx)
  }
}

test('smash shows a readable warning before damage lands', () => {
  const ctx = setup(35, 0)
  tick(ctx)
  assert.equal(ctx.e.warning.radius, 105)
  assert.equal(ctx.e.warning.progress, 0)

  for (let i = 0; i < 30; i++) tick(ctx)
  assert.ok(ctx.e.warning.progress > 0 && ctx.e.warning.progress < 1)
  assert.equal(ctx.game.hurts.length, 0)

  const events = runUntil(ctx, 'impact')
  const impactAt = events.findIndex((ev) => ev.type === 'impact')
  assert.ok(impactAt >= 0)
  assert.equal(
    events.slice(0, impactAt).some((ev) => ev.type === 'hurt'),
    false,
  )
  assert.equal(ctx.game.hurts.length, 1)
  assert.equal(ctx.e.warning, null)
})

test('perfect parry at impact negates damage and staggers the boss in place', () => {
  const ctx = setup(35, 0)
  ctx.game._s.parryTimer = 1
  const events = runUntil(ctx, 'parry')
  assert.ok(events.some((ev) => ev.type === 'parry'))
  assert.equal(ctx.game.hurts.length, 0)
  assert.equal(ctx.game._s.parryTimer, 0)
  assert.ok(ctx.m.stagger > 0)

  const x = ctx.e.x
  for (let i = 0; i < 30; i++) tick(ctx)
  assert.equal(ctx.e.x, x)
  assert.equal(ctx.e.warning, null)
})

test('invulnerability blocks both damage and parry', () => {
  const ctx = setup(35, 0)
  ctx.game.player.invuln = 10
  ctx.game._s.parryTimer = 1
  const events = runUntil(ctx, 'impact')
  assert.ok(events.some((ev) => ev.type === 'impact'))
  assert.equal(
    events.some((ev) => ev.type === 'parry'),
    false,
  )
  assert.equal(ctx.game.hurts.length, 0)
})

test('enrage fires once even as hp keeps dropping', () => {
  const ctx = setup(500, 0)
  ctx.e.hp = 20
  const events = [...tick(ctx)]
  assert.equal(events.filter((ev) => ev.type === 'enrage').length, 0)

  ctx.e.hp = 16
  events.push(...tick(ctx))
  for (let i = 0; i < 5; i++) {
    ctx.e.hp = 10 - i
    events.push(...tick(ctx))
  }
  assert.equal(events.filter((ev) => ev.type === 'enrage').length, 1)
  assert.equal(ctx.m.enraged, true)
})

test('fire blast stays on the hero position captured at windup start', () => {
  const ctx = setup(35, 0)
  reachFireWindup(ctx)
  tick(ctx)
  assert.deepEqual([ctx.e.warning.x, ctx.e.warning.y], [0, 35])

  ctx.game.player.x = -105
  ctx.game.player.y = 0
  const events = runUntil(ctx, 'impact')
  const impact = events.find((ev) => ev.type === 'impact')
  assert.deepEqual([impact.x, impact.y, impact.radius], [0, 35, 85])
  assert.equal(ctx.game.hurts.length, 0)
})

test('hero still inside the locked fire blast takes damage', () => {
  const ctx = setup(35, 0)
  reachFireWindup(ctx)
  runUntil(ctx, 'impact')
  assert.deepEqual(ctx.game.hurts, [16])
})

test('the second stance locks a visible lane from outside smash reach', () => {
  const ctx = setup(100, 0)
  ctx.e.hp = 16
  tick(ctx)
  const { x, y, tx, ty, halfWidth } = ctx.e.warning
  assert.equal(ctx.e.warning.kind, 'line')
  assert.deepEqual([x, y, tx, ty, halfWidth], [-12, 0, 164, 0, 24])
  ctx.game.player.y = 30
  tick(ctx)
  assert.deepEqual([ctx.e.warning.tx, ctx.e.warning.ty], [tx, ty])
  assert.ok(ctx.e.warning.progress > 0)
  assert.ok(runUntil(ctx, 'oathCut').some((event) => event.type === 'oathCut'))
  assert.deepEqual(ctx.game.hurts, [])
})

test('the locked lane hits across the visible width and respects guard and parry', () => {
  const result = (offset, guard = false, parry = false) => {
    const ctx = setup(100, 0)
    ctx.e.hp = 16
    tick(ctx)
    ctx.game.player.y = offset
    ctx.game.player.guard = guard
    ctx.game._s.parryTimer = parry ? 1 : 0
    return { ctx, events: runUntil(ctx, 'oathCut') }
  }
  assert.deepEqual(result(15).ctx.game.hurts, [20])
  assert.deepEqual(result(16).ctx.game.hurts, [])
  assert.deepEqual(result(0, true).ctx.game.hurts, [7])
  const { ctx, events } = result(0, true, true)
  assert.ok(events.some(({ type }) => type === 'parry'))
  assert.ok(ctx.m.stagger > 0)
  assert.deepEqual(ctx.game.hurts, [])
})

test('a first-stance windup is never replaced when the boss crosses half health', () => {
  const ctx = setup(35, 0)
  tick(ctx)
  ctx.e.hp = 16
  tick(ctx)
  assert.equal(ctx.e.warning.radius, 105)
  runUntil(ctx, 'impact')
  for (let i = 0; i < 150 && !ctx.e.warning; i++) tick(ctx)
  assert.equal(ctx.e.warning?.kind, 'line')
})
