import { test } from 'node:test'
import assert from 'node:assert/strict'
import { opaqueTiles } from '../src/opaqueTiles.js'

test('opaque terrain tiles preserve RGBA and clip the last column and row', () => {
  const width = 5, height = 3
  const data = new Uint8ClampedArray(width * height * 4)
  let flushes = 0
  const c = {
    createImageData(w, h) {
      assert.deepEqual([w, h], [width, height])
      return { data }
    },
    putImageData(image, x, y) {
      assert.equal(image.data, data)
      assert.deepEqual([x, y], [0, 0])
      flushes++
    },
  }
  const base = opaqueTiles(c, width, height)
  base.tile(0, 0, 3, '#123456')
  base.tile(3, 0, 3, '#aabbcc')
  base.tile(0, 2, 3, '#fe9201')
  base.tile(3, 2, 3, '#000000')
  base.finish()
  assert.equal(flushes, 1)
  const rows = Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => [...data.slice((y * width + x) * 4, (y * width + x + 1) * 4)]))
  const a = [18, 52, 86, 255], b = [170, 187, 204, 255], d = [254, 146, 1, 255], e = [0, 0, 0, 255]
  assert.deepEqual(rows, [[a, a, a, b, b], [a, a, a, b, b], [d, d, d, e, e]])
})
