import { isEastwatchStage } from './eastwatch.js'
import { roadAction, roadGoal } from './road.js'
import { Game } from './engine.js'
import { updateBoss } from './boss.js'
import { woodBlocked, entrance, shrine, court, arch, marker } from './woods.js'
import { storyAt, orders } from './story.js'
import { COAST_ROAD, ironholdInteraction, ironholdObjective } from './ironhold.js'

const entranceScene = [
  ['Kael', 'Fresh hoofprints. The rider who carried this order went east.'],
  ['Kael', 'If Varric is still alive, he’ll be at the old court. We swore our oaths there.'],
]
const echo = [
  ['An oath carved in stone', 'I give my sword to the Crown. I give my life to the people.'],
  ['Kael', 'Varric carved the second line himself. The king made him kneel on hot coals for it.'],
  ['Kael', 'There’s blood on the steps. He’s close.'],
]
const grave = [
  ['Kael', 'My name, cut into a headstone. The roots have pulled the soil apart beside it.'],
  ['Kael', 'Armor edge under the dirt, and a coat over it.'],
  ['Kael', 'Inside the shoulder, my mender’s patch. I know that stitching.', 'patch'],
]
// The duel always happens. Guard only changes what Varric says once he is beaten.
const challenge = [
  ['Kael', 'You buried me in the wrong coat.'],
  ['Lord Varric', 'Your good one was still at the mender’s.'],
  ['Kael', 'You went back for it?'],
  [
    'Lord Varric',
    'Every week. I kept a lantern in the window for six months, then buried an empty suit of armor.',
  ],
  ['Lord Varric', 'Why let the whole city think you were dead?'],
  ['Kael', 'Who opened the western gate?'],
  ['Lord Varric', 'All twelve of us knew. Only you still followed him.'],
  ['Kael', 'Draw.'],
]
const salute = [
  ['Lord Varric', 'Our old salute. You still keep your guard high.'],
  ['Kael', 'Someone taught me to keep it high.'],
]
const lowered = [['Lord Varric', 'You came in with your blade down. So I lower mine.']]
const revelation = [
  [
    'Lord Varric',
    'The king sold the city for safe passage. One ship for his family. Nothing for the rest of us.',
  ],
  ['Kael', 'I saw the royal bodies in the chapel.'],
  ['Lord Varric', 'You saw their rings. Who taught you to look at the hands?'],
  ['Kael', 'Where did the ship sail?'],
  ['Lord Varric', 'Ironhold. Take my signet. The ferryman knows it.'],
  ['Kael', 'The rings in the chapel had crowns. This one has a gate.'],
]
const near = (p, t, r = 103) => Math.hypot(p.x - t.x, (p.y - t.y) * 1.55) < r

// Stages persist at the last quiet checkpoint. The duel is always replayable.
export class WoodsGame extends Game {
  constructor(stage = 'trail', markerPulled = false) {
    super(woodBlocked)
    this.woods = true
    this.finished = true
    this.wave = 3
    this.stage = stage
    this.varric = court
    this.markerPulled = markerPulled
    marker.name = markerPulled ? 'gravePulled' : 'grave'
    this.checkpoint()
  }
  checkpoint() {
    const pos = { trail: -560, shrine: -48, awakened: 220, fallen: 820, complete: 850 }
    this.player.x = pos[this.stage] ?? -560
    this.player.y = 0
  }
  get savedStage() {
    return this.stage === 'duel' ? 'awakened' : this.stage
  }
  _respawn(events) {
    super._respawn(events)
    this.stage = this.savedStage
    this.checkpoint()
    Object.assign(events.at(-1), { x: this.player.x, y: this.player.y })
  }
  _updateEnemy(e, m, h, events) {
    if (e.boss) updateBoss(this, e, m, h, events)
    else super._updateEnemy(e, m, h, events)
  }
  _hitEnemy(e, damage, knock, dir, events) {
    // The oath amplifies lightning against the commander's armor.
    super._hitEnemy(e, e.boss && damage === 2 ? 4 : damage, e.boss ? 0 : knock, dir, events)
  }
  awaken() {
    this.stage = 'awakened'
    this.player.hp = this.player.mana = 100
    for (const k of Object.keys(this.cooldowns)) this.cooldowns[k] = 0
  }
  challenge() {
    this.stage = 'duel'
    this._spawnEnemy(court.x, court.y)
    Object.assign(this.enemies[0], { boss: true, hp: 32, maxHp: 32 })
  }
  pullMarker() {
    this.markerPulled = true
    marker.name = 'gravePulled'
  }
  step(dt, input) {
    const hadPatrol = this.stage === 'trail' && this.enemies.length > 0
    const events = super.step(dt, input)
    const p = this.player
    if (this.stage === 'trail') {
      if (!hadPatrol && p.x > -425) {
        for (const [x, y] of [
          [-283, 12],
          [-245, -70],
          [-112, 42],
          [-187, 80],
          [-51, -63],
          [-306, -57],
        ])
          this._spawnEnemy(x, y)
        events.push({ type: 'patrol' })
      }
      if (hadPatrol && !this.enemies.length && !events.some((e) => e.type === 'respawn')) {
        this.stage = 'shrine'
        events.push({ type: 'secured' })
      }
    }
    if (this.stage === 'duel' && !this.enemies.length) {
      const death = events.find((e) => e.type === 'death')
      if (death) this.varric = { x: death.x, y: death.y }
      this.stage = 'fallen'
      events.push({ type: 'victory' })
    }
    return events
  }
}

export function interaction(g) {
  if (g.ironhold) return ironholdInteraction(g)
  const p = g.player
  if (!g.woods) {
    if (g.finished && g.woodsStage === 'complete' && near(p, COAST_ROAD, 108))
      return { name: 'Take the coast road to Ironhold', action: 'toIronhold' }
    if (g.finished && near(p, arch, 120))
      return {
        name: 'Enter Whispering Woods',
        action: 'enter',
        lines: g.woodsStage ? null : entranceScene,
      }
    return g.road ? roadAction(g) : storyAt(p, g.wave, g.finished)
  }
  if (g.enemies.length) return null
  if (near(p, entrance)) return { name: 'Return to Eastwatch', action: 'leave' }
  if (g.stage === 'complete' && !g.markerPulled && near(p, marker, 92))
    return { name: 'Pull up the grave marker', action: 'pullMarker' }
  if ((g.stage === 'shrine' || g.stage === 'awakened') && near(p, marker, 92))
    return { name: 'Inspect the grave', lines: grave }
  if (g.stage === 'shrine' && near(p, shrine, 128))
    return { name: 'Read the oath', action: 'awaken', lines: echo }
  if (g.stage === 'awakened' && near(p, court, 230))
    return { name: 'Face Varric', action: 'duel', lines: challenge }
  if (g.stage === 'fallen' && near(p, g.varric, 195)) {
    const armed = !!p.guard
    return {
      name: armed ? 'Raise your guard to Varric' : 'Walk up to Varric',
      action: 'reveal',
      lines: [...(armed ? salute : lowered), ...revelation],
      effect: armed ? { type: 'knock', x: g.varric.x, y: g.varric.y, row: 1 } : undefined,
    }
  }
  return null
}
export function objective(g) {
  if (g.ironhold) return ironholdObjective(g)
  const p = g.player
  if (g.road === 'defend' || isEastwatchStage(g.road)) return roadGoal(g)
  if (g.road && !g.open && !g.enemies.length) return roadGoal(g)
  if (g.enemies.length) {
    const closest = g.enemies.reduce((a, b) =>
      near(p, a, Math.hypot(p.x - b.x, (p.y - b.y) * 1.55)) ? a : b,
    )
    return [
      closest.warden
        ? closest.shielded
          ? 'Break his shield with lightning'
          : 'Strike while his shield is down'
        : closest.boss
          ? closest.warning?.kind === 'line'
            ? 'Step aside or parry the cut'
            : 'Dodge or parry the blast'
          : 'Defeat the guards · ' + g.enemies.length + ' left',
      closest,
    ]
  }
  if (g.woods) {
    switch (g.stage) {
      case 'trail':
        return ['Follow the hoofprints', shrine]
      case 'shrine':
        return ['Read the oath at the shrine', shrine]
      case 'awakened':
        return ['Face Varric at the old court', court]
      case 'fallen':
        return ['Hear Varric out', g.varric]
      case 'complete':
        return ['Signet recovered · Return west', entrance]
    }
  }
  if (g.road === 'captain') return ['Defeat the watch captain', { x: 1110, y: 6 }]
  if (g.wave !== 3)
    return ['Cross the eastern bridge', p.x < 335 ? { x: 365, y: 49 } : { x: 651, y: -95 }]
  if (!g.finished) return ['Read the sealed orders', orders]
  if (g.woodsStage === 'complete') return ['Take the coast road to Ironhold', COAST_ROAD]
  return ['Enter Whispering Woods', arch]
}
