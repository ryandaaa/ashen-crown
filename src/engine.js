// Ashen Crown gameplay simulation. Pure logic: no rendering, no DOM.
//
// Coordinates are screen pixels (+x right, +y down). Distances and angles are
// measured in "iso space", where dy is scaled by ISO before use, so a vertical
// offset looks as long as it does on the isometric view.

import {
  WEATHER_RAMP_TIME,
  cooldownMultiplier,
  getWeather,
  isSky,
  lerpWeather,
} from './weather.js'
import {
  NET_SLOW_MULT,
  ROD_PULL_RADIUS,
  absorbRodStrike,
  drySteer,
  findAttractingRod,
  harborHit,
  hitRod,
  isHarborEnemy,
  samePerch,
  updateHarborEnemy,
} from './harbor.js'

const MAX_HP = 100
const MAX_MANA = 100
const ISO = 1.55
const MAX_STEP = 0.1

const PLAYER_SPEED = 215
const SPRINT_MULT = 1.7
const SPRINT_MANA_PER_S = 14
const GUARD_MOVE_MULT = 0.6
const ATTACK_MOVE_MULT = 0.5
const HP_REGEN_PER_S = 6
const REGEN_DELAY = 4
const ACTOR_RADIUS = 5

const DASH_TIME = 0.22
const DASH_SPEED = 640
const DASH_INVULN = 0.3
const DASH_COOLDOWN = 1.2
const HURT_INVULN = 0.35
const RESPAWN_INVULN = 0.5

const PARRY_WINDOW = 0.3
const PARRY_MANA = 10
const GUARD_DAMAGE = 5

const SWING_TIME = 0.34
// Enemy swings land when this many attack-seconds remain (about 0.18 s into the swing).
const SWING_IMPACT_LEFT = 0.16
const HIT_FLASH = 0.15
const ATTACK_BUFFER = 0.25
const COMBO_WINDOW = 0.6
const MANA_PER_HIT = 4
const MELEE_DAMAGE = 1
const MELEE_REACH = 66
const MELEE_ARC = (70 * Math.PI) / 180
const MELEE_KNOCK = 18
const FINISHER_REACH = 84
const FINISHER_ARC = (110 * Math.PI) / 180
const FINISHER_KNOCK = 36
const AUTO_AIM_RANGE = 150
const AUTO_AIM_SNAP = (50 * Math.PI) / 180

const THUNDER_COOLDOWN = 3
const THUNDER_COST = 20
const THUNDER_RANGE = 170
const THUNDER_HALF_ARC = (45 * Math.PI) / 180
const THUNDER_DAMAGE = 2
const THUNDER_KNOCK = 40

const BOLT_COOLDOWN = 5
const BOLT_COST = 25
const BOLT_RANGE = 260
const BOLT_LINK_RANGE = 150
const BOLT_DAMAGE = 2
const BOLT_KNOCK = 12

const STORM_COOLDOWN = 12
const STORM_RANGE = 260
const STORM_FALLBACK = 160
const STORM_DAMAGE = 2
const STORM_KNOCK = 30

const ENEMY_MAX_HP = 2
const ENEMY_RADIUS = 6
const ENEMY_SPEED = 105
const ENEMY_MAX_SPEED = 160
const ENEMY_SEPARATION = 150
const ENEMY_SEP_RADIUS = 34
const ENEMY_REACH = 44
const ENEMY_WINDUP = 0.55
const ENEMY_CANCEL_RANGE = 110
const ENEMY_STRIKE_REACH = 58
const ENEMY_RECOVERY = 0.9
const ENEMY_STAGGER = 0.9
const ENEMY_DAMAGE = 14

const ENCOUNTER_X = 620
const SPAWN_CENTER = { x: 1000, y: 0 }
const SPAWN_X_MIN = 770
const SPAWN_X_MAX = 1280
const SPAWN_Y_MIN = -210
const SPAWN_Y_MAX = 210
const SPAWN_SPACING = 46
const WAVE_SIZES = [5, 8]

function finite(v, fallback = 0) {
  return Number.isFinite(v) ? v : fallback
}

function clamp(v, lo, hi) {
  return Math.max(lo, Math.min(hi, v))
}

// Unit vector in world space. Returns {0,0} for a zero-length input.
function unit(x, y) {
  const len = Math.hypot(x, y)
  return len > 1e-6 ? { x: x / len, y: y / len } : { x: 0, y: 0 }
}

function isoDist(ax, ay, bx, by) {
  return Math.hypot(ax - bx, (ay - by) * ISO)
}

// Angle in radians between two world-space vectors, measured in iso space.
function angleBetween(a, b) {
  const ax = a.x
  const ay = a.y * ISO
  const bx = b.x
  const by = b.y * ISO
  const la = Math.hypot(ax, ay)
  const lb = Math.hypot(bx, by)
  if (la < 1e-6 || lb < 1e-6) return 0
  return Math.acos(clamp((ax * bx + ay * by) / (la * lb), -1, 1))
}

function setFacing(obj, dir) {
  if (dir.x || dir.y) {
    obj.fx = dir.x
    obj.fy = dir.y
  }
}

export class Game {
  constructor(
    blocked,
    isEast = () => true,
    { sky = 'baseline', lightningDisabled = false, tide = null } = {},
  ) {
    this.isEast = isEast
    this.blocked = typeof blocked === 'function' ? blocked : () => false
    this.sky = isSky(sky) ? sky : 'baseline'
    this.weather = getWeather(this.sky)
    this.lightningDisabled = !!lightningDisabled
    this.tide = tide || null
    this._weatherRamp = null

    this.player = {
      x: 0,
      y: 0,
      hp: MAX_HP,
      mana: MAX_MANA,
      fx: 0,
      fy: 1,
      moving: false,
      sprinting: false,
      attack: 0,
      dash: 0,
      guard: false,
      invuln: 0,
      netted: 0,
    }
    this.enemies = []
    this.rods = []
    this.cooldowns = { q: 0, e: 0, r: 0, space: 0 }
    this.kills = 0
    this.wave = 0

    // Internal player state, kept off the public player object.
    this._s = {
      combo: 0,
      comboTimer: 0,
      attackBuffer: 0,
      parryTimer: 0,
      sinceHurt: Infinity,
      dashDir: { x: 0, y: 1 },
      prev: { guard: false, q: false, e: false, r: false, space: false },
    }
    // Internal enemy AI state, keyed by enemy object.
    this._ai = new WeakMap()
  }

  setSky(sky, ramp = WEATHER_RAMP_TIME) {
    const nextSky = isSky(sky) ? sky : 'baseline'
    const target = getWeather(nextSky)
    const duration = finite(ramp, WEATHER_RAMP_TIME)
    if (duration <= 0) {
      const prev = this.weather
      this.sky = nextSky
      this.weather = target
      this._weatherRamp = null
      this._rescaleCooldowns(prev, target)
      return
    }
    if (nextSky === this.sky && !this._weatherRamp) return
    this.sky = nextSky
    this._weatherRamp = {
      from: this.weather,
      to: target,
      elapsed: 0,
      duration,
    }
  }

  _advanceWeather(h) {
    const ramp = this._weatherRamp
    if (!ramp) return
    const prev = this.weather
    ramp.elapsed += h
    if (ramp.elapsed >= ramp.duration - 1e-9) {
      this.weather = ramp.to
      this._weatherRamp = null
    } else {
      this.weather = lerpWeather(ramp.from, ramp.to, ramp.elapsed / ramp.duration)
    }
    this._rescaleCooldowns(prev, this.weather)
  }

  // Keep running ability cooldowns proportional to the active weather multiplier.
  _rescaleCooldowns(prev, next) {
    const cd = this.cooldowns
    for (const k of ['q', 'e', 'r']) {
      if (cd[k] <= 0) continue
      const fromMult = cooldownMultiplier(prev, k)
      const toMult = cooldownMultiplier(next, k)
      if (fromMult > 0 && toMult !== fromMult) cd[k] *= toMult / fromMult
    }
  }

  _lightningDamage(e, base) {
    const scaled = e.boss || e.elite || e.warden ? base * this.weather.eliteDamageMult : base
    return this.tide ? scaled + this.tide.wetBonus(e) : scaled
  }

  _conductAndMetals(directHits, struckMetals, events) {
    const tide = this.tide
    if (!tide) return
    const hitEnemies = new Set(directHits.map((h) => h.enemy))
    const conductedBodies = new Set()
    const seeds = []

    for (const h of directHits) {
      if (h.body && h.dealt) seeds.push({ x: h.x, y: h.y, body: h.body, base: h.base })
    }

    for (const metal of struckMetals) {
      const affected = tide.strikeMetal(metal, this.enemies, events)
      for (const e of affected) {
        if (this._meta(e).dead || hitEnemies.has(e)) continue
        hitEnemies.add(e)
        const sx = e.x
        const sy = e.y
        const body = tide.bodyAt(sx, sy)
        const beforeHp = e.hp
        const dmg = this._lightningDamage(e, metal.damage)
        this._hitEnemy(e, dmg, BOLT_KNOCK, unit(sx - metal.x, sy - metal.y), events, {
          lightning: true,
          source: 'metal',
          originX: metal.x,
          originY: metal.y,
        })
        if (body && e.hp < beforeHp) seeds.push({ x: sx, y: sy, body, base: metal.damage })
      }
    }

    for (const seed of seeds) {
      if (conductedBodies.has(seed.body)) continue
      conductedBodies.add(seed.body)
      const others = tide.conductTargets(seed.body, this.enemies, hitEnemies)
      for (const o of others) {
        if (this._meta(o).dead || hitEnemies.has(o)) continue
        hitEnemies.add(o)
        const dmg = this._lightningDamage(o, seed.base)
        events.push({
          type: 'conduct',
          x: seed.x,
          y: seed.y,
          tx: o.x,
          ty: o.y,
          body: seed.body.id,
          amount: dmg,
        })
        this._hitEnemy(o, dmg, BOLT_KNOCK, unit(o.x - seed.x, o.y - seed.y), events, {
          lightning: true,
          source: 'conduct',
          originX: seed.x,
          originY: seed.y,
        })
      }
    }
  }

  // ---------------------------------------------------------------------------
  // Public step
  // ---------------------------------------------------------------------------

  step(dt, input) {
    const events = []
    const inp = input || {}
    const p = this.player
    const s = this._s
    const cd = this.cooldowns
    const h = clamp(finite(dt), 0, MAX_STEP)

    // Timers and sky transition.
    for (const k of Object.keys(cd)) cd[k] = Math.max(0, cd[k] - h)
    this._advanceWeather(h)
    p.attack = Math.max(0, p.attack - h)
    p.dash = Math.max(0, p.dash - h)
    p.invuln = Math.max(0, p.invuln - h)
    p.netted = Math.max(0, (p.netted || 0) - h)
    s.parryTimer = Math.max(0, s.parryTimer - h)
    s.comboTimer = Math.max(0, s.comboTimer - h)
    s.attackBuffer = Math.max(0, s.attackBuffer - h)
    s.sinceHurt += h

    // Input. Attack is buffered so a tap just before a swing ends still fires.
    if (inp.attack) s.attackBuffer = ATTACK_BUFFER
    const guardHeld = !!inp.guard
    if (guardHeld && !s.prev.guard) s.parryTimer = PARRY_WINDOW
    const pressed = {
      q: !!inp.q && !s.prev.q,
      e: !!inp.e && !s.prev.e,
      r: !!inp.r && !s.prev.r,
      space: !!inp.space && !s.prev.space,
    }
    s.prev = {
      guard: guardHeld,
      q: !!inp.q,
      e: !!inp.e,
      r: !!inp.r,
      space: !!inp.space,
    }
    p.guard = guardHeld

    // Movement vector, clamped to unit length.
    let mx = clamp(finite(inp.x), -1, 1)
    let my = clamp(finite(inp.y), -1, 1)
    const mlen0 = Math.hypot(mx, my)
    if (mlen0 > 1) {
      mx /= mlen0
      my /= mlen0
    }
    const mlen = Math.hypot(mx, my)
    const moveDir = unit(mx, my)

    // Aim and facing. A cursor aim overrides movement facing.
    const hasAim = Number.isFinite(inp.aimX) && Number.isFinite(inp.aimY)
    const aimDir = hasAim ? unit(inp.aimX - p.x, inp.aimY - p.y) : null
    const aimValid = aimDir && (aimDir.x || aimDir.y) ? aimDir : null
    if (aimValid) setFacing(p, aimValid)
    else if (mlen > 0) setFacing(p, moveDir)

    // Dash: invulnerable burst along movement, or facing when standing still.
    if (pressed.space && cd.space <= 0 && p.dash <= 0) {
      s.dashDir = mlen > 0 ? moveDir : { x: p.fx, y: p.fy }
      p.dash = DASH_TIME
      p.invuln = Math.max(p.invuln, DASH_INVULN)
      p.attack = 0
      cd.space = DASH_COOLDOWN
      if (p.netted > 0) {
        p.netted = 0
        events.push({ type: 'netBreak', x: p.x, y: p.y })
      }
      events.push({ type: 'dash', x: p.x, y: p.y })
    }

    // Movement.
    if (p.dash > 0) {
      p.moving = true
      p.sprinting = false
      this.moveBody(p, s.dashDir.x * DASH_SPEED * h, s.dashDir.y * DASH_SPEED * h, ACTOR_RADIUS)
    } else {
      const sprinting = !!inp.shift && !guardHeld && mlen > 0 && p.mana > 0
      let speed = PLAYER_SPEED
      if (sprinting) speed *= SPRINT_MULT
      if (guardHeld) speed *= GUARD_MOVE_MULT
      if (p.attack > 0) speed *= ATTACK_MOVE_MULT
      if (p.netted > 0) speed *= NET_SLOW_MULT
      const moved = mlen > 0 ? this.moveBody(p, mx * speed * h, my * speed * h, ACTOR_RADIUS) : 0
      p.moving = moved > 1e-3
      p.sprinting = sprinting && p.moving
      if (p.sprinting) p.mana = Math.max(0, p.mana - SPRINT_MANA_PER_S * h)
    }
    p.mana = Math.min(MAX_MANA, p.mana + this.weather.manaRegen * h)

    // Melee: swings repeat while attack is held, gated by the swing timer.
    if (p.attack <= 0 && p.dash <= 0 && s.attackBuffer > 0) {
      this._swing(aimValid, events)
    }

    // Abilities.
    if (!this.lightningDisabled) {
      if (pressed.q) this._thunder(aimValid, events)
      if (pressed.e) this._bolt(events)
      if (pressed.r) this._storm(hasAim ? { x: inp.aimX, y: inp.aimY } : null, events)
    }

    // Encounter trigger on the east side of the river.
    if (this.wave === 0 && p.x > ENCOUNTER_X && this.isEast(p.x, p.y)) this._beginWave(1, events)

    // Enemy AI and strikes.
    for (const e of this.enemies) {
      this._updateEnemy(e, this._meta(e), h, events)
    }

    // Remove enemies killed this step, then advance the encounter.
    for (let i = this.enemies.length - 1; i >= 0; i--) {
      if (this._meta(this.enemies[i]).dead) this.enemies.splice(i, 1)
    }
    if ((this.wave === 1 || this.wave === 2) && this.enemies.length === 0) {
      if (this.wave === 1) {
        this._beginWave(2, events)
      } else {
        this.wave = 3
        events.push({ type: 'clear', x: SPAWN_CENTER.x, y: SPAWN_CENTER.y })
      }
    }

    // Passive regen after a quiet period, then death handling.
    if (p.hp > 0 && s.sinceHurt >= REGEN_DELAY) {
      p.hp = Math.min(MAX_HP, p.hp + HP_REGEN_PER_S * h)
    }
    if (p.hp <= 0) this._respawn(events)

    return events
  }

  // ---------------------------------------------------------------------------
  // Collision
  // ---------------------------------------------------------------------------

  // A body fits at (x, y) when its center and four radius points are free.
  canStand(x, y, r) {
    const b = this.blocked
    if (b(x, y)) return false
    return !(b(x + r, y) || b(x - r, y) || b(x, y + r) || b(x, y - r))
  }

  // Moves a body in small substeps with axis sliding. Returns distance moved.
  moveBody(body, dx, dy, r) {
    const len = Math.hypot(dx, dy)
    const steps = Math.max(1, Math.ceil(len / 4))
    const sx = dx / steps
    const sy = dy / steps
    const startX = body.x
    const startY = body.y
    for (let i = 0; i < steps; i++) {
      const x = body.x
      const y = body.y
      if (this.canStand(x + sx, y + sy, r)) {
        body.x = x + sx
        body.y = y + sy
      } else {
        if (this.canStand(x + sx, y, r)) body.x = x + sx
        if (this.canStand(body.x, y + sy, r)) body.y = y + sy
      }
    }
    return Math.hypot(body.x - startX, body.y - startY)
  }

  // ---------------------------------------------------------------------------
  // Player actions
  // ---------------------------------------------------------------------------

  // Direction for melee and cone spells. Snaps to a nearby enemy when the
  // cursor is absent or within AUTO_AIM_SNAP of that enemy.
  _meleeDir(aimDir) {
    const p = this.player
    const near = this._nearestEnemy(p.x, p.y, AUTO_AIM_RANGE, null)
    if (near) {
      const to = unit(near.x - p.x, near.y - p.y)
      if ((to.x || to.y) && (!aimDir || angleBetween(aimDir, to) <= AUTO_AIM_SNAP)) {
        return to
      }
    }
    return aimDir || { x: p.fx, y: p.fy }
  }

  _swing(aimDir, events) {
    const p = this.player
    const s = this._s
    s.attackBuffer = 0
    s.combo = s.comboTimer > 0 ? (s.combo % 3) + 1 : 1
    const finisher = s.combo === 3
    s.comboTimer = finisher ? 0 : COMBO_WINDOW
    p.attack = SWING_TIME

    const dir = this._meleeDir(aimDir)
    setFacing(p, dir)
    const reach = finisher ? FINISHER_REACH : MELEE_REACH
    const arc = finisher ? FINISHER_ARC : MELEE_ARC
    const knock = finisher ? FINISHER_KNOCK : MELEE_KNOCK
    events.push({
      type: 'slash',
      x: p.x,
      y: p.y,
      tx: p.x + dir.x * reach,
      ty: p.y + dir.y * reach,
    })

    for (const e of this.enemies) {
      if (this._meta(e).dead) continue
      if (!samePerch(p, e)) continue
      if (isoDist(p.x, p.y, e.x, e.y) > reach) continue
      const to = { x: e.x - p.x, y: e.y - p.y }
      if (angleBetween(dir, to) > arc) continue
      this._hitEnemy(e, MELEE_DAMAGE, knock, unit(to.x, to.y), events, {
        lightning: false,
        combo: s.combo,
        originX: p.x,
        originY: p.y,
      })
      p.mana = Math.min(MAX_MANA, p.mana + MANA_PER_HIT)
    }

    for (const rod of [...this.rods]) {
      if (!rod.active) continue
      if (isoDist(p.x, p.y, rod.x, rod.y) > reach) continue
      const to = { x: rod.x - p.x, y: rod.y - p.y }
      if (angleBetween(dir, to) > arc) continue
      hitRod(this, rod, MELEE_DAMAGE, events)
      p.mana = Math.min(MAX_MANA, p.mana + MANA_PER_HIT)
    }
  }

  _thunder(aimDir, events) {
    if (this.lightningDisabled) return
    const p = this.player
    const cd = this.cooldowns
    if (cd.q > 0 || p.mana < THUNDER_COST) return
    p.mana -= THUNDER_COST
    cd.q = THUNDER_COOLDOWN * cooldownMultiplier(this.weather, 'q')

    const dir = this._meleeDir(aimDir)
    setFacing(p, dir)
    p.attack = SWING_TIME

    // An active iron rod within 150 (or inside the cone) pulls the entire strike.
    const coneEnemies = this.enemies.filter(
      (e) =>
        !this._meta(e).dead &&
        isoDist(p.x, p.y, e.x, e.y) <= THUNDER_RANGE &&
        angleBetween(dir, { x: e.x - p.x, y: e.y - p.y }) <= THUNDER_HALF_ARC,
    )
    let rod = findAttractingRod(this, p.x, p.y, ROD_PULL_RADIUS)
    if (!rod) {
      for (const e of coneEnemies) {
        rod = findAttractingRod(this, e.x, e.y, ROD_PULL_RADIUS)
        if (rod) break
      }
    }
    if (!rod) {
      rod =
        this.rods.find(
          (r) =>
            r.active &&
            isoDist(p.x, p.y, r.x, r.y) <= THUNDER_RANGE &&
            angleBetween(dir, { x: r.x - p.x, y: r.y - p.y }) <= THUNDER_HALF_ARC,
        ) || null
    }
    if (rod) {
      events.push({ type: 'thunder', x: p.x, y: p.y, tx: rod.x, ty: rod.y, rod: true })
      absorbRodStrike(this, rod, events, 'thunder')
      return
    }

    events.push({
      type: 'thunder',
      x: p.x,
      y: p.y,
      tx: p.x + dir.x * THUNDER_RANGE,
      ty: p.y + dir.y * THUNDER_RANGE,
    })

    const directHits = []
    for (const e of coneEnemies) {
      const to = { x: e.x - p.x, y: e.y - p.y }
      const sx = e.x
      const sy = e.y
      const body = this.tide ? this.tide.bodyAt(sx, sy) : null
      const beforeHp = e.hp
      this._hitEnemy(e, this._lightningDamage(e, THUNDER_DAMAGE), THUNDER_KNOCK, unit(to.x, to.y), events, {
        lightning: true,
        source: 'thunder',
        originX: p.x,
        originY: p.y,
      })
      directHits.push({ enemy: e, x: sx, y: sy, body, base: THUNDER_DAMAGE, dealt: e.hp < beforeHp })
    }

    if (this.tide) {
      const struckMetals = this.tide
        .usableMetals()
        .filter(
          (metal) =>
            isoDist(p.x, p.y, metal.x, metal.y) <= THUNDER_RANGE &&
            angleBetween(dir, { x: metal.x - p.x, y: metal.y - p.y }) <= THUNDER_HALF_ARC,
        )
      this._conductAndMetals(directHits, struckMetals, events)
    }
  }

  // Chain lightning. Does nothing (no cost, no cooldown) when no enemy is in range.
  _bolt(events) {
    if (this.lightningDisabled) return
    const p = this.player
    const cd = this.cooldowns
    if (cd.e > 0 || p.mana < BOLT_COST) return
    const first = this._nearestEnemy(p.x, p.y, BOLT_RANGE, null)
    const firstRod =
      (first && (findAttractingRod(this, first.x, first.y, ROD_PULL_RADIUS) || findAttractingRod(this, p.x, p.y, ROD_PULL_RADIUS))) ||
      (!first ? findAttractingRod(this, p.x, p.y, BOLT_RANGE) : null)
    const firstMetal = !first && !firstRod && this.tide ? this._nearestMetal(p.x, p.y, BOLT_RANGE) : null
    if (!first && !firstRod && !firstMetal) return
    p.mana -= BOLT_COST
    cd.e = BOLT_COOLDOWN * cooldownMultiplier(this.weather, 'e')

    if (firstRod) {
      events.push({
        type: 'bolt',
        x: p.x,
        y: p.y,
        tx: firstRod.x,
        ty: firstRod.y,
        amount: BOLT_DAMAGE,
        rod: true,
      })
      absorbRodStrike(this, firstRod, events, 'bolt')
      return
    }

    if (!first && firstMetal) {
      events.push({
        type: 'bolt',
        x: p.x,
        y: p.y,
        tx: firstMetal.x,
        ty: firstMetal.y,
        amount: BOLT_DAMAGE,
      })
      this._conductAndMetals([], [firstMetal], events)
      return
    }

    const maxTargets = Math.round(this.weather.boltTargets)
    const hit = new Set()
    const directHits = []
    const struckMetals = new Set()
    let from = { x: p.x, y: p.y }
    let target = first
    while (target && hit.size < maxTargets) {
      hit.add(target)
      const tx = target.x
      const ty = target.y
      const body = this.tide ? this.tide.bodyAt(tx, ty) : null
      const beforeHp = target.hp
      events.push({ type: 'bolt', x: from.x, y: from.y, tx, ty, amount: BOLT_DAMAGE })
      this._hitEnemy(
        target,
        this._lightningDamage(target, BOLT_DAMAGE),
        BOLT_KNOCK,
        unit(tx - from.x, ty - from.y),
        events,
        { lightning: true, source: 'bolt', originX: from.x, originY: from.y },
      )
      directHits.push({ enemy: target, x: tx, y: ty, body, base: BOLT_DAMAGE, dealt: target.hp < beforeHp })
      if (this.tide) {
        for (const metal of this.tide.usableMetals()) {
          if (isoDist(tx, ty, metal.x, metal.y) <= BOLT_LINK_RANGE) struckMetals.add(metal)
        }
      }
      from = { x: tx, y: ty }
      target = this._nearestEnemy(tx, ty, BOLT_LINK_RANGE, hit)
    }

    if (this.tide) this._conductAndMetals(directHits, [...struckMetals], events)
  }

  // Storm AoE. Centers on the cursor (capped at STORM_RANGE), otherwise on
  // the nearest enemy, otherwise in front of the player.
  _storm(aim, events) {
    if (this.lightningDisabled) return
    const p = this.player
    const cd = this.cooldowns
    const stormCost = this.weather.stormCost
    const stormRadius = this.weather.stormRadius
    if (cd.r > 0 || p.mana < stormCost) return

    let cx
    let cy
    if (aim) {
      let vx = aim.x - p.x
      let vy = aim.y - p.y
      const len = Math.hypot(vx, vy * ISO)
      if (len > STORM_RANGE) {
        const k = STORM_RANGE / len
        vx *= k
        vy *= k
      }
      cx = p.x + vx
      cy = p.y + vy
    } else {
      const near = this._nearestEnemy(p.x, p.y, STORM_RANGE, null)
      if (near) {
        cx = near.x
        cy = near.y
      } else {
        cx = p.x + p.fx * STORM_FALLBACK
        cy = p.y + p.fy * STORM_FALLBACK
      }
    }

    p.mana -= stormCost
    cd.r = STORM_COOLDOWN * cooldownMultiplier(this.weather, 'r')

    const rod = findAttractingRod(this, cx, cy, ROD_PULL_RADIUS)
    if (rod) {
      events.push({ type: 'storm', x: rod.x, y: rod.y, amount: STORM_DAMAGE, rod: true })
      absorbRodStrike(this, rod, events, 'storm')
      return
    }

    events.push({ type: 'storm', x: cx, y: cy, amount: STORM_DAMAGE })

    const directHits = []
    for (const e of this.enemies) {
      if (this._meta(e).dead) continue
      if (isoDist(cx, cy, e.x, e.y) > stormRadius) continue
      const sx = e.x
      const sy = e.y
      const body = this.tide ? this.tide.bodyAt(sx, sy) : null
      const beforeHp = e.hp
      this._hitEnemy(
        e,
        this._lightningDamage(e, STORM_DAMAGE),
        STORM_KNOCK,
        unit(sx - cx, sy - cy),
        events,
        { lightning: true, source: 'storm', originX: p.x, originY: p.y },
      )
      directHits.push({ enemy: e, x: sx, y: sy, body, base: STORM_DAMAGE, dealt: e.hp < beforeHp })
    }

    if (this.tide) {
      const struckMetals = this.tide
        .usableMetals()
        .filter((metal) => isoDist(cx, cy, metal.x, metal.y) <= stormRadius)
      this._conductAndMetals(directHits, struckMetals, events)
    }
  }

  // ---------------------------------------------------------------------------
  // Damage
  // ---------------------------------------------------------------------------

  _hitEnemy(e, damage, knock, dir, events, meta) {
    const m = this._meta(e)
    if (m.dead) return
    if (isHarborEnemy(e)) {
      damage = harborHit(this, e, damage, events, meta)
      if (!damage) return
    }
    e.hp -= damage
    e.hit = HIT_FLASH
    e.windup = 0
    events.push({ type: 'spark', x: e.x, y: e.y, amount: damage })

    const push = dir.x || dir.y ? dir : { x: 1, y: 0 }
    this.moveBody(e, push.x * knock, push.y * knock, ENEMY_RADIUS)

    if (e.hp <= 0) this._kill(e, events)
  }

  _kill(e, events) {
    const m = this._meta(e)
    m.dead = true
    e.hp = 0
    e.attack = 0
    e.windup = 0
    this.kills += 1
    events.push({ type: 'death', x: e.x, y: e.y })
  }

  _hurtPlayer(amount, events) {
    const p = this.player
    p.hp = Math.max(0, p.hp - amount)
    p.invuln = Math.max(p.invuln, HURT_INVULN)
    this._s.sinceHurt = 0
    events.push({ type: 'hurt', x: p.x, y: p.y, amount })
  }

  _respawn(events) {
    const p = this.player
    const s = this._s
    const cd = this.cooldowns
    p.x = 0
    p.y = 0
    p.hp = MAX_HP
    p.mana = MAX_MANA
    p.attack = 0
    p.dash = 0
    p.invuln = RESPAWN_INVULN
    p.netted = 0
    p.moving = false
    p.sprinting = false
    for (const k of Object.keys(cd)) cd[k] = 0
    s.combo = 0
    s.comboTimer = 0
    s.attackBuffer = 0
    s.parryTimer = 0
    s.sinceHurt = Infinity

    // Enemies vanish without death events. An unfinished encounter restarts
    // when the player returns to the east side. A cleared one stays cleared.
    this.enemies.length = 0
    this.rods.length = 0
    if (this.wave === 1 || this.wave === 2) this.wave = 0
    events.push({ type: 'respawn', x: 0, y: 0 })
  }

  // ---------------------------------------------------------------------------
  // Enemy AI
  // ---------------------------------------------------------------------------

  _meta(e) {
    let m = this._ai.get(e)
    if (!m) {
      m = { cool: 0, stagger: 0, struck: true, dead: false }
      this._ai.set(e, m)
    }
    return m
  }

  _nearestEnemy(x, y, range, exclude) {
    let best = null
    let bestDist = Infinity
    for (const e of this.enemies) {
      if (this._meta(e).dead) continue
      if (exclude && exclude.has(e)) continue
      const d = isoDist(x, y, e.x, e.y)
      if (d <= range && d < bestDist) {
        best = e
        bestDist = d
      }
    }
    return best
  }

  _nearestMetal(x, y, range) {
    if (!this.tide) return null
    let best = null
    let bestDist = Infinity
    for (const metal of this.tide.usableMetals()) {
      const d = isoDist(x, y, metal.x, metal.y)
      if (d <= range && d < bestDist) {
        best = metal
        bestDist = d
      }
    }
    return best
  }

  _updateEnemy(e, m, h, events) {
    if (m.dead) return
    if (this.tide) this.tide.updateWet(e, h)
    if (updateHarborEnemy(this, e, m, h, events)) return
    const p = this.player
    const dist = isoDist(e.x, e.y, p.x, p.y)
    const toP = unit(p.x - e.x, p.y - e.y)
    e.hit = Math.max(0, e.hit - h)
    e.attack = Math.max(0, e.attack - h)
    m.cool = Math.max(0, m.cool - h)
    m.stagger = Math.max(0, m.stagger - h)
    e.moving = false

    // Mid swing: the strike lands once, then the swing plays out.
    if (e.attack > 0) {
      if (!m.struck && e.attack <= SWING_IMPACT_LEFT) {
        m.struck = true
        this._enemyStrike(e, m, events)
      }
      return
    }

    // Telegraph: the enemy faces the player and winds up. Backing off cancels it.
    if (e.windup > 0) {
      if (toP.x || toP.y) setFacing(e, toP)
      if (dist > ENEMY_CANCEL_RANGE) {
        e.windup = 0
        return
      }
      e.windup = Math.max(0, e.windup - h)
      if (e.windup === 0) {
        e.attack = SWING_TIME
        m.struck = false
        m.cool = ENEMY_RECOVERY
      }
      return
    }

    if (m.stagger > 0) return

    // In reach: start a telegraph when the recovery timer allows it.
    if (dist <= ENEMY_REACH) {
      if (toP.x || toP.y) setFacing(e, toP)
      if (m.cool <= 0) e.windup = ENEMY_WINDUP
      return
    }

    // Chase the player while steering around nearby enemies.
    const sep = this._separation(e)
    let vx = toP.x * ENEMY_SPEED + sep.x
    let vy = toP.y * ENEMY_SPEED + sep.y
    const speed = Math.hypot(vx, vy)
    if (speed > ENEMY_MAX_SPEED) {
      vx *= ENEMY_MAX_SPEED / speed
      vy *= ENEMY_MAX_SPEED / speed
    }
    if (this.tide && !e.warden && !e.boss) {
      const steered = drySteer(this, e, vx, vy, h, ENEMY_RADIUS)
      vx = steered.vx
      vy = steered.vy
    }
    const moved = this.moveBody(e, vx * h, vy * h, ENEMY_RADIUS)
    e.moving = moved > 1e-3
    if (toP.x || toP.y) setFacing(e, toP)
  }

  // Resolves a swing against the player at impact time.
  _enemyStrike(e, m, events) {
    const p = this.player
    const s = this._s
    if (isoDist(e.x, e.y, p.x, p.y) > ENEMY_STRIKE_REACH) return
    if (p.invuln > 0) return

    if (s.parryTimer > 0) {
      s.parryTimer = 0
      e.attack = 0
      m.stagger = ENEMY_STAGGER
      m.cool = ENEMY_RECOVERY
      p.mana = Math.min(MAX_MANA, p.mana + PARRY_MANA)
      events.push({ type: 'parry', x: e.x, y: e.y })
      return
    }

    this._hurtPlayer(p.guard ? GUARD_DAMAGE : ENEMY_DAMAGE, events)
  }

  // Push-away vector from nearby enemies so they do not stack.
  _separation(e) {
    let x = 0
    let y = 0
    for (const o of this.enemies) {
      if (o === e || this._meta(o).dead) continue
      const d = isoDist(e.x, e.y, o.x, o.y)
      if (d >= ENEMY_SEP_RADIUS) continue
      let dir = unit(e.x - o.x, e.y - o.y)
      if (!(dir.x || dir.y)) {
        const a = Math.random() * Math.PI * 2
        dir = { x: Math.cos(a), y: Math.sin(a) }
      }
      const k = (ENEMY_SEP_RADIUS - d) / ENEMY_SEP_RADIUS
      x += dir.x * k
      y += dir.y * k
    }
    return { x: x * ENEMY_SEPARATION, y: y * ENEMY_SEPARATION }
  }

  // ---------------------------------------------------------------------------
  // Waves
  // ---------------------------------------------------------------------------

  _beginWave(n, events) {
    this.wave = n
    const count = WAVE_SIZES[n - 1]
    for (let i = 0; i < count; i++) {
      const spot = this._findSpawnSpot()
      if (!spot) break
      this._spawnEnemy(spot.x, spot.y)
    }
    events.push({ type: 'wave', x: SPAWN_CENTER.x, y: SPAWN_CENTER.y, amount: n })
  }

  _spawnEnemy(x, y) {
    const p = this.player
    const toP = unit(p.x - x, p.y - y)
    const face = toP.x || toP.y ? toP : { x: -1, y: 0 }
    const e = {
      x,
      y,
      fx: face.x,
      fy: face.y,
      hp: ENEMY_MAX_HP,
      maxHp: ENEMY_MAX_HP,
      moving: false,
      attack: 0,
      windup: 0,
      hit: 0,
    }
    this.enemies.push(e)
    this._meta(e)
  }

  _findSpawnSpot() {
    for (let i = 0; i < 200; i++) {
      const x = SPAWN_X_MIN + Math.random() * (SPAWN_X_MAX - SPAWN_X_MIN)
      const y = SPAWN_Y_MIN + Math.random() * (SPAWN_Y_MAX - SPAWN_Y_MIN)
      if (this._spotFree(x, y, SPAWN_SPACING)) return { x, y }
    }
    // Deterministic sweep if random sampling keeps failing.
    for (let y = SPAWN_Y_MIN; y <= SPAWN_Y_MAX; y += 8) {
      for (let x = SPAWN_X_MIN; x <= SPAWN_X_MAX; x += 8) {
        if (this._spotFree(x, y, ENEMY_SEP_RADIUS)) return { x, y }
      }
    }
    return null
  }

  _spotFree(x, y, gap) {
    if (!this.canStand(x, y, ENEMY_RADIUS) || !this.isEast(x, y)) return false
    if (isoDist(x, y, this.player.x, this.player.y) < 110) return false
    for (const e of this.enemies) {
      if (this._meta(e).dead) continue
      if (isoDist(x, y, e.x, e.y) < gap) return false
    }
    return true
  }
}
