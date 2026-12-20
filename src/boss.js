// Lord Varric boss behaviour. Game._updateEnemy calls updateBoss in place of the
// normal AI when e.boss is true. Distances use iso space (dy scaled by ISO).

const ISO = 1.55
const MAX_STEP = 0.1
const SPEED = 130
const BODY_RADIUS = 10
const REACH = 53
const SWING_TIME = 0.34
const ENRAGE_WINDUP_MULT = 0.6
const RECOVERY = 1.1
const ENRAGE_RECOVERY = 0.6
const PARRY_STAGGER = 1.2
const PARRY_RECOVERY = 0.6
const GUARD_MULT = 0.35
const PARRY_MANA = 10

const SMASH = { kind: 'smash', radius: 105, windup: 1.0, damage: 18 }
const FIRE = { kind: 'fire', radius: 85, windup: 1.2, damage: 16 }
const OATH_CUT = {
  kind: 'oathCut',
  range: 164,
  halfWidth: 24,
  windup: 0.78,
  damage: 20,
}

function cutLine(e, p) {
  const dx = p.x - e.x,
    dy = (p.y - e.y) * ISO
  const length = Math.hypot(dx, dy)
  const ux = length > 1e-6 ? dx / length : 1
  const uy = length > 1e-6 ? dy / length : 0
  return {
    kind: 'line',
    x: e.x - ux * 12,
    y: e.y - (uy * 12) / ISO,
    tx: e.x + ux * OATH_CUT.range,
    ty: e.y + (uy * OATH_CUT.range) / ISO,
    halfWidth: OATH_CUT.halfWidth,
  }
}

function inCut(p, w) {
  const dx = w.tx - w.x,
    dy = (w.ty - w.y) * ISO
  const len = Math.hypot(dx, dy)
  const px = p.x - w.x,
    py = (p.y - w.y) * ISO
  const along = (px * dx + py * dy) / len
  return (
    along >= 0 &&
    along <= len &&
    Math.abs((dx * py - dy * px) / len) <= w.halfWidth
  )
}

const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const isoDist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) * ISO)

function unit(x, y) {
  const len = Math.hypot(x, y)
  return len > 1e-6 ? { x: x / len, y: y / len } : { x: 0, y: 0 }
}

function faceTo(e, dir) {
  if (dir.x || dir.y) {
    e.fx = dir.x
    e.fy = dir.y
  }
}

function warningFor(e, m, spec, progress) {
  if (spec === OATH_CUT) return { ...m.cut, progress }
  const center = spec === FIRE ? m.lock : { x: e.x, y: e.y }
  return { x: center.x, y: center.y, radius: spec.radius, progress }
}

function startSpecial(game, e, m) {
  const p = game.player
  const sequence = m.enraged ? [OATH_CUT, FIRE, SMASH] : [SMASH, FIRE]
  const spec = sequence[(m.moveIndex ?? 0) % sequence.length]
  m.moveIndex = ((m.moveIndex ?? 0) + 1) % sequence.length
  if (spec === OATH_CUT) m.cut = cutLine(e, p)
  m.spec = spec
  m.state = 'windup'
  m.windupTotal =
    spec.windup * (m.enraged && spec !== OATH_CUT ? ENRAGE_WINDUP_MULT : 1)
  m.windupLeft = m.windupTotal
  m.lock = { x: p.x, y: p.y }
  e.windup = m.windupLeft
  e.warning = warningFor(e, m, spec, 0)
}

function resolveImpact(game, e, m, events) {
  const p = game.player
  const s = game._s
  const spec = m.spec
  const center = spec === FIRE ? m.lock : { x: e.x, y: e.y }

  m.state = 'chase'
  m.cool = m.enraged ? ENRAGE_RECOVERY : RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null
  if (spec === OATH_CUT) events.push({ ...m.cut, type: 'oathCut' })
  else
    events.push({
      type: 'impact',
      x: center.x,
      y: center.y,
      radius: spec.radius,
    })

  if (
    spec === OATH_CUT
      ? !inCut(p, m.cut)
      : isoDist(center.x, center.y, p.x, p.y) > spec.radius
  )
    return
  if (p.invuln > 0) return

  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = PARRY_STAGGER
    m.cool = PARRY_RECOVERY
    events.push({ type: 'parry', x: e.x, y: e.y })
    return
  }

  game._hurtPlayer(
    p.guard ? Math.round(spec.damage * GUARD_MULT) : spec.damage,
    events,
  )
}

export function updateBoss(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = Math.max(0, (m.cool ?? 0) - h)
  m.stagger = Math.max(0, (m.stagger ?? 0) - h)
  e.hit = Math.max(0, e.hit - h)
  e.attack = Math.max(0, e.attack - h)
  e.moving = false

  if (!m.enraged && e.hp <= e.maxHp / 2) {
    m.enraged = true
    m.moveIndex = 0
    events.push({ type: 'enrage', x: e.x, y: e.y })
  }

  // Brief stagger after a parry: no movement and no attacks.
  if (m.stagger > 0) {
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  // Telegraph. The windup is tracked in m, so a player hit cannot cancel it
  // (the engine zeroes e.windup on every hit, and it is restored here).
  if (m.state === 'windup') {
    const spec = m.spec
    const aimTarget = spec === SMASH ? p : m.lock
    faceTo(e, unit(aimTarget.x - e.x, aimTarget.y - e.y))
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      e.warning = warningFor(e, m, spec, 1 - m.windupLeft / m.windupTotal)
      return
    }
    resolveImpact(game, e, m, events)
    return
  }

  // Approach the hero. Inside reach, start the next special once recovered.
  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)
  e.warning = null
  e.windup = 0
  faceTo(e, toP)

  const reach = m.enraged && m.moveIndex === 0 ? 118 : REACH
  if (dist <= reach) {
    if (m.cool <= 0) startSpecial(game, e, m)
    return
  }

  const moved = game.moveBody(
    e,
    toP.x * SPEED * h,
    toP.y * SPEED * h,
    BODY_RADIUS,
  )
  e.moving = moved > 1e-3
}
