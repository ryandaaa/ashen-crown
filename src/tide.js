// Tide level, water polygons, wet status, lightning conduction and strikeable metal.
// Pure simulation logic from docs/WEATHER_POWER.md ("Air dan logam") and docs/CHAPTER_3.md.

const ISO = 1.55

export const MIN_TIDE = 0
export const MAX_TIDE = 3
export const WET_DURATION = 4
export const WET_LIGHTNING_BONUS = 1
export const DEFAULT_METAL_RADIUS = 90
export const DEFAULT_METAL_DAMAGE = 2

const finite = (v, fallback = 0) => (Number.isFinite(v) ? v : fallback)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))
const isoDist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) * ISO)

// Tide level is strictly derived from the number of chains cut (0..3). No timers.
export function tideLevelFromChains(chainsCut) {
  return clamp(Math.floor(finite(chainsCut)), MIN_TIDE, MAX_TIDE)
}

// Ray-casting point-in-polygon check in world coordinates ({ x, y } vertices).
export function pointInPolygon(x, y, points) {
  if (!Array.isArray(points) || points.length < 3) return false
  let inside = false
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const a = points[i]
    const b = points[j]
    const crosses = a.y > y !== b.y > y
    if (!crosses) continue
    const hitX = a.x + ((y - a.y) * (b.x - a.x)) / (b.y - a.y)
    if (x < hitX) inside = !inside
  }
  return inside
}

function normalizeBody(raw, fallbackLevel, index) {
  const level = clamp(Math.floor(finite(raw.level, fallbackLevel)), MIN_TIDE, MAX_TIDE)
  const points = Array.isArray(raw.points) ? raw.points : []
  return {
    id: raw.id ?? `water-${level}-${index}`,
    level,
    points,
  }
}

export function createMetal(raw = {}) {
  return {
    id: raw.id ?? 'metal',
    x: finite(raw.x),
    y: finite(raw.y),
    radius: finite(raw.radius, DEFAULT_METAL_RADIUS),
    damage: finite(raw.damage, DEFAULT_METAL_DAMAGE),
    singleUse: !!raw.singleUse,
    used: !!raw.used,
  }
}

export class Tide {
  constructor({ levels = null, bodies = [], metals = [], chainsCut = 0 } = {}) {
    this.levels = [[], [], [], []]
    this.chainsCut = tideLevelFromChains(chainsCut)
    this.metals = []

    if (levels && typeof levels === 'object') {
      for (let lvl = MIN_TIDE; lvl <= MAX_TIDE; lvl++) {
        const list = Array.isArray(levels[lvl]) ? levels[lvl] : []
        list.forEach((raw, i) => this.levels[lvl].push(normalizeBody(raw, lvl, i)))
      }
    }

    if (Array.isArray(bodies)) {
      bodies.forEach((raw, i) => {
        const body = normalizeBody(raw, MIN_TIDE, i)
        this.levels[body.level].push(body)
      })
    }

    if (Array.isArray(metals)) {
      for (const raw of metals) this.metals.push(createMetal(raw))
    }
  }

  get level() {
    return tideLevelFromChains(this.chainsCut)
  }

  setChainsCut(count) {
    this.chainsCut = tideLevelFromChains(count)
    return this.level
  }

  addMetal(raw) {
    const metal = createMetal(raw)
    this.metals.push(metal)
    return metal
  }

  usableMetals() {
    return this.metals.filter((m) => !(m.singleUse && m.used))
  }

  activeBodies() {
    const out = []
    const top = this.level
    for (let lvl = top; lvl >= MIN_TIDE; lvl--) {
      for (const body of this.levels[lvl]) out.push(body)
    }
    return out
  }

  // Checks highest active tide level down to 0 so flooded areas supersede puddles inside them.
  bodyAt(x, y) {
    const top = this.level
    for (let lvl = top; lvl >= MIN_TIDE; lvl--) {
      for (const body of this.levels[lvl]) {
        if (pointInPolygon(x, y, body.points)) return body
      }
    }
    return null
  }

  inWater(x, y) {
    return this.bodyAt(x, y) !== null
  }

  isWet(enemy) {
    if (!enemy) return false
    return this.inWater(enemy.x, enemy.y) || (enemy.wet ?? 0) > 0
  }

  wetBonus(enemy) {
    return this.isWet(enemy) ? WET_LIGHTNING_BONUS : 0
  }

  updateWet(enemy, dt) {
    const h = Math.max(0, finite(dt))
    const wetNow = this.inWater(enemy.x, enemy.y)
    enemy.inWater = wetNow
    if (wetNow) {
      enemy.wet = WET_DURATION
    } else {
      enemy.wet = Math.max(0, (enemy.wet ?? 0) - h)
    }
    return enemy.wet
  }

  // All other living enemies standing in the exact same water body.
  conductTargets(body, enemies, exclude = null) {
    if (!body || !Array.isArray(enemies)) return []
    const out = []
    for (const e of enemies) {
      if (!(e.hp > 0)) continue
      if (exclude && exclude.has(e)) continue
      if (this.bodyAt(e.x, e.y) === body) out.push(e)
    }
    return out
  }

  // Triggers a strikeable metal object once (respecting singleUse) and returns
  // every living enemy inside its iso-space radius.
  strikeMetal(metal, enemies, events = null) {
    if (!metal || (metal.singleUse && metal.used)) return []
    if (metal.singleUse) metal.used = true
    if (events) {
      events.push({
        type: 'metal',
        id: metal.id,
        x: metal.x,
        y: metal.y,
        radius: metal.radius,
        amount: metal.damage,
      })
    }
    if (!Array.isArray(enemies)) return []
    const out = []
    for (const e of enemies) {
      if (!(e.hp > 0)) continue
      if (isoDist(metal.x, metal.y, e.x, e.y) <= metal.radius) out.push(e)
    }
    return out
  }
}
