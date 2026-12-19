// Chapter III Ironhold harbor enemies and dry-ground preference.
// Same add-on style as src/warden.js: Game._updateEnemy calls updateHarborEnemy
// when e.netter, e.hookman, or e.sergeant is set, and Game._hitEnemy calls
// harborHit first and applies the returned damage itself.

const ISO = 1.55
const MAX_STEP = 0.1
const PLAYER_RADIUS = 5
const SWING_TIME = 0.34
const SWING_IMPACT_LEFT = 0.16
const GUARD_DAMAGE = 5
const PARRY_MANA = 10

export const NETTER_HP = 2
export const NETTER_RANGE = 160
export const NETTER_SPEED = 100
export const NETTER_RADIUS = 6
export const NETTER_WINDUP = 0.55
export const NETTER_RECOVERY = 3.2
export const NET_SLOW_MULT = 0.5
export const NET_DURATION = 1.5

export const HOOKMAN_HP = 3
export const HOOKMAN_RANGE = 130
export const HOOKMAN_SPEED = 100
export const HOOKMAN_RADIUS = 7
export const HOOKMAN_WINDUP = 0.7
export const HOOKMAN_PULL = 80
export const HOOKMAN_RECOVERY = 2.0
export const HOOKMAN_PARRY_STAGGER = 2.0
export const HOOKMAN_MELEE_REACH = 44
export const HOOKMAN_MELEE_WINDUP = 0.55
export const HOOKMAN_MELEE_STRIKE_REACH = 58
export const HOOKMAN_MELEE_DAMAGE = 14
export const HOOKMAN_MELEE_RECOVERY = 0.9

export const SERGEANT_HP = 6
export const SERGEANT_SPEED = 112
export const SERGEANT_RADIUS = 8
export const SERGEANT_RANGE = 48
export const SERGEANT_WINDUP = 0.6
export const SERGEANT_STRIKE_REACH = 60
export const SERGEANT_DAMAGE = 16
export const SERGEANT_RECOVERY = 1.1
export const SERGEANT_PARRY_STAGGER = 0.9

const DRY_ANGLES = [0, 0.52, -0.52, 1.05, -1.05, 1.57, -1.57, 2.09, -2.09]
const ESCAPE_RADII = [16, 32, 56, 88, 128]
const ESCAPE_DIRS = 8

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

function isRearHit(game, e) {
  const p = game.player
  return (p.x - e.x) * e.fx + (p.y - e.y) * e.fy < 0
}

function baseEnemy(x, y, hp, extra) {
  return {
    x,
    y,
    fx: -1,
    fy: 0,
    hp,
    maxHp: hp,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
    ...extra,
  }
}

export function createNetter(x, y) {
  return baseEnemy(x, y, NETTER_HP, { netter: true })
}

export function createHookman(x, y) {
  return baseEnemy(x, y, HOOKMAN_HP, { hookman: true, poleBroken: false })
}

export function createSergeant(x, y) {
  return baseEnemy(x, y, SERGEANT_HP, { sergeant: true, elite: true, highGuard: true })
}

// ---------------------------------------------------------------------------
// Damage filtering
// ---------------------------------------------------------------------------

// Returns the damage that reaches the Guard Sergeant.
// Lightning from above (Q, E, R) is never blocked. Rear hits always land.
// Frontal combo hit 3 is parried even if high guard is momentarily down.
// While holding high guard, all other frontal melee is blocked.
export function sergeantHit(game, e, damage, events, meta) {
  if (e.highGuard === undefined) {
    e.highGuard = true
    e.elite = true
  }
  const amount = finite(damage)
  if (meta?.lightning) return amount
  if (isRearHit(game, e)) return amount

  const combo = meta?.combo ?? game._s?.combo ?? 0
  if (combo === 3) {
    events.push({ type: 'sergeantParry', x: e.x, y: e.y, first: !e.parriedThird })
    e.parriedThird = true
    return 0
  }

  if (e.highGuard) {
    events.push({ type: 'block', x: e.x, y: e.y })
    return 0
  }

  return amount
}

export function harborHit(game, e, damage, events, meta) {
  if (e.sergeant) return sergeantHit(game, e, damage, events, meta)
  return finite(damage)
}

// ---------------------------------------------------------------------------
// Netter
// ---------------------------------------------------------------------------

function resolveNet(game, e, m, events) {
  const p = game.player
  m.state = 'chase'
  m.cool = NETTER_RECOVERY
  e.windup = 0
  e.warning = null
  if (isoDist(e.x, e.y, p.x, p.y) > NETTER_RANGE) return
  if (p.invuln > 0) return
  p.netted = NET_DURATION
  events.push({ type: 'net', x: e.x, y: e.y, tx: p.x, ty: p.y, duration: NET_DURATION })
}

export function updateNetter(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (m.stagger > 0) {
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)
  faceTo(e, toP)

  if (m.state === 'windup') {
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      e.warning = {
        x: m.lock?.x ?? p.x,
        y: m.lock?.y ?? p.y,
        radius: 24,
        progress: 1 - m.windupLeft / NETTER_WINDUP,
      }
      return
    }
    resolveNet(game, e, m, events)
    return
  }

  e.warning = null
  e.windup = 0
  if (dist <= NETTER_RANGE) {
    if (m.cool <= 0) {
      m.state = 'windup'
      m.windupLeft = NETTER_WINDUP
      m.lock = { x: p.x, y: p.y }
      e.windup = NETTER_WINDUP
      e.warning = { x: p.x, y: p.y, radius: 24, progress: 0 }
    }
    return
  }

  const moved = game.moveBody(e, toP.x * NETTER_SPEED * h, toP.y * NETTER_SPEED * h, NETTER_RADIUS)
  e.moving = moved > 1e-3
}

// ---------------------------------------------------------------------------
// Hookman
// ---------------------------------------------------------------------------

function resolveHook(game, e, m, events) {
  const p = game.player
  const s = game._s

  m.state = 'chase'
  m.cool = HOOKMAN_RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null

  if (isoDist(e.x, e.y, p.x, p.y) > HOOKMAN_RANGE) return
  if (p.invuln > 0) return

  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    e.poleBroken = true
    m.stagger = HOOKMAN_PARRY_STAGGER
    m.cool = HOOKMAN_RECOVERY
    events.push({ type: 'parry', x: e.x, y: e.y })
    events.push({ type: 'hookBreak', x: e.x, y: e.y })
    return
  }

  const dx = e.x - p.x
  const dy = e.y - p.y
  const worldDist = Math.hypot(dx, dy)
  if (worldDist <= 1e-6) return
  const pullDist = Math.min(HOOKMAN_PULL, worldDist)
  const dir = { x: dx / worldDist, y: dy / worldDist }
  const pulled = game.moveBody(p, dir.x * pullDist, dir.y * pullDist, PLAYER_RADIUS)
  events.push({ type: 'hook', x: e.x, y: e.y, tx: p.x, ty: p.y, pulled })
}

export function updateHookman(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  if (e.poleBroken === undefined) e.poleBroken = false
  const p = game.player
  const s = game._s
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (m.stagger > 0) {
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)

  if (e.poleBroken) {
    if (e.attack > 0) {
      if (!m.struck && e.attack <= SWING_IMPACT_LEFT) {
        m.struck = true
        if (dist <= HOOKMAN_MELEE_STRIKE_REACH && p.invuln <= 0) {
          if (s.parryTimer > 0) {
            s.parryTimer = 0
            e.attack = 0
            m.stagger = SERGEANT_PARRY_STAGGER
            m.cool = HOOKMAN_MELEE_RECOVERY
            p.mana = Math.min(100, p.mana + PARRY_MANA)
            events.push({ type: 'parry', x: e.x, y: e.y })
          } else {
            game._hurtPlayer(p.guard ? GUARD_DAMAGE : HOOKMAN_MELEE_DAMAGE, events)
          }
        }
      }
      return
    }
    if (e.windup > 0) {
      faceTo(e, toP)
      e.windup = Math.max(0, e.windup - h)
      if (e.windup === 0) {
        e.attack = SWING_TIME
        m.struck = false
        m.cool = HOOKMAN_MELEE_RECOVERY
      }
      return
    }
    faceTo(e, toP)
    if (dist <= HOOKMAN_MELEE_REACH) {
      if (m.cool <= 0) e.windup = HOOKMAN_MELEE_WINDUP
      return
    }
    const moved = game.moveBody(e, toP.x * HOOKMAN_SPEED * h, toP.y * HOOKMAN_SPEED * h, HOOKMAN_RADIUS)
    e.moving = moved > 1e-3
    return
  }

  faceTo(e, toP)

  if (m.state === 'windup') {
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      e.warning = {
        x: e.x,
        y: e.y,
        radius: HOOKMAN_RANGE,
        progress: 1 - m.windupLeft / HOOKMAN_WINDUP,
      }
      return
    }
    resolveHook(game, e, m, events)
    return
  }

  e.warning = null
  e.windup = 0
  if (dist <= HOOKMAN_RANGE) {
    if (m.cool <= 0) {
      m.state = 'windup'
      m.windupLeft = HOOKMAN_WINDUP
      e.windup = HOOKMAN_WINDUP
      e.warning = { x: e.x, y: e.y, radius: HOOKMAN_RANGE, progress: 0 }
    }
    return
  }

  const moved = game.moveBody(e, toP.x * HOOKMAN_SPEED * h, toP.y * HOOKMAN_SPEED * h, HOOKMAN_RADIUS)
  e.moving = moved > 1e-3
}

// ---------------------------------------------------------------------------
// Guard Sergeant
// ---------------------------------------------------------------------------

export function updateSergeant(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  if (e.highGuard === undefined) {
    e.highGuard = true
    e.elite = true
  }
  const p = game.player
  const s = game._s
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (m.stagger > 0) {
    e.highGuard = false
    e.windup = 0
    e.warning = null
    return
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)

  if (e.attack > 0) {
    e.highGuard = false
    if (!m.struck && e.attack <= SWING_IMPACT_LEFT) {
      m.struck = true
      if (dist <= SERGEANT_STRIKE_REACH && p.invuln <= 0) {
        if (s.parryTimer > 0) {
          s.parryTimer = 0
          e.attack = 0
          e.highGuard = false
          m.stagger = SERGEANT_PARRY_STAGGER
          m.cool = SERGEANT_RECOVERY
          p.mana = Math.min(100, p.mana + PARRY_MANA)
          events.push({ type: 'parry', x: e.x, y: e.y })
        } else {
          game._hurtPlayer(p.guard ? GUARD_DAMAGE : SERGEANT_DAMAGE, events)
        }
      }
    }
    return
  }

  e.highGuard = true

  if (e.windup > 0) {
    faceTo(e, toP)
    e.windup = Math.max(0, e.windup - h)
    if (e.windup === 0) {
      e.attack = SWING_TIME
      m.struck = false
      m.cool = SERGEANT_RECOVERY
    }
    return
  }

  faceTo(e, toP)
  if (dist <= SERGEANT_RANGE) {
    if (m.cool <= 0) e.windup = SERGEANT_WINDUP
    return
  }

  const moved = game.moveBody(
    e,
    toP.x * SERGEANT_SPEED * h,
    toP.y * SERGEANT_SPEED * h,
    SERGEANT_RADIUS,
  )
  e.moving = moved > 1e-3
}

export function updateHarborEnemy(game, e, m, dt, events) {
  if (e.netter) {
    updateNetter(game, e, m, dt, events)
    return true
  }
  if (e.hookman) {
    updateHookman(game, e, m, dt, events)
    return true
  }
  if (e.sergeant) {
    updateSergeant(game, e, m, dt, events)
    return true
  }
  return false
}

// ---------------------------------------------------------------------------
// Plain loyalists avoid water when a dry spot is reachable
// ---------------------------------------------------------------------------

export function drySteer(game, e, vx, vy, dt, radius = 6) {
  const tide = game.tide
  if (!tide) return { vx, vy }
  const speed = Math.hypot(vx, vy)
  if (speed < 1e-6) return { vx, vy }
  const h = clamp(finite(dt), 0, MAX_STEP)
  const stepX = vx * h
  const stepY = vy * h

  if (!tide.inWater(e.x + stepX, e.y + stepY) && !tide.inWater(e.x, e.y)) {
    return { vx, vy }
  }

  // If already dry, steer around the water edge while keeping general heading.
  if (!tide.inWater(e.x, e.y)) {
    const baseAngle = Math.atan2(vy, vx)
    for (const offset of DRY_ANGLES) {
      const a = baseAngle + offset
      const candVx = Math.cos(a) * speed
      const candVy = Math.sin(a) * speed
      const nx = e.x + candVx * h
      const ny = e.y + candVy * h
      if (!tide.inWater(nx, ny) && game.canStand(nx, ny, radius)) {
        return { vx: candVx, vy: candVy }
      }
    }
    return { vx, vy }
  }

  // If currently in water, step toward the nearest reachable dry spot.
  for (const r of ESCAPE_RADII) {
    let best = null
    let bestAlign = -Infinity
    for (let i = 0; i < ESCAPE_DIRS; i++) {
      const a = (i * Math.PI * 2) / ESCAPE_DIRS
      const tx = e.x + Math.cos(a) * r
      const ty = e.y + Math.sin(a) * r
      if (tide.inWater(tx, ty) || !game.canStand(tx, ty, radius)) continue
      const align = (Math.cos(a) * vx + Math.sin(a) * vy) / speed
      if (align > bestAlign) {
        bestAlign = align
        best = { vx: Math.cos(a) * speed, vy: Math.sin(a) * speed }
      }
    }
    if (best) return best
  }

  return { vx, vy }
}
