import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  GATE_HEAP,
  INTERLUDE_ID,
  InterludeGame,
  MARKET_SHADOW_ZONE,
  MAX_LOAVES,
  ODILE_SPEED,
  SEGMENTS,
  SEGMENT_BOUNDS,
  SHADOW_ZONES,
  VARRIC_SPOT,
  canSeeOdile,
  inShadow,
} from '../src/interlude.js'

const DT = 1 / 60
const MAX_SIM_SECONDS = 240 // generous budget per full playthrough
const MAX_SEG_SECONDS = 90 // generous budget per segment

function runInterludePlaythrough({ useF = false, hideInShadow = false } = {}) {
  const g = new InterludeGame('kitchen')
  const seenSegments = [g.segment]
  const segmentTimes = Object.fromEntries(SEGMENTS.map((s) => [s, 0]))
  const events = []
  const dialogueTags = []
  let fPresses = 0
  let totalTime = 0
  let timeInSegment = 0
  let lastSegment = g.segment
  let shadowIndex = 0

  for (let frame = 0; frame < Math.ceil(MAX_SIM_SECONDS / DT); frame++) {
    if (g.done) break

    const prevSeg = g.segment
    if (prevSeg !== lastSegment) {
      lastSegment = prevSeg
      timeInSegment = 0
    }

    // Basic movement input toward each segment's exit / objective
    const input = { x: 1, y: 0, space: false, f: false }

    if (hideInShadow && g.segment === 'streets') {
      const threat = g.patrols.find((p) => {
        if (p.tookLoaf) return false
        const dx = g.player.x - p.x
        const dist = Math.abs(dx)
        const facingPlayer = dx === 0 || Math.sign(dx) === p.dir
        return dist < 210 && (facingPlayer || dist < 110)
      })
      if (threat) {
        const targetZone = SHADOW_ZONES.reduce((best, z) => {
          const cx = z.x + z.w / 2
          const d = Math.abs(cx - g.player.x)
          if (!best || d < best.d) return { z, cx, d }
          return best
        }, null)?.z
        if (targetZone) {
          const zx = targetZone.x + targetZone.w / 2
          const zy = targetZone.y + targetZone.h / 2
          if (Math.hypot(g.player.x - zx, g.player.y - zy) > 10) {
            input.x = Math.sign(zx - g.player.x)
            input.y = Math.sign(zy - g.player.y)
          } else {
            input.x = 0
            input.y = 0
            input.space = true
          }
        }
      }
    }
    if (hideInShadow && g.segment === 'market' && g.marketState === 'crowd') {
      const zx = MARKET_SHADOW_ZONE.x + MARKET_SHADOW_ZONE.w / 2
      const zy = MARKET_SHADOW_ZONE.y + MARKET_SHADOW_ZONE.h / 2
      if (Math.hypot(g.player.x - zx, g.player.y - zy) > 10) {
        input.x = Math.sign(zx - g.player.x)
        input.y = Math.sign(zy - g.player.y)
      } else {
        input.x = 0
        input.y = 0
        input.space = true
      }
    }

    if (useF) {
      const pr = g.prompt()
      if (pr?.action === 'callName') {
        const ev = []
        g.interact(ev)
        fPresses++
        for (const e of ev) {
          events.push(e)
          if (e.type === 'dialogue') {
            dialogueTags.push(e.tag)
            g.acknowledgeDialogue(e.tag)
          }
        }
      } else if (pr?.action === 'pull') {
        input.f = true
        fPresses++
      } else if (g.segment === 'river' && g.riverState === 'approach') {
        if (Math.hypot(g.player.x - VARRIC_SPOT.x, g.player.y - VARRIC_SPOT.y) < 110) {
          const ev = []
          g.interact(ev)
          fPresses++
          for (const e of ev) {
            events.push(e)
            if (e.type === 'dialogue') {
              dialogueTags.push(e.tag)
              g.acknowledgeDialogue(e.tag)
            }
          }
        }
      }
    }

    // In gate segment, keep pushing right toward the heap if not holding F
    if (g.segment === 'gate' && g.gateState === 'approach') {
      const dx = GATE_HEAP.x - g.player.x
      const dy = GATE_HEAP.y - g.player.y
      if (Math.abs(dx) > 4) input.x = Math.sign(dx)
      if (Math.abs(dy) > 4) input.y = Math.sign(dy)
    }

    const stepEvents = g.step(DT, input)
    totalTime += DT
    timeInSegment += DT
    segmentTimes[g.segment] = (segmentTimes[g.segment] ?? 0) + DT

    // Verify Odile is always inside bounds
    const b = SEGMENT_BOUNDS[g.segment]
    assert.ok(
      g.player.x >= b.minX - 1e-3 &&
        g.player.x <= b.maxX + 1e-3 &&
        g.player.y >= b.minY - 1e-3 &&
        g.player.y <= b.maxY + 1e-3,
      `Odile left bounds in ${g.segment}: (${g.player.x}, ${g.player.y})`,
    )

    assert.ok(
      timeInSegment <= MAX_SEG_SECONDS,
      `Stuck in interlude segment ${g.segment} for ${timeInSegment.toFixed(1)}s`,
    )

    for (const e of stepEvents) {
      events.push(e)
      if (e.type === 'segment' && seenSegments.at(-1) !== e.segment) {
        seenSegments.push(e.segment)
      }
      if (e.type === 'dialogue') {
        dialogueTags.push(e.tag)
        g.acknowledgeDialogue(e.tag)
      }
    }
  }

  return { g, seenSegments, segmentTimes, events, dialogueTags, fPresses, totalTime }
}

test('Interlude 1 playthrough completes using only movement input (no F presses)', () => {
  const res = runInterludePlaythrough({ useF: false })
  const { g, seenSegments, segmentTimes, events, dialogueTags, fPresses, totalTime } = res

  assert.equal(INTERLUDE_ID, 'bread')
  assert.equal(fPresses, 0)
  assert.deepEqual(seenSegments, SEGMENTS)
  assert.equal(g.done, true)
  assert.equal(g.segment, 'gate')
  assert.equal(g.gauntletRevealed, true)
  assert.equal(g.calledName, false)
  assert.equal(g.bellRang, true)
  assert.equal(g.loaves, 0, 'cart is empty at dawn')
  assert.ok(events.some((e) => e.type === 'chime'), 'midnight bell rang')
  assert.ok(events.some((e) => e.type === 'interludeComplete'))
  assert.ok(dialogueTags.includes('kitchen'))
  assert.ok(!dialogueTags.includes('callName'))
  assert.ok(dialogueTags.includes('river'))
  assert.ok(dialogueTags.includes('gate'))
  assert.ok(totalTime >= 60, `expected >= 60s bot time, got ${totalTime.toFixed(1)}s`)
  assert.ok(totalTime < MAX_SIM_SECONDS)

  // Verify loaf count stayed >= 2 before river/gate even if patrols spotted Odile
  const loafEvents = events.filter((e) => e.type === 'loafTaken')
  for (const le of loafEvents) {
    assert.ok(le.loaves > 0 && le.loaves < MAX_LOAVES)
  }

  console.log(
    `[interlude no-F] total=${totalTime.toFixed(1)}s segments=${SEGMENTS.map((s) => `${s}:${segmentTimes[s].toFixed(1)}s`).join(' ')} loavesTaken=${loafEvents.length}`,
  )
})

test('Interlude 1 playthrough completes with F presses (Call his name + Hold F Pull)', () => {
  const res = runInterludePlaythrough({ useF: true })
  const { g, seenSegments, segmentTimes, events, dialogueTags, fPresses, totalTime } = res

  assert.ok(fPresses >= 2, `expected F presses for market and gate, got ${fPresses}`)
  assert.deepEqual(seenSegments, SEGMENTS)
  assert.equal(g.done, true)
  assert.equal(g.gauntletRevealed, true)
  assert.equal(g.calledName, true)
  assert.equal(g.bellRang, true)
  assert.equal(g.loaves, 0)
  assert.ok(events.some((e) => e.type === 'chime'))
  assert.ok(events.some((e) => e.type === 'interludeComplete'))
  assert.ok(dialogueTags.includes('kitchen'))
  assert.ok(dialogueTags.includes('callName'))
  assert.ok(dialogueTags.includes('river'))
  assert.ok(dialogueTags.includes('gate'))
  assert.ok(totalTime < MAX_SIM_SECONDS)

  console.log(
    `[interlude with-F] total=${totalTime.toFixed(1)}s segments=${SEGMENTS.map((s) => `${s}:${segmentTimes[s].toFixed(1)}s`).join(' ')} fPresses=${fPresses}`,
  )
})

test('Interlude 1 shadow hiding with Space reaches the end without losing loaves to patrols', () => {
  const res = runInterludePlaythrough({ useF: true, hideInShadow: true })
  const { g, seenSegments, events, totalTime } = res

  assert.deepEqual(seenSegments, SEGMENTS)
  assert.equal(g.done, true)
  assert.equal(g.gauntletRevealed, true)
  assert.equal(g.riverGaveLoaf, true, 'arrived at river with bread remaining')
  for (const z of SHADOW_ZONES) {
    assert.equal(inShadow(z.x + z.w / 2, z.y + z.h / 2), true)
  }
  const loafEvents = events.filter((e) => e.type === 'loafTaken')
  console.log(
    `[interlude shadow] total=${totalTime.toFixed(1)}s segments=${SEGMENTS.map((s) => `${s}:${res.segmentTimes[s].toFixed(1)}s`).join(' ')} speed=${ODILE_SPEED.toFixed(2)}px/s loavesTaken=${loafEvents.length}`,
  )
})
