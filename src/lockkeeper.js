// Chapter III boss: The Lockkeeper.
// Three-phase fight following docs/CHAPTER_3.md ("Boss — The Lockkeeper"):
// - Uses shield rules from src/warden.js (3 frontal hits, rear, parry, or lightning).
// - Phase 1 (HP 14-10): dry chamber, faster hook pole attack + 2 Netters on walkway.
// - Phase 2 (HP 9-5): floods chamber knee-deep, climbs chain-hung platforms and throws nets.
//   Q or E on a platform chain shocks and drops the platform into the water.
// - Phase 3 (HP 4-0): inner gate half-open, eastward current, broken shield, wide spin attack
//   with a danger circle (like Varric in src/boss.js).

import { shieldHit } from './warden.js'
import { NET_DURATION, NETTER_RANGE, HOOKMAN_PULL } from './harbor.js'

const ISO = 1.55
const MAX_STEP = 0.1
const PLAYER_RADIUS = 5
const BODY_RADIUS = 9
const SPEED = 112
const SWING_TIME = 0.34
const PARRY_MANA = 10
const GUARD_MULT = 0.35

export const LOCKKEEPER_HP = 14
export const PHASE2_HP = 9
export const PHASE3_HP = 4
export const HOOK_RANGE = 155
export const HOOK_WINDUP = 0.5
export const HOOK_RECOVERY = 1.5
export const HOOK_PARRY_STAGGER = 1.4
export const NET_WINDUP = 0.55
export const NET_RECOVERY = 2.6
export const SPIN_RADIUS = 110
export const SPIN_REACH = 86
export const SPIN_WINDUP = 1.05
export const SPIN_DAMAGE = 18
export const SPIN_RECOVERY = 1.25
export const SPIN_PARRY_STAGGER = 1.2
export const CURRENT_SPEED = 48
export const PLATFORM_DROP_DAMAGE = 2
export const PLATFORM_STUN = 2.2
// The shield breaks when phase 3 begins. For this long he neither moves nor attacks and cannot be hurt,
// so the one-shot row 8 of lockkeeper_broken.png (8 frames, 10 fps) plays through.
export const SHIELD_BREAK_TIME = 0.8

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

export function createLockkeeper(x, y, platforms = []) {
  return {
    x,
    y,
    fx: -1,
    fy: 0,
    hp: LOCKKEEPER_HP,
    maxHp: LOCKKEEPER_HP,
    moving: false,
    attack: 0,
    windup: 0,
    hit: 0,
    lockkeeper: true,
    boss: true,
    elite: true,
    phase: 1,
    shield: 3,
    shielded: true,
    shieldDown: 0,
    onPlatform: null,
    platforms,
    droppedAnyPlatform: false,
  }
}

export function syncLockkeeperPhase(game, e, events = []) {
  if (!e || e.hp <= 0) return e?.phase ?? 1
  const prev = e.phase ?? 1
  let next = prev
  if (e.hp <= PHASE3_HP) next = 3
  else if (e.hp <= PHASE2_HP) next = 2

  if (next > prev) {
    if (prev < 2 && next >= 2) {
      e.phase = 2
      events.push({ type: 'lockPhase', phase: 2, x: e.x, y: e.y })
      const intact = (e.platforms || []).find((p) => !p.dropped)
      if (intact) {
        e.onPlatform = intact.id
        e.x = intact.x
        e.y = intact.y
      }
    }
    if (prev < 3 && next >= 3) {
      e.phase = 3
      e.onPlatform = null
      e.shield = 0
      e.shielded = false
      e.shieldDown = Infinity
      e.shieldBreak = SHIELD_BREAK_TIME
      events.push({ type: 'lockPhase', phase: 3, x: e.x, y: e.y, breakTime: SHIELD_BREAK_TIME })
      events.push({ type: 'break', x: e.x, y: e.y })
    }
  }
  return e.phase
}

export function lockkeeperHit(game, e, damage, events, meta) {
  let amount = finite(damage)
  // The shield is breaking: nothing lands until the moment is over.
  if ((e.shieldBreak ?? 0) > 0) return 0
  if ((e.phase ?? 1) >= 3) {
    e.shield = 0
    e.shielded = false
    return amount
  }
  // Lightning from above (Q, E, R) always breaks through the shield even if base dmg was 1
  const effective = meta?.lightning ? Math.max(2, amount) : amount
  const passed = shieldHit(game, e, effective, events)
  if (!passed) return 0
  // A blow in phase 2 cannot carry him past phase 3: it stops at the HP where phase 3 begins.
  if ((e.phase ?? 1) === 2) amount = Math.min(amount, Math.max(0, e.hp - PHASE3_HP))
  return amount
}

export function dropPlatform(game, e, platform, events = []) {
  if (!platform || platform.dropped) return []
  platform.dropped = true
  events.push({ type: 'platformDrop', id: platform.id, x: platform.x, y: platform.y })

  const wasStanding = e && e.onPlatform === platform.id
  if (wasStanding) {
    e.onPlatform = null
    e.shield = 0
    e.shielded = false
    e.shieldDown = Math.max(e.shieldDown || 0, PLATFORM_STUN)
    const m = game._meta ? game._meta(e) : null
    if (m) {
      m.stagger = PLATFORM_STUN
      m.state = 'chase'
      m.windupLeft = 0
    }
    e.windup = 0
    e.warning = null
    e.firstDrop = !e.droppedAnyPlatform
    e.droppedAnyPlatform = true
  }

  // Electrify every living enemy in the flooded chamber water.
  const body = game.tide ? game.tide.bodyAt(platform.x, platform.y) : null
  const shocked = []
  for (const foe of game.enemies || []) {
    if (!(foe.hp > 0)) continue
    const inChamberWater = body ? game.tide.bodyAt(foe.x, foe.y) === body : foe === e
    if (!inChamberWater && foe !== e) continue
    shocked.push(foe)
    events.push({
      type: 'conduct',
      x: platform.x,
      y: platform.y,
      tx: foe.x,
      ty: foe.y,
      body: body?.id ?? 'lock-chamber',
      amount: PLATFORM_DROP_DAMAGE,
    })
  }
  return shocked
}

function resolveHook(game, e, m, events) {
  const p = game.player
  const s = game._s
  m.state = 'chase'
  m.cool = HOOK_RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null
  if (isoDist(e.x, e.y, p.x, p.y) > HOOK_RANGE || p.invuln > 0) return

  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = HOOK_PARRY_STAGGER
    m.cool = HOOK_RECOVERY
    e.shield = 0
    e.shielded = false
    e.shieldDown = 3
    events.push({ type: 'break', x: e.x, y: e.y })
    events.push({ type: 'parry', x: e.x, y: e.y })
    return
  }

  const dx = e.x - p.x
  const dy = e.y - p.y
  const d = Math.hypot(dx, dy)
  if (d <= 1e-6) return
  const pull = Math.min(HOOKMAN_PULL, d)
  const pulled = game.moveBody(p, (dx / d) * pull, (dy / d) * pull, PLAYER_RADIUS)
  events.push({ type: 'hook', x: e.x, y: e.y, tx: p.x, ty: p.y, pulled })
}

function resolveNet(game, e, m, events) {
  const p = game.player
  m.state = 'chase'
  m.cool = NET_RECOVERY
  e.attack = SWING_TIME // drawing only: the follow-through of the throw
  e.windup = 0
  e.warning = null
  if (isoDist(e.x, e.y, p.x, p.y) > NETTER_RANGE * 1.4 || p.invuln > 0) return
  p.netted = NET_DURATION
  events.push({ type: 'net', x: e.x, y: e.y, tx: p.x, ty: p.y, duration: NET_DURATION })
}

function resolveSpin(game, e, m, events) {
  const p = game.player
  const s = game._s
  m.state = 'chase'
  m.cool = SPIN_RECOVERY
  e.attack = SWING_TIME
  e.windup = 0
  e.warning = null
  events.push({ type: 'impact', x: e.x, y: e.y, radius: SPIN_RADIUS })

  if (isoDist(e.x, e.y, p.x, p.y) > SPIN_RADIUS || p.invuln > 0) return
  if (s.parryTimer > 0) {
    s.parryTimer = 0
    p.mana = Math.min(100, p.mana + PARRY_MANA)
    m.stagger = SPIN_PARRY_STAGGER
    m.cool = SPIN_RECOVERY * 0.7
    events.push({ type: 'parry', x: e.x, y: e.y })
    return
  }
  game._hurtPlayer(p.guard ? Math.round(SPIN_DAMAGE * GUARD_MULT) : SPIN_DAMAGE, events)
}

export function updateLockkeeper(game, e, m, dt, events) {
  if (m.dead || !(e.hp > 0)) return
  const p = game.player
  const h = clamp(finite(dt), 0, MAX_STEP)
  const phase = e.phase ?? 1

  m.state = m.state ?? 'chase'
  m.cool = dec(m.cool, h)
  m.stagger = dec(m.stagger, h)
  e.hit = dec(e.hit, h)
  e.attack = dec(e.attack, h)
  e.attackKind = m.attackKind ?? null // read by the renderer to pick the hook or net frames
  e.moving = false

  // Shield recovers in phases 1 and 2, permanently broken in phase 3.
  if (phase < 3 && !e.shielded) {
    e.shieldDown = dec(e.shieldDown, h)
    if (e.shieldDown === 0) {
      e.shield = 3
      e.shielded = true
    }
  } else if (phase >= 3) {
    e.shielded = false
    e.shield = 0
  }

  // Eastward current in phase 3 pushes Kael gently east.
  if (phase === 3) {
    game.moveBody(p, CURRENT_SPEED * h, 0, PLAYER_RADIUS)
  }

  // The shield-break moment: frozen, no attack, whatever he was doing is cancelled.
  if ((e.shieldBreak ?? 0) > 0) {
    e.shieldBreak = dec(e.shieldBreak, h)
    m.state = 'chase'
    m.windupLeft = 0
    e.windup = 0
    e.attack = 0
    e.warning = null
    return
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
  faceTo(e, toP)

  // Windup handling per attack kind.
  if (m.state === 'windup') {
    m.windupLeft = Math.max(0, m.windupLeft - h)
    if (m.windupLeft > 0) {
      e.windup = m.windupLeft
      if (m.attackKind === 'hook') {
        e.warning = { x: e.x, y: e.y, radius: HOOK_RANGE, progress: 1 - m.windupLeft / HOOK_WINDUP }
      } else if (m.attackKind === 'net') {
        e.warning = {
          x: m.lock?.x ?? p.x,
          y: m.lock?.y ?? p.y,
          radius: 26,
          progress: 1 - m.windupLeft / NET_WINDUP,
        }
      } else {
        e.warning = { x: e.x, y: e.y, radius: SPIN_RADIUS, progress: 1 - m.windupLeft / SPIN_WINDUP }
      }
      return
    }
    if (m.attackKind === 'hook') resolveHook(game, e, m, events)
    else if (m.attackKind === 'net') resolveNet(game, e, m, events)
    else resolveSpin(game, e, m, events)
    return
  }

  e.warning = null
  e.windup = 0

  if (phase === 1) {
    if (dist <= HOOK_RANGE) {
      if (m.cool <= 0) {
        m.state = 'windup'
        m.attackKind = 'hook'
        m.windupLeft = HOOK_WINDUP
        e.windup = HOOK_WINDUP
        e.warning = { x: e.x, y: e.y, radius: HOOK_RANGE, progress: 0 }
      }
      return
    }
    const moved = game.moveBody(e, toP.x * SPEED * h, toP.y * SPEED * h, BODY_RADIUS)
    e.moving = moved > 1e-3
    return
  }

  if (phase === 2) {
    // Perched on a hanging platform: stays put and throws nets until dropped.
    if (e.onPlatform) {
      if (m.cool <= 0) {
        m.state = 'windup'
        m.attackKind = 'net'
        m.windupLeft = NET_WINDUP
        m.lock = { x: p.x, y: p.y }
        e.windup = NET_WINDUP
        e.warning = { x: p.x, y: p.y, radius: 26, progress: 0 }
      }
      return
    }
    // Dropped into the water: move toward player, net when in range or climb another intact platform.
    const nextPlat = (e.platforms || []).find((pl) => !pl.dropped)
    if (dist <= NETTER_RANGE * 1.3 && m.cool <= 0) {
      m.state = 'windup'
      m.attackKind = 'net'
      m.windupLeft = NET_WINDUP
      m.lock = { x: p.x, y: p.y }
      e.windup = NET_WINDUP
      e.warning = { x: p.x, y: p.y, radius: 26, progress: 0 }
      return
    }
    if (nextPlat && isoDist(e.x, e.y, nextPlat.x, nextPlat.y) < 38) {
      e.onPlatform = nextPlat.id
      e.x = nextPlat.x
      e.y = nextPlat.y
      return
    }
    const moved = game.moveBody(e, toP.x * SPEED * h, toP.y * SPEED * h, BODY_RADIUS)
    e.moving = moved > 1e-3
    return
  }

  // Phase 3: unshielded wide spin attack in the current.
  if (dist <= SPIN_REACH) {
    if (m.cool <= 0) {
      m.state = 'windup'
      m.attackKind = 'spin'
      m.windupLeft = SPIN_WINDUP
      e.windup = SPIN_WINDUP
      e.warning = { x: e.x, y: e.y, radius: SPIN_RADIUS, progress: 0 }
    }
    return
  }
  const moved = game.moveBody(e, toP.x * (SPEED * 1.1) * h, toP.y * (SPEED * 1.1) * h, BODY_RADIUS)
  e.moving = moved > 1e-3
}
