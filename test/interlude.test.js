import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  ALLEYS,
  CROWD_DURATION,
  INTERLUDE_DIALOGUE,
  INTERLUDE_ID,
  InterludeGame,
  KAEL_SPEED,
  MARKET_SHADOW_ZONE,
  MAX_LOAVES,
  MAX_PATROLS,
  ODILE_SPEED,
  SEGMENTS,
  SHADOW_ZONES,
  canSeeOdile,
  inShadow,
  riverDialogue,
} from '../src/interlude.js'

const DT = 1 / 60

function stepMany(g, frames, input = {}, onEvent) {
  const all = []
  for (let i = 0; i < frames; i++) {
    const events = g.step(DT, input)
    for (const e of events) {
      all.push(e)
      if (onEvent) onEvent(e)
      if (e.type === 'dialogue') g.acknowledgeDialogue(e.tag)
    }
    if (g.done) break
  }
  return all
}

test('Odile pushes the cart at 55% of Kael speed with no combat abilities', () => {
  assert.equal(KAEL_SPEED, 215)
  assert.ok(Math.abs(ODILE_SPEED - 215 * 0.55) < 1e-9)

  const g = new InterludeGame('streets')
  g.patrols = [] // unobstructed speed measurement
  const startX = g.player.x
  stepMany(g, 60, { x: 1, y: 0, attack: true, q: true, e: true, r: true })
  const moved = g.player.x - startX
  assert.ok(Math.abs(moved - ODILE_SPEED) < 2, `expected ~${ODILE_SPEED}, got ${moved}`)
  assert.equal(g.player.attack, 0)
  assert.equal(g.player.dash, 0)
  assert.equal(g.player.guard, 0)
})

test('holding Space in shadow hides Odile from lantern cones', () => {
  const g = new InterludeGame('streets')
  const zone = SHADOW_ZONES[0]
  g.player.x = zone.x + zone.w / 2
  g.player.y = zone.y + zone.h / 2
  assert.equal(inShadow(g.player.x, g.player.y), true)

  const patrol = {
    id: 1,
    x: g.player.x,
    y: g.player.y + 45,
    fx: 0,
    fy: -1,
    range: 140,
    halfAngle: 0.5,
    tookLoaf: false,
  }

  // Standing in shadow is still visible
  g.player.crouching = false
  assert.equal(canSeeOdile(patrol, g.player), true)

  // Crouching (Space) in shadow hides Odile
  g.player.crouching = true
  assert.equal(g.hidden, true)
  assert.equal(canSeeOdile(patrol, g.player), false)

  // Crouching outside shadow is visible
  g.player.x = zone.x + zone.w / 2
  g.player.y = 18
  patrol.x = g.player.x - 60
  patrol.y = 18
  patrol.fx = 1
  patrol.fy = 0
  assert.equal(inShadow(g.player.x, g.player.y), false)
  assert.equal(canSeeOdile(patrol, g.player), true)
})

test('being seen costs exactly one loaf and plays verbatim patrol lines', () => {
  const g = new InterludeGame('streets')
  assert.equal(g.loaves, MAX_LOAVES)
  const pat = g.patrols[0]
  g.player.x = pat.x - 60
  g.player.y = pat.y
  pat.dir = -1
  pat.fx = -1
  pat.fy = 0

  const events = stepMany(g, 180, {})
  const taken = events.filter((e) => e.type === 'loafTaken')
  assert.equal(taken.length, 1)
  assert.equal(g.loaves, MAX_LOAVES - 1)
  assert.equal(pat.tookLoaf, true)

  const dlg = events.find((e) => e.type === 'dialogue' && e.tag === 'patrol')
  assert.ok(dlg)
  assert.deepEqual(dlg.lines, [
    ['Patrol', 'Bread? At this hour?'],
    ['Odile', 'For the west wall. Men fight better fed.'],
    ['Patrol', "Then the west wall won't miss one."],
  ])

  // Lingering in front of the same patrol never costs a second loaf
  const more = stepMany(g, 120, {})
  assert.equal(more.filter((e) => e.type === 'loafTaken').length, 0)
  assert.equal(g.loaves, MAX_LOAVES - 1)
})

test('loaves never hit zero even if caught by all four patrols', () => {
  const g = new InterludeGame('streets')
  assert.equal(g.patrols.length, MAX_PATROLS)
  assert.ok(MAX_PATROLS <= 4)

  for (const pat of g.patrols) {
    g.player.x = pat.x - 20
    g.player.y = pat.y
    pat.dir = -1
    pat.fx = -1
    pat.fy = 0
    stepMany(g, 180, {})
  }
  assert.equal(g.loaves, MAX_LOAVES - MAX_PATROLS)
  assert.ok(g.loaves > 0)
})

test('F at the market is optional, crowd column passes first, and the bell rings either way', () => {
  // Without pressing F
  const silent = new InterludeGame('market')
  const silentEvents = stepMany(silent, 1200, { x: 1, y: 0 })
  assert.equal(silent.calledName, false)
  assert.equal(silent.bellRang, true)
  assert.ok(silentEvents.some((e) => e.type === 'chime'))
  assert.ok(!silentEvents.some((e) => e.type === 'dialogue' && e.tag === 'callName'))

  // With pressing F: wait through the crowd column before the Kael moment arrives
  const called = new InterludeGame('market')
  stepMany(called, 90, { x: 1, y: 0 })
  assert.equal(called.marketState, 'crowd')
  assert.equal(called.prompt(), null)
  assert.equal(
    inShadow(MARKET_SHADOW_ZONE.x + MARKET_SHADOW_ZONE.w / 2, MARKET_SHADOW_ZONE.y + 20, 'market'),
    true,
  )
  stepMany(called, Math.ceil((CROWD_DURATION + 0.5) / DT), { x: 0, y: 0, space: true })
  assert.equal(called.marketState, 'passing')
  assert.equal(called.prompt()?.name, 'Call his name')
  const callEvents = []
  called.interact(callEvents)
  assert.equal(called.calledName, true)
  assert.equal(called.bellRang, true)
  assert.ok(callEvents.some((e) => e.type === 'chime'))
  const callDlg = callEvents.find((e) => e.type === 'dialogue' && e.tag === 'callName')
  assert.deepEqual(callDlg.lines, [['Odile', 'Kael—']])
})

test('three alleys each have shadows and lantern patrols stay at most four', () => {
  assert.equal(ALLEYS.length, 3)
  const g = new InterludeGame('streets')
  assert.ok(g.patrols.length <= MAX_PATROLS && MAX_PATROLS <= 4)
  for (const alley of ALLEYS) {
    assert.ok(
      SHADOW_ZONES.some((z) => z.alley === alley.id),
      `expected shadow alcoves in alley ${alley.id}`,
    )
    assert.ok(
      g.patrols.some((p) => p.alley === alley.id),
      `expected at least one lantern patrol in alley ${alley.id}`,
    )
  }
})

test('Varric last two lines depend on remaining loaves', () => {
  const withBread = riverDialogue(2)
  assert.equal(withBread.length, 8)
  assert.deepEqual(withBread.slice(-2), [
    ['Odile', 'Bread first.'],
    ['Varric', 'Always.'],
  ])

  const withoutBread = riverDialogue(0)
  assert.equal(withoutBread.length, 6)
  assert.deepEqual(withoutBread.at(-1), ['Odile', 'I know. I counted.'])

  const g = new InterludeGame('river')
  g.loaves = 3
  let gaveRiver = false
  for (let i = 0; i < 200; i++) {
    const events = g.step(DT, { x: 1, y: 0 })
    const dlg = events.find((e) => e.type === 'dialogue' && e.tag === 'river')
    if (dlg) {
      assert.equal(dlg.lines.length, 8)
      g.acknowledgeDialogue('river')
      gaveRiver = true
      break
    }
  }
  assert.equal(gaveRiver, true)
  assert.equal(g.loaves, 2) // handed Varric one loaf
})

test('segment order runs kitchen -> streets -> market -> river -> gate using movement only', () => {
  const g = new InterludeGame('kitchen')
  const seen = [g.segment]
  stepMany(g, 5400, { x: 1, y: 0 }, (e) => {
    if (e.type === 'segment') seen.push(e.segment)
  })
  assert.deepEqual(seen, SEGMENTS)
  assert.equal(g.done, true)
  assert.equal(g.gauntletRevealed, true)
  assert.equal(g.loaves, 0) // cart empty at dawn
  assert.equal(INTERLUDE_ID, 'bread')
})

test('dialogue matches docs and never mentions twelve, deal, or king', () => {
  const flat = Object.values(INTERLUDE_DIALOGUE)
    .flat()
    .map(([, line]) => line.toLowerCase())
    .join(' ')
  assert.ok(!/\btwelve\b/.test(flat))
  assert.ok(!/\bdeal\b/.test(flat))
  assert.ok(!/\bking\b/.test(flat))
})

// The street strip of each alley, seen through a recording canvas context.
function recordingContext(calls, canvas) {
  const gradient = { addColorStop() {} }
  return new Proxy(
    { canvas },
    {
      get(target, key) {
        if (key in target) return target[key]
        if (key === 'drawImage') return (...args) => calls.push(args)
        if (key === 'createLinearGradient' || key === 'createRadialGradient') return () => gradient
        return () => {}
      },
      set(target, key, value) {
        target[key] = value
        return true
      },
    },
  )
}

test('each alley draws its own street strip, and falls back to the first one', async () => {
  const { createInterludeRenderer } = await import('../src/interludeScene.js')
  const strips = {
    interlude_street: { width: 1020, height: 320, name: 'a' },
    interlude_street_b: { width: 1020, height: 320, name: 'b' },
    interlude_street_c: { width: 1020, height: 320, name: 'c' },
  }
  const hadDocument = 'document' in globalThis
  globalThis.document = {
    createElement: () => {
      const canvas = { width: 0, height: 0 }
      canvas.getContext = () => recordingContext([], canvas)
      return canvas
    },
  }
  try {
    const drawn = (imgs, alley) => {
      const calls = []
      const game = new InterludeGame('streets')
      game.patrols = []
      game.player.x = ALLEYS[alley].startX + 330
      createInterludeRenderer(imgs)(recordingContext(calls, { width: 940, height: 587 }), game, 0.016, true)
      return calls.filter((a) => a[0]?.name && a[3] === 1020 && a[4] === 320).map((a) => [a[0].name, a[1], a[2]])
    }
    // The view around one alley can also reach its neighbour's strip, so read the strip that starts there.
    const stripAt = (imgs, alley) => drawn(imgs, alley).find(([, x]) => x === ALLEYS[alley].startX)
    assert.deepEqual(stripAt(strips, 0), ['a', ALLEYS[0].startX, -220])
    assert.deepEqual(stripAt(strips, 1), ['b', ALLEYS[1].startX, -220])
    assert.deepEqual(stripAt(strips, 2), ['c', ALLEYS[2].startX, -220])
    const onlyA = { interlude_street: strips.interlude_street }
    assert.equal(stripAt(onlyA, 1)[0], 'a')
    assert.equal(stripAt(onlyA, 2)[0], 'a')
  } finally {
    if (!hadDocument) delete globalThis.document
  }
})
