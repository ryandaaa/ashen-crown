// Interlude 1 — Bread Before Midnight.
// Pure simulation: no rendering, no DOM. Played as Odile pushing a bread cart.

export const KAEL_SPEED = 215
export const ODILE_SPEED = KAEL_SPEED * 0.55 // 118.25 px/s (55% of Kael)
export const MAX_LOAVES = 6
export const MAX_PATROLS = 4
export const INTERLUDE_ID = 'bread'

export const SEGMENTS = ['kitchen', 'streets', 'market', 'river', 'gate']

export const INTERLUDE_DIALOGUE = {
  kitchen: [
    ['Odile', "Quiet under there. You're loaves now. Loaves don't giggle."],
    ['Child', "Loaves don't get squashed either."],
  ],
  patrol: [
    ['Patrol', 'Bread? At this hour?'],
    ['Odile', 'For the west wall. Men fight better fed.'],
    ['Patrol', "Then the west wall won't miss one."],
  ],
  market: [['Watch sergeant', 'Watch, on me! West gate!']],
  callName: [['Odile', 'Kael—']],
  riverBase: [
    ['Varric', "That's the last of them?"],
    ['Odile', 'Last of the families.'],
    ['Varric', 'Where is he?'],
    ['Odile', 'West. With the watch.'],
    ['Varric', 'I voted to tell him.'],
    ['Odile', 'I know. I counted.'],
  ],
  riverBread: [
    ['Odile', 'Bread first.'],
    ['Varric', 'Always.'],
  ],
  gate: [['Odile', 'Up. Come on. Bread first.']],
}

export function riverDialogue(loaves) {
  return loaves > 0
    ? [...INTERLUDE_DIALOGUE.riverBase, ...INTERLUDE_DIALOGUE.riverBread]
    : [...INTERLUDE_DIALOGUE.riverBase]
}

const ISO = 1.55
const isoDist = (ax, ay, bx, by) => Math.hypot(ax - bx, (ay - by) * ISO)
const clamp = (v, lo, hi) => Math.max(lo, Math.min(hi, v))

function normalizeAngle(a) {
  while (a > Math.PI) a -= Math.PI * 2
  while (a < -Math.PI) a += Math.PI * 2
  return a
}

export const ALLEY_WIDTH = 1680
export const ALLEYS = [
  { id: 1, startX: 0, endX: 1680 },
  { id: 2, startX: 1680, endX: 3360 },
  { id: 3, startX: 3360, endX: 5040 },
]
export const CROWD_DURATION = 9.0

export const SEGMENT_BOUNDS = {
  kitchen: { minX: 46, maxX: 330, minY: -30, maxY: 52, exitX: 292, startX: 84, startY: 16 },
  streets: { minX: 44, maxX: 5000, minY: -54, maxY: 56, exitX: 4960, startX: 72, startY: 14 },
  market: { minX: 44, maxX: 620, minY: -48, maxY: 56, exitX: 572, startX: 74, startY: 12 },
  river: { minX: 44, maxX: 440, minY: -48, maxY: 54, exitX: 386, startX: 74, startY: 12 },
  gate: { minX: 44, maxX: 390, minY: -44, maxY: 52, exitX: null, startX: 74, startY: 14 },
}

// Dark alcove shadow zones along the north wall of the three alleys.
// Holding Space (crouch / hold still) inside any shadow hides Odile and the cart.
const ALLEY_LOCAL_SHADOWS = [145, 365, 585, 795, 1180, 1410]
export const SHADOW_ZONES = ALLEYS.flatMap((alley) =>
  ALLEY_LOCAL_SHADOWS.map((lx) => ({
    alley: alley.id,
    x: alley.startX + lx,
    y: -56,
    w: 96,
    h: 52,
  })),
)

export const MARKET_SHADOW_ZONE = { x: 140, y: -56, w: 96, h: 52 }

export const MARKET_CROSSING_X = 278
export const VARRIC_SPOT = { x: 288, y: 6 }
export const GATE_HEAP = { x: 296, y: 12 }

export function createPatrols() {
  return [
    {
      id: 1,
      alley: 1,
      x: 680,
      y: 18,
      homeY: 18,
      minX: 250,
      maxX: 1460,
      speed: 50,
      dir: -1,
      range: 136,
      halfAngle: 0.44,
      state: 'patrol',
      tookLoaf: false,
      moving: true,
      fx: -1,
      fy: 0,
    },
    {
      id: 2,
      alley: 2,
      x: 2420,
      y: 18,
      homeY: 18,
      minX: 1920,
      maxX: 3140,
      speed: 52,
      dir: 1,
      range: 136,
      halfAngle: 0.44,
      state: 'patrol',
      tookLoaf: false,
      moving: true,
      fx: 1,
      fy: 0,
    },
    {
      id: 3,
      alley: 3,
      x: 3980,
      y: 18,
      homeY: 18,
      minX: 3560,
      maxX: 4320,
      speed: 48,
      dir: -1,
      range: 136,
      halfAngle: 0.44,
      state: 'patrol',
      tookLoaf: false,
      moving: true,
      fx: -1,
      fy: 0,
    },
    {
      id: 4,
      alley: 3,
      x: 4720,
      y: 18,
      homeY: 18,
      minX: 4440,
      maxX: 4920,
      speed: 48,
      dir: 1,
      range: 136,
      halfAngle: 0.44,
      state: 'patrol',
      tookLoaf: false,
      moving: true,
      fx: 1,
      fy: 0,
    },
  ]
}

export function inShadow(x, y, segment = 'streets') {
  if (segment === 'market') {
    const z = MARKET_SHADOW_ZONE
    return x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h
  }
  return SHADOW_ZONES.some(
    (z) => x >= z.x && x <= z.x + z.w && y >= z.y && y <= z.y + z.h,
  )
}

export function canSeeOdile(patrol, player) {
  if (!patrol || patrol.tookLoaf) return false
  if (player.crouching && inShadow(player.x, player.y)) return false
  const dx = player.x - patrol.x
  const dy = (player.y - patrol.y) * ISO
  const dist = Math.hypot(dx, dy)
  if (dist > patrol.range) return false
  if (dist < 26) return true
  const facing = Math.atan2(patrol.fy * ISO, patrol.fx)
  const target = Math.atan2(dy, dx)
  return Math.abs(normalizeAngle(target - facing)) <= patrol.halfAngle
}

export class InterludeGame {
  constructor(initialSegment = 'kitchen') {
    this.interlude = true
    this.id = INTERLUDE_ID
    this.enemies = []
    this.cooldowns = {}
    this.loaves = MAX_LOAVES
    this.patrols = createPatrols()
    this.done = false
    this.segment = 'kitchen'
    this.segmentTime = 0
    this.fade = 0.85 // fades in from black
    this.fadeDir = -1
    this.pendingSegment = null
    this.endingFade = 0

    // Segment flags
    this.kitchenSpoke = false
    this.marketState = 'enter' // enter | crowd | passing | open
    this.marketElapsed = 0
    this.crowdElapsed = 0
    this.crowdY = 190
    this.calledName = false
    this.bellRang = false
    this.bellPulse = 0
    this.columnY = 128 // marches upward (westward, seen from behind)
    this.riverState = 'approach' // approach | talking | done
    this.riverGaveLoaf = false
    this.gateState = 'approach' // approach | revealed | fading
    this.pullProgress = 0
    this.gauntletRevealed = false
    this.sparkTimer = 0
    this.dialogueLock = false

    this.player = {
      x: SEGMENT_BOUNDS.kitchen.startX,
      y: SEGMENT_BOUNDS.kitchen.startY,
      fx: 1,
      fy: 0,
      moving: false,
      crouching: false,
      attack: 0,
      dash: 0,
      guard: 0,
      hp: 100,
      mana: 100,
    }

    if (initialSegment && initialSegment !== 'kitchen' && SEGMENTS.includes(initialSegment)) {
      this._enterSegment(initialSegment)
      this.fade = 0
    }
  }

  get hidden() {
    if (!this.player.crouching) return false
    if (this.segment === 'streets') return inShadow(this.player.x, this.player.y, 'streets')
    if (this.segment === 'market') return inShadow(this.player.x, this.player.y, 'market')
    return false
  }

  get speed() {
    return ODILE_SPEED
  }

  canStand(x, y) {
    const b = SEGMENT_BOUNDS[this.segment]
    if (!b) return false
    return x >= b.minX && x <= b.maxX && y >= b.minY && y <= b.maxY
  }

  _enterSegment(name) {
    const b = SEGMENT_BOUNDS[name]
    this.segment = name
    this.segmentTime = 0
    this.pendingSegment = null
    this.player.x = b.startX
    this.player.y = b.startY
    this.player.fx = 1
    this.player.fy = 0
    this.player.moving = false
    this.player.crouching = false
    if (name === 'streets') {
      this.patrols = createPatrols()
    }
    if (name === 'market') {
      this.marketState = 'enter'
      this.marketElapsed = 0
      this.crowdElapsed = 0
      this.crowdY = 190
      this.calledName = false
      this.bellRang = false
      this.bellPulse = 0
      this.columnY = 128
    }
    if (name === 'river') {
      this.riverState = 'approach'
      this.riverGaveLoaf = false
    }
    if (name === 'gate') {
      this.loaves = 0 // cart is empty at dawn
      this.gateState = 'approach'
      this.pullProgress = 0
      this.gauntletRevealed = false
      this.sparkTimer = 0
    }
  }

  beginTransition(nextSegment) {
    if (this.pendingSegment || !SEGMENTS.includes(nextSegment)) return
    this.pendingSegment = nextSegment
    this.fadeDir = 1
  }

  interact(events = []) {
    if (this.done || this.pendingSegment) return null
    if (this.segment === 'market' && this.marketState === 'passing' && !this.calledName) {
      this.calledName = true
      this.bellRang = true
      this.bellPulse = 1
      this.dialogueLock = true
      events.push({ type: 'chime' })
      events.push({ type: 'dialogue', lines: INTERLUDE_DIALOGUE.callName, tag: 'callName' })
      return 'callName'
    }
    if (this.segment === 'river' && this.riverState === 'approach') {
      if (isoDist(this.player.x, this.player.y, VARRIC_SPOT.x, VARRIC_SPOT.y) < 120) {
        this._startRiverDialogue(events)
        return 'river'
      }
    }
    if (this.segment === 'gate' && this.gateState === 'approach') {
      if (isoDist(this.player.x, this.player.y, GATE_HEAP.x, GATE_HEAP.y) < 105) {
        this.pullProgress = Math.min(1, this.pullProgress + 0.34)
        if (this.pullProgress >= 1) this._revealGauntlet(events)
        return 'pull'
      }
    }
    return null
  }

  _startRiverDialogue(events) {
    this.riverState = 'talking'
    this.riverGaveLoaf = this.loaves > 0
    this.dialogueLock = true
    events.push({
      type: 'dialogue',
      lines: riverDialogue(this.loaves),
      tag: 'river',
    })
  }

  _revealGauntlet(events) {
    if (this.gauntletRevealed) return
    this.pullProgress = 1
    this.gauntletRevealed = true
    this.gateState = 'revealed'
    this.dialogueLock = true
    events.push({ type: 'spark', x: GATE_HEAP.x, y: GATE_HEAP.y })
    events.push({ type: 'dialogue', lines: INTERLUDE_DIALOGUE.gate, tag: 'gate' })
  }

  acknowledgeDialogue(tag) {
    this.dialogueLock = false
    if (tag === 'callName') {
      this.marketState = 'open'
    } else if (tag === 'river') {
      if (this.riverGaveLoaf && this.loaves > 0) this.loaves -= 1
      this.riverState = 'done'
    } else if (tag === 'gate') {
      this.gateState = 'fading'
      this.endingFade = 0
    }
  }

  prompt() {
    if (this.done || this.pendingSegment || this.dialogueLock) return null
    if (this.segment === 'market' && this.marketState === 'passing' && !this.calledName) {
      return { name: 'Call his name', action: 'callName' }
    }
    if (
      this.segment === 'gate' &&
      this.gateState === 'approach' &&
      isoDist(this.player.x, this.player.y, GATE_HEAP.x, GATE_HEAP.y) < 105
    ) {
      return { name: 'Pull', action: 'pull', hold: true }
    }
    return null
  }

  step(dt, input = {}) {
    const events = []
    dt = Math.max(0, Math.min(0.1, Number.isFinite(dt) ? dt : 0))
    if (this.done) return events

    // Handle segment fade transitions
    if (this.pendingSegment) {
      this.fade = Math.min(1, this.fade + dt / 0.35)
      if (this.fade >= 1) {
        const next = this.pendingSegment
        this._enterSegment(next)
        this.fadeDir = -1
        events.push({ type: 'segment', segment: next })
      }
      return events
    }
    if (this.fade > 0 && this.fadeDir < 0) {
      this.fade = Math.max(0, this.fade - dt / 0.45)
    }

    if (this.bellPulse > 0) {
      this.bellPulse = Math.max(0, this.bellPulse - dt * 0.75)
    }

    if (this.gauntletRevealed) {
      this.sparkTimer += dt
    }

    // Final black fade after Odile whispers at the west gate
    if (this.gateState === 'fading') {
      this.endingFade = Math.min(1, this.endingFade + dt / 1.05)
      if (this.endingFade >= 1) {
        this.done = true
        events.push({ type: 'interludeComplete' })
      }
      return events
    }

    if (this.dialogueLock) {
      this.player.moving = false
      return events
    }

    this.segmentTime += dt
    const p = this.player
    const b = SEGMENT_BOUNDS[this.segment]

    // Movement & hold-still (Space)
    const patrolApproaching =
      this.segment === 'streets' && this.patrols.some((pat) => pat.state === 'approach')
    const crouch = !!input.space
    p.crouching = crouch
    let ix = Number.isFinite(input.x) ? input.x : 0
    let iy = Number.isFinite(input.y) ? input.y : 0
    const mag = Math.hypot(ix, iy)
    if (crouch || patrolApproaching || mag < 1e-4) {
      p.moving = false
      ix = 0
      iy = 0
    } else {
      ix /= Math.max(1, mag)
      iy /= Math.max(1, mag)
      p.fx = ix
      p.fy = iy
      p.moving = true
      let nx = clamp(p.x + ix * ODILE_SPEED * dt, b.minX, b.maxX)
      let ny = clamp(p.y + iy * ODILE_SPEED * 0.72 * dt, b.minY, b.maxY)
      if (
        this.segment === 'market' &&
        (this.marketState === 'crowd' || this.marketState === 'passing')
      ) {
        nx = Math.min(nx, 204)
      }
      if (this.segment === 'river' && this.riverState === 'approach') {
        nx = Math.min(nx, 240)
      }
      p.x = nx
      p.y = ny
    }

    // Segment 1: Company kitchen
    if (this.segment === 'kitchen') {
      if (!this.kitchenSpoke && this.segmentTime >= 0.25) {
        this.kitchenSpoke = true
        this.dialogueLock = true
        events.push({ type: 'dialogue', lines: INTERLUDE_DIALOGUE.kitchen, tag: 'kitchen' })
      } else if (this.kitchenSpoke && p.x >= b.exitX) {
        this.beginTransition('streets')
      }
      return events
    }

    // Segment 2: Town streets with lantern patrols
    if (this.segment === 'streets') {
      let approaching = this.patrols.find((pat) => pat.state === 'approach')
      for (const pat of this.patrols) {
        if (pat.state === 'approach') {
          const dx = p.x - pat.x
          const dy = p.y - pat.y
          const d = Math.hypot(dx, dy)
          if (d <= 52) {
            pat.state = 'done'
            pat.moving = false
            pat.tookLoaf = true
            this.loaves = Math.max(0, this.loaves - 1)
            this.dialogueLock = true
            events.push({ type: 'loafTaken', loaves: this.loaves, patrolId: pat.id })
            events.push({ type: 'dialogue', lines: INTERLUDE_DIALOGUE.patrol, tag: 'patrol' })
            return events
          }
          const step = Math.max(pat.speed * 2.2, 145) * dt
          pat.fx = dx / Math.max(1, d)
          pat.fy = dy / Math.max(1, d)
          pat.x += pat.fx * Math.min(step, d)
          pat.y += pat.fy * Math.min(step, d)
          pat.moving = true
          continue
        }

        // Ordinary patrol walk (also resumes after taking a loaf, never seeing Odile twice)
        pat.x += pat.dir * pat.speed * dt
        if (pat.x <= pat.minX) {
          pat.x = pat.minX
          pat.dir = 1
        } else if (pat.x >= pat.maxX) {
          pat.x = pat.maxX
          pat.dir = -1
        }
        // Drift back toward street lane if previously stepped aside to take a loaf
        const yDiff = pat.homeY - pat.y
        if (Math.abs(yDiff) > 0.5) pat.y += Math.sign(yDiff) * Math.min(Math.abs(yDiff), 28 * dt)
        pat.fx = pat.dir
        pat.fy = 0
        pat.moving = true

        if (!approaching && canSeeOdile(pat, p)) {
          pat.state = 'approach'
          approaching = pat
          events.push({ type: 'spotted', patrolId: pat.id })
        }
      }
      if (!approaching && p.x >= b.exitX) {
        this.beginTransition('market')
      }
      return events
    }

    // Segment 3: Market crossing (crowd column passes first, then the Kael moment)
    if (this.segment === 'market') {
      if (this.marketState === 'enter' && p.x >= 165) {
        this.marketState = 'crowd'
        this.crowdElapsed = 0
        this.crowdY = 190
        return events
      }
      if (this.marketState === 'crowd') {
        this.crowdElapsed += dt
        this.crowdY -= 58 * dt
        if (this.crowdElapsed >= CROWD_DURATION) {
          this.marketState = 'passing'
          this.marketElapsed = 0
          this.columnY = 128
          this.dialogueLock = true
          events.push({ type: 'dialogue', lines: INTERLUDE_DIALOGUE.market, tag: 'market' })
        }
        return events
      }
      if (this.marketState === 'passing') {
        this.marketElapsed += dt
        this.columnY -= 64 * dt
        if (input.callName) {
          this.interact(events)
          return events
        }
        if (this.marketElapsed >= 4.2) {
          if (!this.bellRang) {
            this.bellRang = true
            this.bellPulse = 1
            events.push({ type: 'chime' })
          }
          this.marketState = 'open'
        }
      } else if (this.marketState === 'open') {
        this.columnY -= 64 * dt
        if (p.x >= b.exitX) {
          this.beginTransition('river')
        }
      }
      return events
    }

    // Segment 4: River gate with Varric
    if (this.segment === 'river') {
      if (this.riverState === 'approach' && p.x >= 204) {
        this._startRiverDialogue(events)
        return events
      }
      if (this.riverState === 'done' && p.x >= b.exitX) {
        this.beginTransition('gate')
      }
      return events
    }

    // Segment 5: West-gate passage at dawn
    if (this.segment === 'gate' && this.gateState === 'approach') {
      const dist = isoDist(p.x, p.y, GATE_HEAP.x, GATE_HEAP.y)
      if (dist < 105) {
        const holdingF = !!input.f
        const pushingIn = dist < 92 && (ix > 0.25 || (mag > 0.25 && p.x > 220))
        if (holdingF) {
          this.pullProgress = Math.min(1, this.pullProgress + dt / 0.95)
        } else if (pushingIn) {
          // Allows finishing using only movement keys while keeping the hold-F Pull prompt.
          this.pullProgress = Math.min(1, this.pullProgress + dt / 1.25)
        } else {
          this.pullProgress = Math.max(0, this.pullProgress - dt * 0.45)
        }
        if (this.pullProgress >= 1) {
          this._revealGauntlet(events)
        }
      } else {
        this.pullProgress = Math.max(0, this.pullProgress - dt * 0.45)
      }
    }

    return events
  }
}
