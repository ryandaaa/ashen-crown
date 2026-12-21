import { encodeBackup, decodeBackup } from '../src/releaseSave.js'
import test from 'node:test'
import assert from 'node:assert/strict'
import {
  customsLand,
  customsBlocks,
  readCustomsTasks,
  pushSaltCart,
  CART_START,
  CART_STOP,
  SALT_GATE,
  BRIDGE_LEVER,
  CUSTOMS_CHECKPOINTS,
} from '../src/customsReach.js'
import {
  IronholdGame,
  ironholdBlocked,
  ironholdInteraction,
} from '../src/ironhold.js'
const tollWinches = ['toll-north', 'toll-south']
test('actual causeway gaps, customs gate and dock bridge gate progression', () => {
  assert.equal(customsLand(-985, 0), false)
  assert.equal(customsLand(-985, -240), true)
  assert.equal(
    customsBlocks(SALT_GATE.x, SALT_GATE.opening, { customsPhase: 0 }),
    true,
  )
  assert.equal(
    customsBlocks(SALT_GATE.x, SALT_GATE.opening, { customsPhase: 1 }),
    false,
  )
  assert.equal(customsBlocks(SALT_GATE.x, -380, { customsPhase: 1 }), true)
  assert.equal(customsLand(-660, 0, true), false)
  assert.equal(customsLand(-660, 305, false), false)
  assert.equal(customsLand(-660, 305, true), true)
  assert.equal(customsLand(-660, 390, true), false)
})
test('cart requires contact, forward movement and guard; saved tasks are bounded', () => {
  const p = { x: CART_START.x - 35, y: CART_START.y }
  for (const controls of [{ x: 1 }, { guard: true }, { x: -1, guard: true }])
    assert.equal(pushSaltCart(CART_START.x, p, controls, 0.1), CART_START.x)
  assert.equal(
    pushSaltCart(CART_START.x, { ...p, y: 0 }, { x: 1, guard: true }, 0.1),
    CART_START.x,
  )
  assert.equal(
    pushSaltCart(CART_START.x, p, { x: 1, guard: true }, 0.1),
    CART_START.x + 11.2,
  )
  assert.equal(
    pushSaltCart(
      CART_STOP.x - 2,
      { x: CART_STOP.x - 40, y: p.y },
      { x: 1, guard: true },
      0.1,
    ),
    CART_STOP.x,
  )
  assert.deepEqual(
    readCustomsTasks({ customsPhase: 1, customsCartX: 3, customsBridge: true }),
    { phase: 1, cartX: CART_STOP.x, bridge: false },
  )
  assert.deepEqual(readCustomsTasks({}, true), {
    phase: 4,
    cartX: CART_STOP.x,
    bridge: true,
  })
})
test('all customs checkpoints are standable and survive death and old saves', () => {
  for (let phase = 0; phase <= 4; phase++) {
    const g = new IronholdGame('causeway', [], {
      tasks: { tollWinches, customsPhase: phase, customsBridge: phase >= 3 },
    })
    assert.deepEqual(
      { x: g.player.x, y: g.player.y },
      CUSTOMS_CHECKPOINTS[phase],
    )
    assert.equal(
      ironholdBlocked(g.player.x, g.player.y, g.gateOpen, g.taskState),
      false,
    )
    const next = new IronholdGame('causeway', [], {
      tasks: JSON.parse(JSON.stringify(g.savedTasks)),
    })
    assert.deepEqual(next.savedTasks, g.savedTasks)
    g.player.hp = 1
    g._hurtPlayer(50, [])
    assert.ok(g.step(1 / 60, {}).some((e) => e.type === 'respawn'))
    assert.deepEqual(g.savedTasks, next.savedTasks)
    assert.deepEqual(
      { x: g.player.x, y: g.player.y },
      CUSTOMS_CHECKPOINTS[phase],
    )
    if (phase === 3) {
      const locked = new IronholdGame('causeway', [], {
        tasks: { tollWinches, customsPhase: phase },
      })
      assert.equal(locked.customsBridge, false)
      Object.assign(locked.player, BRIDGE_LEVER)
      assert.equal(ironholdInteraction(locked)?.action, 'releaseDockBridge')
      locked.takeAction('releaseDockBridge')
      assert.equal(locked.customsBridge, true)
    }
  }
  const legacy = new IronholdGame('wall')
  assert.equal(legacy.customsPhase, 4)
  assert.equal(legacy.customsBridge, true)
})

test('portable backups preserve the new customs checkpoints and clamp trolley data', () => {
  const source = new IronholdGame('causeway', [], {
    tasks: { tollWinches, customsPhase: 3, customsBridge: true },
  })
  const raw = {
    area: 'ironhold',
    ironholdStage: source.savedStage,
    x: source.player.x,
    y: source.player.y,
    ironholdTasks: source.savedTasks,
  }
  const restored = decodeBackup(encodeBackup(raw))
  assert.deepEqual(
    new IronholdGame('causeway', [], { tasks: restored.ironholdTasks })
      .savedTasks,
    source.savedTasks,
  )
  raw.ironholdTasks.customsCartX = 1e9
  assert.equal(
    decodeBackup(encodeBackup(raw)).ironholdTasks.customsCartX,
    CART_STOP.x,
  )
})
