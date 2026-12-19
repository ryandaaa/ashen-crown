import { test } from 'node:test'
import assert from 'node:assert/strict'
import { shieldHit, updateWarden } from '../src/warden.js'

const DT = 1 / 60
const count = (events, type) => events.filter((ev) => ev.type === type).length

// Warden at the origin facing east. A player at px > 0 is in front, px < 0 is behind.
function setup(px) {
  const game = {
    player: { x: px, y: 0, hp: 100, mana: 100, guard: false, invuln: 0 },
    _s: { parryTimer: 0 },
    moveBody() {
      return 0
    },
    _hurtPlayer(amount, events) {
      this.player.hp -= amount
      events.push({ type: 'hurt', amount })
    },
  }
  const e = {
    x: 0,
    y: 0,
    fx: 1,
    fy: 0,
    hp: 14,
    maxHp: 14,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
    warden: true,
    warning: null,
  }
  const m = { cool: 0, stagger: 0, struck: true, dead: false }
  return { game, e, m }
}

test('warden starts with three shield points', () => {
  const { game, e, m } = setup(35)
  updateWarden(game, e, m, DT, [])
  assert.equal(e.shield, 3)
  assert.equal(e.shielded, true)
})

test('frontal melee is blocked for three blows, then the shield shatters', () => {
  const { game, e } = setup(35)
  const events = []
  const results = [
    shieldHit(game, e, 1, events),
    shieldHit(game, e, 1, events),
    shieldHit(game, e, 1, events),
  ]

  assert.deepEqual(results, [0, 0, 0])
  assert.equal(count(events, 'block'), 3)
  assert.equal(count(events, 'break'), 1)
  assert.equal(e.shielded, false)
  assert.equal(e.shield, 0)
  assert.equal(shieldHit(game, e, 1, events), 1, 'damage passes once shattered')
})

test('a hit from behind breaks the shield and passes damage through', () => {
  const { game, e } = setup(-35)
  const events = []
  assert.equal(shieldHit(game, e, 1, events), 1)
  assert.equal(e.shielded, false)
  assert.equal(count(events, 'break'), 1)
  assert.equal(count(events, 'block'), 0)
})

test('lightning of damage 2 breaks the shield at full damage', () => {
  const { game, e } = setup(35)
  const events = []
  assert.equal(shieldHit(game, e, 2, events), 2)
  assert.equal(e.shield, 0)
  assert.equal(e.shielded, false)
  assert.equal(count(events, 'break'), 1)
})

test('a broken shield returns to full after three seconds', () => {
  const { game, e, m } = setup(35)
  shieldHit(game, e, 2, [])
  assert.equal(e.shielded, false)

  const events = []
  for (let i = 0; i < 170; i++) updateWarden(game, e, m, DT, events)
  assert.equal(e.shielded, false, 'still broken at 2.83 s')

  for (let i = 0; i < 20; i++) updateWarden(game, e, m, DT, events)
  assert.equal(e.shielded, true)
  assert.equal(e.shield, 3)
})
