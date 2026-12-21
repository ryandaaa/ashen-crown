// Two timber stop-keys hold the warehouse sluice shut. The second is above
// the yard on the existing loading loft; a sword strike from below cannot cut it.
export const WAREHOUSE_LATCHES = Object.freeze([
  { id: 'inlet', x: 755, y: -285, perch: null },
  { id: 'loft', x: 875, y: -466, perch: 'warehouse-loft' },
])
export const WAREHOUSE_APPROACH = { x: 722, y: -285 }
export const WAREHOUSE_STAIR_EXIT = { x: 695, y: -492 }
export const WAREHOUSE_LOFT_ENTRY = { x: 756, y: -515 }
export const WAREHOUSE_LOFT_LANDING = { x: 786, y: -515, perch: 'warehouse-loft' }
export const isWarehouseZone = (p) => p.x > 600 && p.x < 1240 && p.y < -175

export function readWarehouseTasks(raw, complete = false) {
  const ids = WAREHOUSE_LATCHES.map((l) => l.id)
  const phase = Number.isInteger(raw?.warehousePhase)
    ? Math.max(0, Math.min(3, raw.warehousePhase))
    : null
  // Old saves had one all-or-nothing sluice flag; never replay their work.
  if (complete || (raw?.warehouseSluice === true && phase === null))
    return { latches: ids, phase: 3 }
  const latches =
    raw?.warehouseSluice === true
      ? ids
      : ids.filter(
          (id) => Array.isArray(raw?.warehouseLatches) && raw.warehouseLatches.includes(id),
        )
  // The inlet must be released before the loft stop-key.
  if (!latches.includes('inlet')) latches.length = 0
  return {
    latches,
    phase: Math.min(phase ?? 0, latches.length === 2 ? 3 : latches.length === 1 ? 2 : 1),
  }
}

export function slashCutsLatch(ev, p, latch) {
  if (ev.type !== 'slash' || (p.perch ?? null) !== latch.perch) return false
  const dx = latch.x - ev.x,
    dy = latch.y - ev.y
  const d = Math.hypot(dx, dy * 1.55)
  if (d > 70) return false
  if (d < 12) return true
  const vx = ev.tx - ev.x,
    vy = ev.ty - ev.y
  const mag = Math.hypot(vx, vy) * Math.hypot(dx, dy)
  // The visible blade must actually point towards the timber.
  return mag > 0 && (dx * vx + dy * vy) / mag >= 0.66
}

// The rope is drawn from the stop-key to the actual gate pulley. Once cut,
// it drops into two short slack ends rather than floating as a decorative beam.
export function drawSluiceLink(c, latch, cut) {
  const a = { x: latch.x, y: latch.y - (latch.perch ? 62 : 0) - 27 }
  const b = { x: 881, y: -339 }
  c.save()
  c.lineCap = 'square'
  for (const [width, color] of [
    [4, '#252333'],
    [2, cut ? '#6d5847' : '#bb9366'],
  ]) {
    c.strokeStyle = color
    c.lineWidth = width
    c.beginPath()
    c.moveTo(a.x, a.y)
    if (cut) {
      c.lineTo(a.x + Math.sign(b.x - a.x) * 14, a.y + 15)
      c.moveTo(b.x, b.y)
      c.lineTo(b.x - 10, b.y + 20)
    } else {
      c.lineTo(Math.round((a.x + b.x) / 2), Math.round((a.y + b.y) / 2 + 5))
      c.lineTo(b.x, b.y)
    }
    c.stroke()
  }
  c.restore()
}

export function drawStopKey(c, latch, cut, active) {
  const x = latch.x,
    y = latch.y - (latch.perch ? 62 : 0)
  c.save()
  c.fillStyle = '#1c223380'
  c.beginPath()
  c.ellipse(x, y, 22, 8, 0, 0, Math.PI * 2)
  c.fill()
  c.fillStyle = '#252333'
  c.fillRect(x - 12, y - 36, 24, 36)
  c.fillStyle = '#725241'
  c.fillRect(x - 10, y - 34, 20, 32)
  c.fillStyle = '#986d4c'
  c.fillRect(x - 8, y - 33, 5, 30)
  c.fillStyle = '#44404a'
  c.fillRect(x - 12, y - 25, 24, 6)
  c.fillRect(x - 12, y - 9, 24, 5)
  // Cut keys lie broken beneath the iron keeper; uncut keys remain vertical.
  if (cut) {
    c.fillStyle = '#b89367'
    c.fillRect(x - 17, y - 4, 13, 5)
    c.fillRect(x + 3, y - 4, 13, 5)
    c.fillStyle = '#273241'
    c.fillRect(x - 3, y - 17, 6, 14)
  } else {
    c.fillStyle = active ? '#ecc780' : '#b89367'
    c.fillRect(x - 4, y - 32, 8, 22)
    c.fillStyle = '#5b3b32'
    c.fillRect(x - 2, y - 28, 2, 16)
    c.fillStyle = '#f1cf89'
    c.fillRect(x - 6, y - 34, 12, 4)
  }
  c.restore()
}
