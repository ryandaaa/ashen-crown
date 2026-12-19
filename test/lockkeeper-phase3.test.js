import { test } from 'node:test'
import assert from 'node:assert/strict'
import { IronholdGame } from '../src/ironhold.js'
import {
  PHASE3_HP,
  SHIELD_BREAK_TIME,
  SPIN_REACH,
  createLockkeeper,
  lockkeeperHit,
  syncLockkeeperPhase,
  updateLockkeeper,
} from '../src/lockkeeper.js'

const DT = 1 / 60

function phase2Fight() {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  const boss = createLockkeeper(2472, 0, g.lockPlatforms)
  g.enemies.push(boss)
  g._meta(boss)
  g.player.x = 2410
  g.player.y = 0
  boss.hp = 6
  syncLockkeeperPhase(g, boss, [])
  assert.equal(boss.phase, 2)
  return { g, boss }
}

test('phase 3 begins with a 0.8 s shield break and says so in its events', () => {
  const { g, boss } = phase2Fight()
  assert.equal(boss.shieldBreak ?? 0, 0)
  const events = []
  boss.hp = PHASE3_HP
  syncLockkeeperPhase(g, boss, events)
  assert.equal(boss.phase, 3)
  assert.equal(boss.shieldBreak, SHIELD_BREAK_TIME)
  assert.equal(SHIELD_BREAK_TIME, 0.8)
  assert.ok(events.some((e) => e.type === 'lockPhase' && e.phase === 3 && e.breakTime === 0.8))
  // syncing again later does not restart the moment
  boss.shieldBreak = 0.3
  syncLockkeeperPhase(g, boss, [])
  assert.equal(boss.shieldBreak, 0.3)
})

test('for those 0.8 s he neither moves nor attacks, then he fights again', () => {
  const { g, boss } = phase2Fight()
  const m = g._meta(boss)
  // mid-windup of a net throw when the phase changes: it is cancelled
  m.state = 'windup'
  m.attackKind = 'net'
  m.windupLeft = 0.3
  boss.windup = 0.3
  boss.hp = PHASE3_HP
  syncLockkeeperPhase(g, boss, [])
  // Kael stands in spin reach with no cooldown, so he would attack at once
  g.player.x = boss.x - SPIN_REACH + 10
  g.player.y = boss.y
  m.cool = 0
  const { x, y } = boss
  let t = 0
  while (boss.shieldBreak > 0) {
    updateLockkeeper(g, boss, m, DT, [])
    t += DT
    assert.equal(boss.x, x)
    assert.equal(boss.y, y)
    assert.equal(boss.windup, 0)
    assert.equal(boss.attack, 0)
    assert.equal(boss.warning, null)
    assert.notEqual(m.state, 'windup')
    assert.ok(t < 1, 'the moment ends')
  }
  assert.ok(Math.abs(t - 0.8) < 0.03, `ended after ${t}`)
  updateLockkeeper(g, boss, m, DT, [])
  assert.equal(m.state, 'windup', 'after the moment he starts the spin')
  assert.equal(m.attackKind, 'spin')
})

test('nothing hurts him during the shield break, not even a lightning bolt', () => {
  const { g, boss } = phase2Fight()
  boss.hp = PHASE3_HP
  syncLockkeeperPhase(g, boss, [])
  const m = g._meta(boss)
  assert.equal(lockkeeperHit(g, boss, 5, [], { lightning: true }), 0)
  g._hitEnemy(boss, 20, 0, { x: 1, y: 0 }, [], { lightning: true })
  assert.equal(boss.hp, PHASE3_HP)
  assert.equal(g.lockkeeperDefeated, false)
  for (let i = 0; i < 40; i++) updateLockkeeper(g, boss, m, DT, [])
  assert.ok(boss.shieldBreak > 0, 'about 0.13 s of the moment is left')
  g._hitEnemy(boss, 1, 0, { x: 1, y: 0 }, [], { lightning: false })
  assert.equal(boss.hp, PHASE3_HP, 'still inside the 0.8 s')
  for (let i = 0; i < 20; i++) updateLockkeeper(g, boss, m, DT, [])
  assert.equal(boss.shieldBreak, 0)
  g._hitEnemy(boss, 1, 0, { x: 1, y: 0 }, [], { lightning: false })
  assert.equal(boss.hp, PHASE3_HP - 1, 'afterwards he can be hurt again')
})

test('a heavy blow in phase 2 stops at phase 3 instead of skipping it', () => {
  const { g, boss } = phase2Fight()
  boss.hp = 7
  boss.shielded = false
  boss.shield = 0
  const events = []
  g._hitEnemy(boss, 20, 0, { x: 1, y: 0 }, events, { lightning: true })
  assert.equal(boss.hp, PHASE3_HP)
  assert.equal(boss.phase, 3)
  assert.equal(g.lockkeeperDefeated, false)
  assert.ok(events.some((e) => e.type === 'lockPhase' && e.phase === 3))
  assert.ok(boss.shieldBreak > 0)
})
