import { test } from 'node:test'
import assert from 'node:assert/strict'
import { crossing } from '../src/travel.js'
import { landscape, landscapeLayout, installLandscape, props, foliage, blocked } from '../src/world.js'
import { woodland, woodlandLayout, installWoodland, woodProps, marker, woodBlocked } from '../src/woods.js'

const village = { player: { x: 1260, y: 0 } }
const woods = { woods: true, player: { x: -560, y: 0 } }
test('pending terrain holds travel at full cover without committing destination', () => {
  for (const reduce of [false, true]) {
    let ready = false
    const advance = crossing(village, woods, reduce, { ready: () => ready })
    const a = advance(10)
    assert.equal(a.waiting, true)
    assert.equal(a.game, village)
    assert.equal(a.phase, 1)
    assert.equal(a.power, 1)
    assert.equal(a.progress, 0.5)
    assert.equal(a.done, false)
    const b = advance(100)
    assert.deepEqual(b, a, 'elapsed time alone cannot finish the crossing')
    ready = true
    const c = advance(0.01)
    assert.equal(c.game, woods)
    assert.equal(c.waiting, false)
    assert.equal(c.done, false)
    ready = false // once arrived, a preparation flag cannot take us back
    assert.equal(advance(10).done, true)
    assert.equal(advance(0).game, woods)
  }
})

function mockCanvas() {
  return { getContext: () => new Proxy({}, { get: () => () => {}, set: () => true }) }
}
const sample = (fn, x0, x1, y0, y1) => {
  const results = []
  for (let x = x0; x <= x1; x += 31) for (let y = y0; y <= y1; y += 17)
    results.push(fn(x, y))
  return results
}
test('installing worker layout preserves Emberfall collision and prop identity', () => {
  landscape(mockCanvas)
  const data = structuredClone(landscapeLayout())
  const before = sample(blocked, -800, 1450, -570, 570)
  installLandscape(data)
  assert.deepEqual(sample(blocked, -800, 1450, -570, 570), before)
  assert.equal(props.length, data.props.length)
  assert.ok(foliage.length > 0)
  for (const tree of foliage) assert.ok(props.includes(tree), 'foliage refers to actual world props')
  installLandscape(structuredClone(data))
  assert.equal(props.length, data.props.length, 'no duplicate props on installation')
})
test('installing worker layout preserves Woods collision and current grave marker', () => {
  woodland(mockCanvas)
  const data = structuredClone(woodlandLayout())
  const before = sample(woodBlocked, -760, 1410, -360, 360)
  marker.name = 'gravePulled'
  installWoodland(data)
  assert.equal(woodProps[0], marker)
  assert.equal(marker.name, 'gravePulled')
  assert.equal(woodProps.length, data.props.length + 1)
  assert.deepEqual(sample(woodBlocked, -760, 1410, -360, 360), before)
  installWoodland(structuredClone(data))
  assert.equal(woodProps.filter(p => p === marker).length, 1)
  assert.equal(woodProps.length, data.props.length + 1)
})
