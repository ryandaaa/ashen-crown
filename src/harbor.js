// Chapter III Ironhold harbor enemies and dry-ground preference.
// Same add-on style as src/warden.js: Game._updateEnemy calls updateHarborEnemy
// when any harbor enemy flag is set, and Game._hitEnemy calls harborHit first
// and applies the returned damage itself.

import { pointInPolygon } from './tide.js'

const ISO = 1.55
const MAX_STEP = 0.1
const PLAYER_RADIUS = 5
const SWING_TIME = 0.34
const SWING_IMPACT_LEFT = 0.16
const GUARD_DAMAGE = 5
const PARRY_MANA = 10
const BOLT_KNOCK = 12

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

export const TARSHIELD_HP = 3
export const TARSHIELD_SPEED = 68
export const TARSHIELD_RADIUS = 8
export const TARSHIELD_RANGE = 48
export const TARSHIELD_BASH_REACH = 62
export const TARSHIELD_WINDUP = 0.8
export const TARSHIELD_PUSH = 60
export const TARSHIELD_DAMAGE = 12
export const TARSHIELD_RECOVERY = 1.6
export const TARSHIELD_Q_BREAK = 2.0
export const TARSHIELD_PARRY_STAGGER = 1.5

export const RODBEARER_HP = 2
export const RODBEARER_SPEED = 92
export const RODBEARER_RADIUS = 7
export const RODBEARER_PLANT_TIME = 1.2
export const RODBEARER_REPLANT_DELAY = 6.0
export const RODBEARER_HOLD_RANGE = 115
export const ROD_PLANT_OFFSET = 26
export const ROD_PULL_RADIUS = 150
export const ROD_HP = 3
export const ROD_ABSORB_MAX = 3
export const ROD_OVERLOAD_RADIUS = 90
export const ROD_OVERLOAD_DAMAGE = 2

export const CROSSBOW_HP = 2
export const CROSSBOW_RADIUS = 6
export const CROSSBOW_INTERVAL = 3.0
export const CROSSBOW_WARN_TIME = 0.7
export const CROSSBOW_RANGE = 420
export const CROSSBOW_DAMAGE = 14
export const CROSSBOW_LINE_HALF_WIDTH = 14
export const PERCH_STAIR_RADIUS = 36

export const FIRST_SIGHT_NOTICES = Object.freeze({
  tarshield: 'Tar turns the lightning.',
  rodbearer: 'The rod drinks the lightning.',
  crossbowman: 'Crossbows on the gantry.',
})

let nextRodId = 1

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

function isRearHit(game, e, meta) {
  const ox = Number.isFinite(meta?.originX) ? meta.originX : game.player.x
  const oy = Number.isFinite(meta?.originY) ? meta.originY : game.player.y
  return (ox - e.x) * e.fx + (oy - e.y) * e.fy < 0
}

// Distance from point (px, py) to segment (ax, ay)-(bx, by) in iso space.
function isoPointToSegmentDist(px, py, ax, ay, bx, by) {
  const sx = bx - ax
  const sy = (by - ay) * ISO
  const lenSq = sx * sx + sy * sy
  if (lenSq <= 1e-6) return isoDist(px, py, ax, ay)
  const dx = px - ax
  const dy = (py - ay) * ISO
  const t = clamp((dx * sx + dy * sy) / lenSq, 0, 1)
  return Math.hypot(dx - sx * t, dy - sy * t)
}

export const CROSSBOW_NOTICE_NEUTRAL = 'Crossbows above.'

function emitFirstSight(game, kind, events, who = null) {
  if (!events || !FIRST_SIGHT_NOTICES[kind]) return
  if (!game._seenHarborTypes) game._seenHarborTypes = new Set()
  if (game._seenHarborTypes.has(kind)) return
  game._seenHarborTypes.add(kind)
  // The gantry line is only true where there is a gantry.
  const text =
    kind==='crossbowman'&&who?.groundPicket?'Crossbows in the yard.':
    kind === 'crossbowman' && !/gantry/.test(who?.perch ?? '') ? CROSSBOW_NOTICE_NEUTRAL : FIRST_SIGHT_NOTICES[kind]
  events.push({ type: 'notice', text, kind })
}

export function isHarborEnemy(e) {
  return !!(e && (e.sergeant || e.netter || e.hookman || e.tarshield || e.rodbearer || e.crossbowman))
}

function ensureRods(game) {
  if (!Array.isArray(game.rods)) game.rods = []
  return game.rods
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

export function createTarshield(x, y) {
  return baseEnemy(x, y, TARSHIELD_HP, {
    tarshield: true,
    shieldUp: true,
    shieldDown: 0,
  })
}

export function createRodbearer(x, y) {
  return baseEnemy(x, y, RODBEARER_HP, {
    rodbearer: true,
    planting: false,
    rod: null,
  })
}

export function createCrossbowman(x, y, perch = null) {
  return baseEnemy(x, y, CROSSBOW_HP, {
    crossbowman: true,
    perch: perch ?? null,
  })
}

export function createRod(x, y, owner = null) {
  return {
    id: `rod-${nextRodId++}`,
    rod: true,
    owner,
    x: finite(x),
    y: finite(y),
    hp: ROD_HP,
    maxHp: ROD_HP,
    absorbed: 0,
    maxAbsorb: ROD_ABSORB_MAX,
    radius: ROD_PULL_RADIUS,
    overloadRadius: ROD_OVERLOAD_RADIUS,
    overloadDamage: ROD_OVERLOAD_DAMAGE,
    active: true,
  }
}

// ---------------------------------------------------------------------------
// Perches (raised positions reachable only by stairs)
// ---------------------------------------------------------------------------

export function createPerch(raw = {}) {
  const stairs = Array.isArray(raw.stairs)
    ? raw.stairs.map((s, i) => ({
        id: s.id ?? `${raw.id ?? 'perch'}-stair-${i + 1}`,
        x: finite(s.x),
        y: finite(s.y),
        radius: finite(s.radius, PERCH_STAIR_RADIUS),
        to: s.to ? { x: finite(s.to.x), y: finite(s.to.y) } : null,
      }))
    : []
  return {
    id: raw.id ?? 'perch',
    bounds: raw.bounds
      ? {
          x0: finite(raw.bounds.x0),
          y0: finite(raw.bounds.y0),
          x1: finite(raw.bounds.x1),
          y1: finite(raw.bounds.y1),
        }
      : null,
    points: Array.isArray(raw.points) ? raw.points : null,
    elevation: finite(raw.elevation, 1),
    stairs,
  }
}

export function inPerch(x, y, perch) {
  if (!perch) return false
  if (Array.isArray(perch.points) && perch.points.length >= 3) {
    return pointInPolygon(x, y, perch.points)
  }
  if (perch.bounds) {
    const { x0, y0, x1, y1 } = perch.bounds
    return x >= x0 && x <= x1 && y >= y0 && y <= y1
  }
  return false
}

export function nearPerchStair(x, y, perch) {
  if (!perch || !Array.isArray(perch.stairs)) return null
  for (const stair of perch.stairs) {
    if (isoDist(x, y, stair.x, stair.y) <= (stair.radius ?? PERCH_STAIR_RADIUS)) return stair
  }
  return null
}

export function canEnterPerch(actor, perch) {
  if (!actor || !perch) return false
  if (actor.perch === perch.id) return true
  return nearPerchStair(actor.x, actor.y, perch) !== null
}

// Updates player.perch when moving between ground and raised perches.
// Stairs are the only ways up; leaving the actual footprint always returns to ground.
export function updatePlayerPerch(game, perches) {
  const p = game?.player
  if (!p || !Array.isArray(perches)) return p?.perch ?? null
  const currentId = p.perch ?? null
  if (currentId) {
    const cur = perches.find((perch) => perch.id === currentId)
    if (!cur) {
      p.perch = null
      return null
    }
    if (!inPerch(p.x, p.y, cur)) {
      p.perch = null
      return null
    }
    return currentId
  }
  for (const perch of perches) {
    if (inPerch(p.x, p.y, perch) && nearPerchStair(p.x, p.y, perch)) {
      p.perch = perch.id
      return perch.id
    }
  }
  return null
}

export function samePerch(a, b) {
  return (a?.perch ?? null) === (b?.perch ?? null)
}

// ---------------------------------------------------------------------------
// Iron rod helpers
// ---------------------------------------------------------------------------

export function findAttractingRod(game, x, y, radius = ROD_PULL_RADIUS) {
  const rods = game?.rods
  if (!Array.isArray(rods) || rods.length === 0) return null
  let best = null
  let bestDist = Infinity
  for (const rod of rods) {
    if (!rod || !rod.active) continue
    const pull = rod.radius ?? radius
    const d = isoDist(rod.x, rod.y, x, y)
    if (d <= pull && d < bestDist) {
      best = rod
      bestDist = d
    }
  }
  return best
}

function removeRod(game, rod) {
  if (!rod || !rod.active) return
  rod.active = false
  const rods = ensureRods(game)
  const idx = rods.indexOf(rod)
  if (idx >= 0) rods.splice(idx, 1)

  const owner = rod.owner
  if (owner) {
    owner.rod = null
    const m = game._meta ? game._meta(owner) : null
    if (m && !m.dead && owner.hp > 0) {
      m.rod = null
      m.replantTimer = RODBEARER_REPLANT_DELAY
    }
  }
}

export function hitRod(game, rod, damage, events = []) {
  if (!rod || !rod.active) return false
  const amount = Math.max(0, finite(damage))
  rod.hp = Math.max(0, rod.hp - amount)
  events.push({
    type: 'rodHit',
    id: rod.id,
    x: rod.x,
    y: rod.y,
    hp: rod.hp,
    maxHp: rod.maxHp,
  })
  if (rod.hp <= 0) {
    removeRod(game, rod)
    events.push({ type: 'rodBreak', id: rod.id, x: rod.x, y: rod.y })
    return true
  }
  return false
}

export function absorbRodStrike(game, rod, events = [], skill = 'lightning') {
  if (!rod || !rod.active) return false
  rod.absorbed += 1
  events.push({
    type: 'rodAbsorb',
    id: rod.id,
    x: rod.x,
    y: rod.y,
    count: rod.absorbed,
    max: rod.maxAbsorb,
    skill,
  })

  if (rod.absorbed < rod.maxAbsorb) return false

  const rx = rod.x
  const ry = rod.y
  const radius = rod.overloadRadius ?? ROD_OVERLOAD_RADIUS
  const damage = rod.overloadDamage ?? ROD_OVERLOAD_DAMAGE
  const metalId = rod.id
  removeRod(game, rod)
  events.push({ type: 'rodOverload', id: metalId, x: rx, y: ry, radius, damage })

  // Metal rule discharge (radius 90, damage 2), reusing Tide.strikeMetal when present.
  let affected = []
  if (game.tide) {
    const discharge = { id: metalId, x: rx, y: ry, radius, damage, singleUse: true, used: false }
    affected = game.tide.strikeMetal(discharge, game.enemies, events)
  } else {
    events.push({ type: 'metal', id: metalId, x: rx, y: ry, radius, amount: damage })
    for (const foe of game.enemies || []) {
      if (!(foe.hp > 0)) continue
      if (isoDist(rx, ry, foe.x, foe.y) <= radius) affected.push(foe)
    }
  }

  const seeds = []
  const hitSet = new Set()
  for (const foe of affected) {
    const m = game._meta ? game._meta(foe) : null
    if (m?.dead) continue
    hitSet.add(foe)
    const beforeHp = foe.hp
    const sx = foe.x
    const sy = foe.y
    const body = game.tide ? game.tide.bodyAt(sx, sy) : null
    const scaled = game._lightningDamage ? game._lightningDamage(foe, damage) : damage
    game._hitEnemy(foe, scaled, BOLT_KNOCK, unit(sx - rx, sy - ry), events, {
      lightning: true,
      source: 'metal',
      originX: rx,
      originY: ry,
    })
    if (body && foe.hp < beforeHp) seeds.push({ x: sx, y: sy, body, base: damage })
  }

  // If overload damaged an enemy standing in water, conduct inside that body.
  if (game.tide && seeds.length > 0) {
    const doneBodies = new Set()
    for (const seed of seeds) {
      if (doneBodies.has(seed.body)) continue
      doneBodies.add(seed.body)
      const others = game.tide.conductTargets(seed.body, game.enemies, hitSet)
      for (const o of others) {
        const m = game._meta ? game._meta(o) : null
        if (m?.dead || hitSet.has(o)) continue
        hitSet.add(o)
        const dmg = game._lightningDamage ? game._lightningDamage(o, seed.base) : seed.base
        events.push({
          type: 'conduct',
          x: seed.x,
          y: seed.y,
          tx: o.x,
          ty: o.y,
          body: seed.body.id,
          amount: dmg,
        })
        game._hitEnemy(o, dmg, BOLT_KNOCK, unit(o.x - seed.x, o.y - seed.y), events, {
          lightning: true,
          source: 'conduct',
          originX: seed.x,
          originY: seed.y,
        })
      }
    }
  }

  return true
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
  if (meta?.lightning || e.mirrorExposed) return amount
  if (isRearHit(game, e, meta)) return amount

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

// Tarshield damage filter:
// - Frontal melee and lightning are blocked (even when wet: lightning only sparks).
// - Frontal Q (Thunder Strike) knocks the shield aside for 2 s (no damage on that hit).
// - Rear hits and hits while shield is down land normally (wet bonus applies then).
export function tarshieldHit(game, e, damage, events, meta) {
  if (e.shieldUp === undefined) {
    e.shieldUp = true
    e.shieldDown = 0
  }
  const amount = finite(damage)
  const m = game._meta ? game._meta(e) : null
  if (!e.shieldUp || (m?.stagger ?? 0) > 0) return amount
  if (isRearHit(game, e, meta)) return amount

  const isLightning = !!meta?.lightning
  const wet = game.tide ? game.tide.isWet(e) : false
  if (isLightning && meta?.source === 'thunder') {
    e.shieldUp = false
    e.shieldDown = TARSHIELD_Q_BREAK
    e.windup = 0
    e.warning = null
    if (m) {
      m.state = 'chase'
      m.windupLeft = 0
    }
    events.push({ type: 'tarBlock', x: e.x, y: e.y, lightning: true, knockedAside: true, wet })
    return 0
  }

  events.push({ type: 'tarBlock', x: e.x, y: e.y, lightning: isLightning, knockedAside: false, wet })
  return 0
}

export function harborHit(game, e, damage, events, meta) {
  if (e.sergeant) return sergeantHit(game, e, damage, events, meta)
  if (e.tarshield) return tarshieldHit(game, e, damage, events, meta)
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

// ---------------------------------------------------------------------------
// Tarshield
// ---------------------------------------------------------------------------

function resolveTarBash(game, e, m, events) {
  const p = game.player
  const s = game._s

  m.state = 'chase'
  m.cool = TARSHIELD_RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null

  if (isoDist(e.x, e.y, p.x, p.y) > TARSHIELD_BASH_REACH) return
  if (p.invuln > 0) return

  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = TARSHIELD_PARRY_STAGGER
    m.cool = TARSHIELD_RECOVERY
    e.shieldUp = false
    e.shieldDown = Math.max(e.shieldDown || 0, TARSHIELD_PARRY_STAGGER)
    e.staggerLeft = TARSHIELD_PARRY_STAGGER
    events.push({ type: 'parry', x: e.x, y: e.y })
    events.push({ type: 'tarStagger', x: e.x, y: e.y, duration: TARSHIELD_PARRY_STAGGER })
    return
  }

  const dx = p.x - e.x
  const dy = p.y - e.y
  const dir = Math.hypot(dx, dy) > 1e-6 ? unit(dx, dy) : { x: e.fx || 1, y: e.fy || 0 }
  const pushed = game.moveBody(p, dir.x * TARSHIELD_PUSH, dir.y * TARSHIELD_PUSH, PLAYER_RADIUS)
  game._hurtPlayer(p.guard ? GUARD_DAMAGE : TARSHIELD_DAMAGE, events)
  events.push({ type: 'tarBash', x: e.x, y: e.y, tx: p.x, ty: p.y, pushed })
}

export function updateTarshield(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  if (e.shieldUp === undefined) {
    e.shieldUp = true
    e.shieldDown = 0
  }
  emitFirstSight(game, 'tarshield', events)

  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.staggerLeft = dec(e.staggerLeft, h) // drawn as the stagger rows of tarshield.png
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (!e.shieldUp) {
    e.shieldDown = dec(e.shieldDown, h)
    if (e.shieldDown === 0 && m.stagger === 0) e.shieldUp = true
  }

  if (m.stagger > 0) {
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)

  if (m.state === 'windup') {
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      e.warning = {
        x: e.x,
        y: e.y,
        radius: TARSHIELD_BASH_REACH,
        progress: 1 - m.windupLeft / TARSHIELD_WINDUP,
      }
      return
    }
    resolveTarBash(game, e, m, events)
    return
  }

  e.warning = null
  e.windup = 0
  faceTo(e, toP)

  if (dist <= TARSHIELD_RANGE) {
    if (m.cool <= 0 && e.shieldUp) {
      m.state = 'windup'
      m.windupLeft = TARSHIELD_WINDUP
      e.windup = TARSHIELD_WINDUP
      e.warning = { x: e.x, y: e.y, radius: TARSHIELD_BASH_REACH, progress: 0 }
    }
    return
  }

  const moved = game.moveBody(
    e,
    toP.x * TARSHIELD_SPEED * h,
    toP.y * TARSHIELD_SPEED * h,
    TARSHIELD_RADIUS,
  )
  e.moving = moved > 1e-3
}

// ---------------------------------------------------------------------------
// Rodbearer
// ---------------------------------------------------------------------------

function plantIronRod(game, e, m, events) {
  const fx = e.fx || -1
  const fy = e.fy || 0
  const len = Math.hypot(fx, fy) || 1
  let rx = e.x + (fx / len) * ROD_PLANT_OFFSET
  let ry = e.y + (fy / len) * ROD_PLANT_OFFSET
  if (game.canStand && !game.canStand(rx, ry, 5)) {
    rx = e.x
    ry = e.y
  }
  const rod = createRod(rx, ry, e)
  ensureRods(game).push(rod)
  m.rod = rod
  e.rod = rod
  m.state = 'idle'
  m.plantLeft = 0
  e.planting = false
  e.windup = 0
  e.warning = null
  events.push({ type: 'rodPlant', id: rod.id, x: rod.x, y: rod.y })
}

export function updateRodbearer(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  emitFirstSight(game, 'rodbearer', events)

  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'idle'
  m.replantTimer = dec(m.replantTimer, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (m.rod && !m.rod.active) {
    m.rod = null
    e.rod = null
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)

  if (m.state === 'planting') {
    m.plantLeft = Math.max(0, m.plantLeft - h)
    e.planting = true
    e.windup = m.plantLeft
    e.warning = {
      x: e.x,
      y: e.y,
      radius: 20,
      progress: 1 - m.plantLeft / RODBEARER_PLANT_TIME,
    }
    if (m.plantLeft <= 0) {
      plantIronRod(game, e, m, events)
    }
    return
  }

  faceTo(e, toP)
  if (!m.rod && m.replantTimer <= 0) {
    m.state = 'planting'
    m.plantLeft = RODBEARER_PLANT_TIME
    e.planting = true
    e.windup = RODBEARER_PLANT_TIME
    e.warning = { x: e.x, y: e.y, radius: 20, progress: 0 }
    return
  }

  e.planting = false
  e.windup = 0
  e.warning = null
  if (dist > RODBEARER_HOLD_RANGE) {
    const moved = game.moveBody(
      e,
      toP.x * RODBEARER_SPEED * h,
      toP.y * RODBEARER_SPEED * h,
      RODBEARER_RADIUS,
    )
    e.moving = moved > 1e-3
  }
}

// ---------------------------------------------------------------------------
// Crossbowman
// ---------------------------------------------------------------------------

function resolveCrossbowShot(game, e, m, events) {
  const p = game.player
  const tx = m.lock?.x ?? p.x
  const ty = m.lock?.y ?? p.y

  m.state = 'idle'
  m.cool = CROSSBOW_INTERVAL - CROSSBOW_WARN_TIME
  m.warnLeft = 0
  e.windup = 0
  e.warning = null
  e.attack = SWING_TIME
  const aimedAtPlayer = isoPointToSegmentDist(p.x, p.y, e.x, e.y, tx, ty) <= CROSSBOW_LINE_HALF_WIDTH && !game.crossbowCover?.(e,p.x,p.y)?.covered
  if (e.wardBow && aimedAtPlayer && p.invuln <= 0 && game._s.parryTimer > 0) {
    game._s.parryTimer = 0
    p.mana = Math.min(100, p.mana + 10)
    events.push({ type: 'parry', x: p.x, y: p.y })
    events.push({ type: 'wardReturn', x: p.x, y: p.y, tx: e.x, ty: e.y })
    game._hitEnemy(e, e.hp, 0, { x: 0, y: 0 }, events)
    return
  }

  events.push({ type: 'crossbowShot', x: e.x, y: e.y, tx, ty })
  if (p.invuln > 0) return
  if (aimedAtPlayer) game._hurtPlayer(p.guard ? GUARD_DAMAGE : CROSSBOW_DAMAGE, events)
}

export function updateCrossbowman(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  if (!e.wardBow) emitFirstSight(game, 'crossbowman', events, e)

  const p = game.player
  const warnTime = e.wardBow ? 1.08 : CROSSBOW_WARN_TIME
  const h = clamp(finite(dt), 0, MAX_STEP)

  m.state = m.state ?? 'idle'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.moving = false

  if (m.stagger > 0) {
    m.state = 'idle'
    m.warnLeft = 0
    e.windup = 0
    e.warning = null
    return
  }

  const toP = unit(p.x - e.x, p.y - e.y)
  const dist = isoDist(e.x, e.y, p.x, p.y)

  if (m.state === 'warn') {
    m.warnLeft = Math.max(0, m.warnLeft - h)
    if (m.warnLeft > 0) {
      e.windup = m.warnLeft
      e.warning = {
        kind: 'line',
        x: e.x,
        y: e.y,
        tx: m.lock.x,
        ty: m.lock.y,
        progress: 1 - m.warnLeft / warnTime,
      }
      return
    }
    resolveCrossbowShot(game, e, m, events)
    return
  }

  e.warning = null
  e.windup = 0
  faceTo(e, toP)

  if (dist <= CROSSBOW_RANGE && m.cool <= 0) {
    const dir = toP.x || toP.y ? toP : { x: e.fx || -1, y: e.fy || 0 }
    const lineLen = Math.min(CROSSBOW_RANGE, Math.hypot(p.x - e.x, p.y - e.y) + 48)
    const end={x:e.x+dir.x*lineLen,y:e.y+dir.y*lineLen}
    m.lock=game.crossbowCover?.(e,end.x,end.y)??end
    m.state = 'warn'
    m.warnLeft = warnTime
    e.windup = warnTime
    e.warning = {
      kind: 'line',
      x: e.x,
      y: e.y,
      tx: m.lock.x,
      ty: m.lock.y,
      progress: 0,
    }
    events.push({
      type: 'crossbowWarn',
      x: e.x,
      y: e.y,
      tx: m.lock.x,
      ty: m.lock.y,
      duration: warnTime,
    })
  }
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
  if (e.tarshield) {
    updateTarshield(game, e, m, dt, events)
    return true
  }
  if (e.rodbearer) {
    updateRodbearer(game, e, m, dt, events)
    return true
  }
  if (e.crossbowman) {
    updateCrossbowman(game, e, m, dt, events)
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
