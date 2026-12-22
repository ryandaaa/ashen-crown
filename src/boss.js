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
  travel: 0.38,
}

function cutLine(game, e, p) {
  const dx = p.x - e.x,
    dy = (p.y - e.y) * ISO
  const length = Math.hypot(dx, dy)
  const ux = length > 1e-6 ? dx / length : 1
  const uy = length > 1e-6 ? dy / length : 0
  // The sword's wake stops at the first solid lip across its marked width.
  // Check the same isometric half-width that the contact and paint use.
  let range = OATH_CUT.range
  if (game.blocked) {
    for (let d = 4; d <= range; d += 4) {
      if ([-OATH_CUT.halfWidth, 0, OATH_CUT.halfWidth].some(side =>
        game.blocked(e.x + ux * d - uy * side, e.y + (uy * d + ux * side) / ISO)
      )) {
        range = Math.max(0, d - 4)
        break
      }
    }
  }
  return {
    kind: 'line',
    x: e.x - ux * 12,
    y: e.y - (uy * 12) / ISO,
    tx: e.x + ux * range,
    ty: e.y + (uy * range) / ISO,
    halfWidth: OATH_CUT.halfWidth,
  }
}

// A contact is the intersection of the player's actual swept movement and
// the moving front, not membership of the entire warning rectangle.
function cutContact(previous, player, w, from, to) {
  const dx = w.tx - w.x, dy = (w.ty - w.y) * ISO
  const len = Math.hypot(dx, dy)
  if (!len) return false
  const project = p => {
    const px = p.x - w.x, py = (p.y - w.y) * ISO
    return { along: (px * dx + py * dy) / len, side: (dx * py - dy * px) / len }
  }
  const a = project(previous), b = project(player)
  const sa = a.along - from * len, sb = b.along - to * len
  if ((sa > 0 && sb > 0) || (sa < 0 && sb < 0)) return false
  const t = sa === sb ? 0 : sa / (sa - sb)
  return Math.abs(a.side + (b.side - a.side) * t) <= w.halfWidth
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
  if (spec === OATH_CUT) m.cut = cutLine(game, e, p)
  m.spec = spec
  m.state = 'windup'
  m.windupTotal =
    spec.windup * (m.enraged && spec !== OATH_CUT ? ENRAGE_WINDUP_MULT : 1)
  m.windupLeft = m.windupTotal
  m.lock = { x: p.x, y: p.y }
  e.windup = m.windupLeft
  e.warning = warningFor(e, m, spec, 0)
}

function strikePlayer(game, e, m, damage, events, travelling = false) {
  const p = game.player, s = game._s
  if (p.invuln > 0) return false
  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = PARRY_STAGGER
    m.cool = PARRY_RECOVERY
    e.attack = 0
    if (travelling) {
      e.hit = 0.15
      events.push({ type: 'parry', x: p.x, y: p.y, tx: e.x, ty: e.y })
    } else events.push({ type: 'parry', x: e.x, y: e.y })
    return true
  }
  game._hurtPlayer(p.guard ? Math.round(damage * GUARD_MULT) : damage, events)
  return false
}

function finishCut(e, m, events, parried = false) {
  m.state = 'chase'
  if (!parried) m.cool = ENRAGE_RECOVERY
  e.warning = null
  e.windup = 0
  // Keep an explicit end event for verifying the entire stroke, including
  // a missed cut or a front stopped early by a parry.
  events.push({ type: 'oathCutEnd', x: e.x, y: e.y, parried })
}

function stepCut(game, e, m, h, events) {
  const p = game.player
  const before = m.cutProgress
  const len = isoDist(m.cut.x, m.cut.y, m.cut.tx, m.cut.ty)
  // Shortened wakes end sooner at the stone, with the same travel speed.
  const duration = OATH_CUT.travel * len / (OATH_CUT.range + 12)
  const after = Math.min(1, before + h / Math.max(duration, 0.01))
  m.cutProgress = after
  e.warning = { ...m.cut, progress: 1, travel: after }
  if (!m.cutTouched && cutContact(m.cutPlayer, p, m.cut, before, after)) {
    m.cutTouched = true
    if (strikePlayer(game, e, m, OATH_CUT.damage, events, true)) {
      finishCut(e, m, events, true)
      return
    }
  }
  m.cutPlayer = { x: p.x, y: p.y }
  if (after === 1) finishCut(e, m, events)
}

function resolveImpact(game, e, m, events) {
  const p = game.player
  const spec = m.spec
  e.attack = SWING_TIME
  e.windup = 0
  if (spec === OATH_CUT) {
    // Varric is planted like a fencing instructor. Unlike Aled's body
    // charge, only this visible sword wake travels down the locked lane.
    m.state = 'cut-travel'
    m.cutProgress = 0
    m.cutTouched = false
    m.cutPlayer = { x: p.x, y: p.y }
    e.warning = { ...m.cut, progress: 1, travel: 0 }
    events.push({ ...m.cut, type: 'oathCut', travelling: true })
    return
  }
  const center = spec === FIRE ? m.lock : { x: e.x, y: e.y }
  m.state = 'chase'
  m.cool = m.enraged ? ENRAGE_RECOVERY : RECOVERY
  e.warning = null
  events.push({ type: 'impact', x: center.x, y: center.y, radius: spec.radius })
  if (isoDist(center.x, center.y, p.x, p.y) <= spec.radius)
    strikePlayer(game, e, m, spec.damage, events)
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

  if (m.state === 'cut-travel') {
    stepCut(game, e, m, h, events)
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
