import test from 'node:test'
import assert from 'node:assert/strict'
import {
  houseOverlays,
  shutterWindow,
  shutterNear,
  createShutter,
  stepShutter,
  shutterLight,
  SHUTTER_RANGE,
  SHUTTER_TOTAL,
} from '../src/narrative.js'

const raid = (extra = {}) => ({ finished: true, road: 'orders', ...extra })

test('the sword replaces every door and window overlay once it is left', () => {
  assert.deepEqual(houseOverlays(raid({ swordLeft: true })), ['narrative_sword_door'])
  assert.deepEqual(houseOverlays(raid()), ['narrative_house_open', 'narrative_window_open'])
})

test('the sword is not drawn before the raid is over or in the woods', () => {
  assert.deepEqual(houseOverlays({ road: 'bell', swordLeft: true }), ['narrative_house_gap'])
  assert.deepEqual(houseOverlays({ road: 'defend', swordLeft: true, finished: false }), [
    'narrative_house_gap',
    'narrative_window_peek',
  ])
  assert.deepEqual(houseOverlays(raid({ swordLeft: true, woods: true })), [])
})

test('the story overlays are unchanged without the sword', () => {
  assert.deepEqual(houseOverlays({ road: 'mira' }), [])
  assert.deepEqual(houseOverlays({ road: 'bell' }), ['narrative_house_gap'])
  assert.deepEqual(houseOverlays({ road: 'bridge' }), ['narrative_house_open', 'narrative_window_open'])
})

test('the window centre of the chalked cottage maps like the chalk does', () => {
  // cottage at (127, -125), scale 1.12, flipped, 258 x 308 on screen
  const [x, y] = shutterWindow({ x: 127, y: -125, scale: 1.12, ax: 129, ay: 308, flip: true })
  assert.ok(Math.abs(x - 72.32) < 0.01)
  assert.ok(Math.abs(y - -207.88) < 0.01)
  const [ux] = shutterWindow({ x: 0, y: 0, scale: 1, ax: 115, ay: 275, flip: false })
  assert.equal(ux, 49)
})

test('near means within 120 px of the window', () => {
  const win = [72, -208]
  assert.equal(SHUTTER_RANGE, 120)
  assert.equal(shutterNear({ x: 72, y: -208 + 120 }, win), true)
  assert.equal(shutterNear({ x: 72, y: -208 + 121 }, win), false)
  assert.equal(shutterNear({ x: 72 - 84, y: -208 + 84 }, win), true)
})

test('nothing is drawn before Chapter 1 is finished, even when Kael stands at the window', () => {
  const s = createShutter()
  const game = { finished: false }
  assert.equal(stepShutter(s, game, true, 0.1), null)
  assert.equal(game.shutterClosed, undefined)
})

test('nothing is drawn until Kael comes close', () => {
  const s = createShutter()
  const game = raid()
  for (let i = 0; i < 100; i++) assert.equal(stepShutter(s, game, false, 0.1), null)
  assert.equal(game.shutterClosed, undefined)
})

test('the shutter plays frames 0, 1, 2 with a fade, then stays on frame 3', () => {
  const s = createShutter()
  const game = raid()
  const at = (t) => {
    const next = s.t < 0 ? 0 : t - s.t
    return stepShutter(s, game, true, next)
  }
  const first = at(0)
  assert.deepEqual(first, { frame: 0, alpha: 0 })
  assert.deepEqual(at(0.125), { frame: 0, alpha: 0.5 })
  assert.deepEqual(at(0.25), { frame: 0, alpha: 1 })
  assert.deepEqual(at(0.49), { frame: 0, alpha: 1 })
  assert.deepEqual(at(0.5), { frame: 1, alpha: 1 })
  assert.deepEqual(at(0.69), { frame: 1, alpha: 1 })
  assert.deepEqual(at(0.7), { frame: 2, alpha: 1 })
  assert.deepEqual(at(0.89), { frame: 2, alpha: 1 })
  assert.equal(game.shutterClosed, undefined)
  assert.deepEqual(at(0.9), { frame: 3, alpha: 1 })
  assert.equal(game.shutterClosed, true)
})

test('it plays once: walking away or back again does not restart it', () => {
  const s = createShutter()
  const game = raid()
  stepShutter(s, game, true, 0)
  stepShutter(s, game, true, SHUTTER_TOTAL + 0.1)
  assert.equal(game.shutterClosed, true)
  for (const near of [false, true, false]) {
    assert.deepEqual(stepShutter(s, game, near, 0.016), { frame: 3, alpha: 1 })
  }
})

test('it keeps playing after Kael steps away mid-animation', () => {
  const s = createShutter()
  const game = raid()
  stepShutter(s, game, true, 0)
  assert.equal(stepShutter(s, game, false, 0.6).frame, 1)
  assert.equal(stepShutter(s, game, false, 0.5).frame, 3)
  assert.equal(game.shutterClosed, true)
})

test('a saved shutterClosed shows the shut frame at once, without playing', () => {
  const s = createShutter()
  assert.deepEqual(stepShutter(s, raid({ shutterClosed: true }), false, 0), { frame: 3, alpha: 1 })
})

test('an old save without the flag starts open', () => {
  const s = createShutter()
  const game = raid({ shutterClosed: undefined })
  assert.equal(stepShutter(s, game, false, 0.016), null)
})

test('a replay of Chapter 1 keeps the window open even with the flag carried over', () => {
  const s = createShutter()
  assert.equal(stepShutter(s, { finished: false, shutterClosed: true }, true, 0.1), null)
})

test('reduced motion shows the shut frame directly and closes it for good', () => {
  const s = createShutter()
  const game = raid()
  assert.equal(stepShutter(s, game, false, 0.016, true), null)
  assert.deepEqual(stepShutter(s, game, true, 0, true), { frame: 3, alpha: 1 })
  assert.equal(game.shutterClosed, true)
})

test('nothing happens in the woods or in Ironhold', () => {
  const s = createShutter()
  assert.equal(stepShutter(s, raid({ woods: true }), true, 0.1), null)
  assert.equal(stepShutter(s, raid({ ironhold: true }), true, 0.1), null)
})

test('the window light drops to half once the shutter is shut', () => {
  assert.equal(shutterLight(null), 1)
  assert.equal(shutterLight({ frame: 0, alpha: 0.4 }), 1)
  assert.ok(shutterLight({ frame: 2, alpha: 1 }) < shutterLight({ frame: 1, alpha: 1 }))
  assert.equal(shutterLight({ frame: 3, alpha: 1 }), 0.5)
})
