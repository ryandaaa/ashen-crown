// Chapter I shield captain. Game._updateEnemy calls updateWarden instead of the
// normal AI when e.warden is true. Game._hitEnemy calls shieldHit first and
// applies the returned damage itself.

const ISO = 1.55
const MAX_STEP = 0.1
const SPEED = 110
const BODY_RADIUS = 8
const RANGE = 46
const MACE_WINDUP = 0.85
const MACE_RADIUS = 50
const MACE_DAMAGE = 21
const GUARD_MULT = 0.4
const SWING_TIME = 0.34
const RECOVERY = 1.3
const PARRY_STAGGER = 0.6
const PARRY_RECOVERY = 0.8
const PARRY_MANA = 10
const SHIELD_MAX = 3
const BREAK_TIME = 3
const LIGHTNING_DAMAGE = 2

const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const dec = (v, h) => Math.max(0, (v ?? 0) - h)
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

function ensureShield(e) {
  if (e.shield === undefined) {
    e.shield = SHIELD_MAX
    e.shielded = true
    e.shieldDown = 0
  }
}

function breakShield(e, events) {
  e.shield = 0
  e.shielded = false
  e.shieldDown = BREAK_TIME
  events.push({ type: 'break', x: e.x, y: e.y })
}

// Returns the damage that should reach the warden. Frontal melee is blocked
// until the third blow shatters the shield. Lightning (damage >= 2) and rear
// hits break the shield and pass their damage through. Never calls _hitEnemy.
export function shieldHit(game, e, damage, events) {
  ensureShield(e)
  const amount = finite(damage)
  if (!e.shielded) return amount

  const p = game.player
  const rear = (p.x - e.x) * e.fx + (p.y - e.y) * e.fy < 0
  if (amount >= LIGHTNING_DAMAGE || rear) {
    breakShield(e, events)
    return amount
  }

  e.shield = clamp(e.shield - 1, 0, SHIELD_MAX)
  events.push({ type: 'block', x: e.x, y: e.y })
  if (e.shield === 0) breakShield(e, events)
  return 0
}

function startMace(e, m) {
  m.state = 'windup'
  m.windupLeft = MACE_WINDUP
  e.windup = m.windupLeft
  e.warning = { x: e.x, y: e.y, radius: MACE_RADIUS, progress: 0 }
}

function resolveMace(game, e, m, events) {
  const p = game.player
  const s = game._s

  m.state = 'chase'
  m.cool = RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null
  events.push({ type: 'impact', x: e.x, y: e.y, radius: MACE_RADIUS })

  if (isoDist(e.x, e.y, p.x, p.y) > MACE_RADIUS) return
  if (p.invuln > 0) return

  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = PARRY_STAGGER
    m.cool = PARRY_RECOVERY
    if (e.shielded) breakShield(e, events)
    events.push({ type: 'parry', x: e.x, y: e.y })
    return
  }

  game._hurtPlayer(p.guard ? Math.round(MACE_DAMAGE * GUARD_MULT) : MACE_DAMAGE, events)
}

export function updateWarden(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  ensureShield(e)
  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  // Broken shields come back once the break timer runs out.
  if (!e.shielded) {
    e.shieldDown = dec(e.shieldDown, h)
    if (e.shieldDown === 0) {
      e.shield = SHIELD_MAX
      e.shielded = true
    }
  }

  // Brief stagger after a parry: no movement and no attacks.
  if (m.stagger > 0) {
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  // Telegraph. The windup lives in m and is mirrored onto e every frame, so
  // Game._hitEnemy zeroing e.windup cannot cancel it.
  if (m.state === 'windup') {
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      e.warning = {
        x: e.x,
        y: e.y,
        radius: MACE_RADIUS,
        progress: 1 - m.windupLeft / MACE_WINDUP,
      }
      return
    }
    resolveMace(game, e, m, events)
    return
  }

  // Walk in until within RANGE, then start the mace strike once recovered.
  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)
  e.warning = null
  e.windup = 0
  faceTo(e, toP)

  if (dist <= RANGE) {
    if (m.cool <= 0) startMace(e, m)
    return
  }

  const moved = game.moveBody(e, toP.x * SPEED * h, toP.y * SPEED * h, BODY_RADIUS)
  e.moving = moved > 1e-3
}
