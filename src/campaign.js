import { Game } from './engine.js'
import {
  createHookman,
  createNetter,
  createRodbearer,
  createSergeant,
  createTarshield,
} from './harbor.js'
import { CAMPAIGN, INTERLUDES, ROMAN } from './campaignData.js'

const SPECIAL = {
  hook: createHookman,
  net: createNetter,
  rod: createRodbearer,
  tar: createTarshield,
}
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
const validMemory = (id) =>
  (typeof id === 'number' && Number.isInteger(id) && id >= 2 && id <= 12) || id === 'chapel'

export function readCampaignSave(raw) {
  if (!raw || !Number.isInteger(raw.chapter) || !CAMPAIGN[raw.chapter]) return null
  const memory = validMemory(raw.memory) ? raw.memory : null
  if (
    memory &&
    !(memory === 'chapel' && raw.chapter === 12) &&
    memory !== raw.chapter &&
    !(raw.chapter === 4 && memory >= 2 && memory <= 3)
  )
    return null
  const data = memory ? INTERLUDES[memory] : CAMPAIGN[raw.chapter]
  if (!Number.isInteger(raw.beat) || raw.beat < 0 || raw.beat > data.beats.length) return null
  return { chapter: raw.chapter, memory, beat: raw.beat }
}

export function nextCampaignSegment(s) {
  if (s.memory === 2) return { chapter: 4, memory: 3, beat: 0 }
  if (s.memory === 3) return { chapter: 4, memory: null, beat: 0 }
  if (s.memory === 'chapel') return { chapter: 12, memory: null, beat: 0 }
  if (s.memory === 11) return { chapter: 12, memory: 'chapel', beat: 0 }
  if (s.memory === 12) return null
  if (s.memory) return { chapter: s.chapter + 1, memory: null, beat: 0 }
  return { chapter: s.chapter, memory: s.chapter, beat: 0 }
}

export function pathY(path, x) {
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1],
      [bx, by] = path[i]
    if (x <= bx) return ay + (by - ay) * clamp((x - ax) / (bx - ax), 0, 1)
  }
  return path.at(-1)[1]
}
export const pointAt = (path, x) => ({ x, y: pathY(path, x) })
export function corridorWidth(style) {
  return {
    ship: 103,
    beacon: 122,
    cathedral: 101,
    vault: 106,
    field: 171,
    snow: 111,
    ash: 123,
    market: 106,
    gate: 143,
  }[style]
}

export class CampaignGame extends Game {
  constructor(raw = { chapter: 4, memory: 2, beat: 0 }) {
    const s = readCampaignSave(raw)
    if (!s) throw new RangeError('Invalid Ashen Crown campaign checkpoint')
    const data = s.memory ? INTERLUDES[s.memory] : CAMPAIGN[s.chapter]
    const minX = data.path[0][0] - 192,
      maxX = data.path.at(-1)[0] + 168
    const wide = corridorWidth(data.style)
    super(
      (x, y) => x < minX || x > maxX || Math.abs(y - pathY(data.path, x)) > wide,
      () => false,
      {
        sky: data.stormBeat !== undefined && s.beat > data.stormBeat ? 'storm' : data.sky,
        lightningDisabled: data.unarmed,
      },
    )
    this.campaign = true
    this.wave = 3
    this.data = data
    this.chapter = s.chapter
    this.memory = s.memory
    this.index = s.beat
    this.elapsed = 0
    this.held = 0
    this.squadStarted = false
    this.warning = null
    this.flare = 0
    this.grace = 0
    this.patrol = null
    this.minX = minX
    this.maxX = maxX
    this.width = wide
    this.locked = false
    this.items = new Set()
    for (const beat of data.beats.slice(0, s.beat)) {
      if (beat.kind === 'collect') this.items.add(beat.item)
      if (beat.kind === 'deliver') this.items.delete(beat.item)
    }
    this.player.fx = 1
    this.player.fy = 0
    Object.assign(this.player, this.checkpoint())
  }
  get beat() {
    return this.data.beats[this.index]
  }
  get stage() {
    return this.beat?.kind ?? 'complete'
  }
  get segmentTitle() {
    return this.memory
      ? this.data.title
      : 'Chapter ' + ROMAN[this.chapter] + ' · ' + this.data.title
  }
  get target() {
    const p = this.data.path[this.index]
    return p ? { x: p[0], y: p[1] } : null
  }
  get bossName() {
    return this.beat?.boss ?? null
  }
  checkpoint() {
    const p = this.data.path[this.index - 1],
      q = this.data.path[0]
    return p ? pointAt(this.data.path, p[0] + 13) : { x: q[0] - 128, y: q[1] }
  }
  checkpointState() {
    return { chapter: this.chapter, memory: this.memory, beat: this.index }
  }
  prompt() {
    if (!this.beat || this.locked || distance(this.player, this.target) > 74) return null
    if (['use', 'talk', 'collect', 'deliver'].includes(this.beat.kind))
      return { name: this.beat.name }
    return null
  }
  objective() {
    const b = this.beat,
      p = this.target
    if (!b)
      return [
        this.memory
          ? 'Memory complete'
          : this.chapter === 12
            ? 'The oath is ended'
            : 'Chapter complete',
        null,
      ]
    if (b.kind === 'hold' && this.squadStarted)
      return [b.name + ' · ' + Math.ceil(Math.max(0, b.seconds - this.held)) + 's', p]
    return [b.name, p]
  }
  _respawn(events) {
    super._respawn(events)
    Object.assign(this.player, this.checkpoint())
    this.held = 0
    this.squadStarted = false
    this.warning = null
    Object.assign(events.at(-1), this.checkpoint())
  }
  advance(events) {
    const b = this.beat
    if (!b) return
    if (this.index === this.data.stormBeat) {
      this.setSky('storm')
      events.push({ type: 'notice', text: 'The storm answers.' })
    }
    this.index++
    this.held = 0
    this.squadStarted = false
    this.locked = false
    this.flare = 2
    this.warning = null
    this.patrol = null
    this.rods.length = 0
    events.push({ type: 'checkpoint' })
    if (!this.beat) events.push({ type: 'campaignComplete' })
  }
  speak() {
    if (!this.prompt() || this.beat.kind !== 'talk') return null
    this.locked = true
    return this.beat.lines
  }
  act() {
    const events = []
    if (!this.prompt() || this.beat.kind === 'talk') return events
    const b = this.beat
    if (b.kind === 'collect') this.items.add(b.item)
    if (b.kind === 'deliver' && !this.items.delete(b.item)) return events
    if (this.beat.text) events.push({ type: 'notice', text: this.beat.text })
    this.advance(events)
    return events
  }
  spawnSquad(b, target, events) {
    this.squadStarted = true
    b.squad.forEach((kind, i) => {
      const x = target.x + 38 + i * 26
      const y = pathY(this.data.path, x) + (i % 2 ? -1 : 1) * (39 + i * 7)
      if (SPECIAL[kind]) this.enemies.push(SPECIAL[kind](x, y))
      else this._spawnEnemy(x, y)
    })
    if (b.boss) {
      const x = target.x + 150
      const createBoss =
        {
          4: createHookman,
          5: createTarshield,
          6: createRodbearer,
          7: createSergeant,
          8: createTarshield,
          12: createSergeant,
        }[this.chapter] || createSergeant
      const boss = createBoss(x, pathY(this.data.path, x))
      boss.campaignBoss = true
      boss.maxHp = boss.hp = this.chapter === 12 ? 19 : 10
      this.enemies.push(boss)
    }
    events.push({ type: 'campaignCombat' })
  }
  patrolAt(target) {
    const t = this.elapsed * (this.data.memory ? 1.06 : 1.46) + this.index
    return {
      x: target.x - 25 + Math.sin(t) * 58,
      y: target.y + Math.cos(t * 0.68) * 63,
      radius: this.data.memory ? 24 : 33,
    }
  }
  step(dt, input = {}) {
    const b = this.beat,
      point = this.target
    const h = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    this.elapsed += h
    this.grace = Math.max(0, this.grace - h)
    this.flare = Math.max(0, this.flare - h)
    if (this.locked || !b) return []
    let controls = this.data.unarmed
      ? {
          ...input,
          attack: false,
          q: false,
          e: false,
          r: false,
          shift: false,
          space: false,
        }
      : input
    if (this.data.memory)
      controls = {
        ...controls,
        x: (controls.x || 0) * 0.63,
        y: (controls.y || 0) * 0.63,
      }
    const events = super.step(h, controls)
    if (events.some((e) => e.type === 'respawn')) return events
    if (events.some((e) => ['thunder', 'bolt', 'storm'].includes(e.type))) this.flare = 0.82
    const d = distance(this.player, point)
    if (b.kind === 'sneak') {
      this.patrol = this.patrolAt(point)
      if (!this.grace && distance(this.player, this.patrol) < this.patrol.radius && !input.guard) {
        this.grace = 1.45
        this.moveBody(this.player, -29, 0, 11)
        events.push({
          type: 'notice',
          text: 'Lantern sweep · keep to the shadow',
        })
      }
    }
    if (['reach', 'sneak'].includes(b.kind) && d < 35) this.advance(events)
    else if (['clash', 'hold'].includes(b.kind)) {
      if (!this.squadStarted && d < 120) this.spawnSquad(b, point, events)
      if (this.squadStarted && b.kind === 'hold' && d < 80)
        this.held = Math.min(b.seconds, this.held + h)
      if (
        this.squadStarted &&
        !this.enemies.length &&
        (b.kind === 'clash' || this.held >= b.seconds)
      )
        this.advance(events)
    }
    if (
      (this.data.style === 'ship' || (this.data.style === 'field' && this.sky === 'storm')) &&
      this.squadStarted
    ) {
      const phase = this.elapsed % 6
      if (!this.warning && phase > 3.9 && phase < 4.1) {
        this.warning = {
          x: this.player.x,
          y: this.player.y,
          life: 0.85,
          radius: 41,
        }
      }
      if (this.warning) {
        this.warning.life -= h
        if (this.warning.life <= 0) {
          if (distance(this.player, this.warning) < this.warning.radius && this.player.invuln <= 0)
            this._dealCampaignHazard(events)
          this.warning = null
          this.flare = 0.25
        }
      }
    }
    return events
  }
  _dealCampaignHazard(events) {
    this.player.hp = Math.max(0, this.player.hp - 10)
    this.player.invuln = 0.4
    this._s.sinceHurt = 0
    events.push({
      type: 'hurt',
      x: this.player.x,
      y: this.player.y,
      amount: 10,
    })
  }
}
