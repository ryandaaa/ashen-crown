import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  IronholdGame,
  WAREHOUSE_LOFT,
  WAREHOUSE_SLUICE,
  ironholdObjective,
} from '../src/ironhold.js'
import { WAREHOUSE_LATCHES, WAREHOUSE_STAIR_EXIT } from '../src/warehouseSluice.js'
import { decodeBackup, encodeBackup } from '../src/releaseSave.js'
const DT = 1 / 60
const [inlet, loft] = WAREHOUSE_LATCHES
function strike(g, latch, aim = latch) {
  for (let i = 0; i < 30; i++) g.step(DT, { attack: true, aimX: aim.x, aimY: aim.y })
}
test('warehouse stop-keys require aimed sword strikes at the correct elevation, not a timer', () => {
  const g = new IronholdGame('chains', [], { tasks: { warehousePhase: 1 } })
  Object.assign(g.player, { x: inlet.x - 32, y: inlet.y })
  for (let i = 0; i < 1300; i++) g.step(DT, { guard: true })
  assert.deepEqual(g.warehouseLatches, [])
  assert.equal(g.warehouseSluiceDone, false)
  strike(g, inlet, { x: inlet.x - 100, y: inlet.y })
  assert.deepEqual(g.warehouseLatches, [])
  strike(g, inlet)
  assert.deepEqual(g.warehouseLatches, ['inlet'])
  assert.equal(g.warehouseSluiceDone, false)
  // A portable partial save does not restart the inlet patrol.
  const encoded = encodeBackup({
    area: 'ironhold',
    ironholdStage: 'chains',
    chainsCut: [],
    x: g.player.x,
    y: g.player.y,
    ironholdTasks: g.savedTasks,
  })
  const restored = decodeBackup(encoded)
  assert.equal(restored.ironholdTasks.warehousePhase, 1)
  const h = new IronholdGame('chains', [], {
    tasks: { ...restored.ironholdTasks, warehousePhase: 2 },
  })
  assert.deepEqual(h.warehouseLatches, ['inlet'])
  assert.equal(h.warehousePhase, 2)
  Object.assign(h.player, { x: loft.x + 28, y: loft.y, perch: null })
  strike(h, loft)
  assert.equal(h.warehouseSluiceDone, false, 'A sword below the loft cannot cut the elevated key')
  Object.assign(h.player, { x: loft.x + 28, y: loft.y, perch: WAREHOUSE_LOFT.id })
  strike(h, loft)
  assert.equal(h.warehouseSluiceDone, true)
  assert.equal(h.tide.inWater(WAREHOUSE_SLUICE.x, WAREHOUSE_SLUICE.y), true)
  assert.deepEqual(h.warehouseLatches, ['inlet', 'loft'])
  assert.equal(h._siteTaskReady('warehouse'), false)
  assert.match(ironholdObjective(h)[0], /Descend/)
})
test('warehouse partial checkpoints do not repeat completed patrols; old sluice saves remain complete', () => {
  const newSave = { warehousePhase: 2, warehouseLatches: ['inlet', 'loft'], warehouseSluice: true }
  const g = new IronholdGame('chains', [], { tasks: newSave })
  assert.equal(g.warehousePhase, 2)
  assert.equal(g.restoreWarehouseCheckpoint({ x: 820, y: -400 }), true)
  g.step(DT, {})
  assert.equal(g.warehouseWave, 3)
  assert.ok(g.enemies.every((e) => e.warehouseWave === 3))
  g.player.hp = 0
  g.step(DT, {})
  assert.equal(g.warehousePhase, 2)
  assert.equal(g.warehouseSluiceDone, true)
  assert.ok(g.player.x < 800)
  const legacy = new IronholdGame('chains', [], { tasks: { warehouseSluice: true } })
  assert.equal(legacy.warehousePhase, 3)
  assert.equal(legacy._siteTaskReady('warehouse'), true)
  assert.equal(legacy.restoreWarehouseCheckpoint(WAREHOUSE_STAIR_EXIT), true)
  legacy.step(DT, {})
  assert.equal(legacy.enemies.length, 0)
})

test('warehouse stair opening has room for normal movement without pixel-perfect steering', () => {
  const g = new IronholdGame('chains')
  for(const y of [-518,-515,-513]) for(let x=726;x<=786;x+=2) assert.ok(g.canStand(x,y,5), 'Stair rail blocks '+x+','+y)
})
