import { woodsStyles, chime } from './music.js'
/*
 * Ashen Crown procedural sound engine.
 * Every sound is synthesized with the Web Audio API. No audio files are loaded.
 */

const MIN_GAIN = 0.0001
const LOOKAHEAD_S = 0.6
const TICK_MS = 100
const MAX_VOICES = 24

const SFX_COOLDOWN_S = {
  slash: 0.07,
  spark: 0.05,
  hurt: 0.15,
  dash: 0.2,
  parry: 0.12,
  thunder: 2.0,
  bolt: 0.25,
  storm: 6.0,
  death: 1.0,
  respawn: 0.8,
  wave: 0.4,
  clear: 1.0,
  quest: 0.4,
  click: 0.04,
}

const SFX_METHODS = {
  slash: '_sfxSlash',
  spark: '_sfxSpark',
  hurt: '_sfxHurt',
  dash: '_sfxDash',
  parry: '_sfxParry',
  thunder: '_sfxThunder',
  bolt: '_sfxBolt',
  storm: '_sfxStorm',
  death: '_sfxDeath',
  respawn: '_sfxRespawn',
  wave: '_sfxWave',
  clear: '_sfxClear',
  quest: '_sfxQuest',
  click: '_sfxClick',
}

const DORIAN_STEPS = [0, 2, 3, 5, 7, 9, 10]
const MELODY_ROOT_MIDI = 62
const MELODY_MIN_DEGREE = 0
const MELODY_MAX_DEGREE = 8
const BATTLE_BASS_PATTERN = [0, 0, 12, 0, 0, 12, 0, 7]

const STYLES = {
  calm: {
    bpm: 68,
    chords: [
      { tones: [50, 57, 62, 65], bass: 38 }, // Dm
      { tones: [46, 53, 58, 62], bass: 34 }, // Bb
      { tones: [53, 57, 60, 65], bass: 41 }, // F
      { tones: [48, 55, 60, 64], bass: 36 }, // C
    ],
    padLevel: 0.07,
    padCutoff: 900,
    melodyLevel: 0.2,
    phrases: [
      '10101000',
      '10010100',
      '10100010',
      '00101000',
      '11001010',
      '10001001',
      '01010100',
      '10101010',
    ],
    cadences: ['10000000', '10100000', '00100000'],
    drums: false,
    birds: true,
  },
  battle: {
    bpm: 100,
    chords: [
      { tones: [50, 57, 62, 65], bass: 38 }, // Dm
      { tones: [55, 58, 62, 67], bass: 43 }, // Gm
      { tones: [46, 53, 58, 62], bass: 34 }, // Bb
      { tones: [45, 52, 57, 61], bass: 33 }, // A
    ],
    padLevel: 0.085,
    padCutoff: 1400,
    melodyLevel: 0.26,
    phrases: ['11011010', '10101110', '11101010', '10111010', '11011011'],
    cadences: ['11100000', '10101000'],
    drums: true,
    birds: false,
  },
}

function midiToHz(midi) {
  return 440 * Math.pow(2, (midi - 69) / 12)
}

function melodyMidi(degree) {
  const octave = Math.floor(degree / 7)
  const step = ((degree % 7) + 7) % 7
  return MELODY_ROOT_MIDI + DORIAN_STEPS[step] + 12 * octave
}

export class Soundtrack {
  constructor() {
    this._ctx = null
    this._master = null
    this._musicBus = null
    this._sfxBus = null
    this._noiseBuf = null
    this._brownBuf = null
    this._timer = null
    this._muted = false
    this._battle = false
    this._bar = 0
    this._deg = 4
    this._nextBarTime = 0
    this._nextBirdBar = 2
    this._voiceEnds = []
    this._lastPlay = {}
  }

  start() {
    if (this._ctx) {
      this._resume()
      return
    }
    const AudioCtor =
      (typeof AudioContext !== 'undefined' && AudioContext) ||
      (typeof webkitAudioContext !== 'undefined' && webkitAudioContext)
    if (!AudioCtor) return

    let ctx
    try {
      ctx = new AudioCtor()
    } catch (err) {
      return
    }
    this._ctx = ctx

    const master = ctx.createGain()
    master.gain.value = this._muted ? 0 : 1
    const comp = ctx.createDynamicsCompressor()
    comp.threshold.value = -14
    comp.knee.value = 12
    comp.ratio.value = 4
    comp.attack.value = 0.005
    comp.release.value = 0.25
    master.connect(comp)
    comp.connect(ctx.destination)
    this._master = master

    this._musicBus = this._g(0.5)
    this._musicBus.connect(master)
    this._sfxBus = this._g(0.9)
    this._sfxBus.connect(master)

    this._noiseBuf = this._makeBuffer(2, false)
    this._brownBuf = this._makeBuffer(4, true)
    this._startWater()

    this._nextBarTime = ctx.currentTime + 0.1
    this._timer = setInterval(() => this._tick(), TICK_MS)
    this._tick()
    this._resume()
  }

  mute(on) {
    this._muted = !!on
    if (this._master) {
      this._master.gain.setTargetAtTime(this._muted ? 0 : 1, this._ctx.currentTime, 0.05)
    }
  }

  battle(on) {
    this._battle = !!on
  }

  play(type) {
    if (type === 'bell' && this._ctx && !this._muted) {
      const t = this._ctx.currentTime + 0.02
      for (const [frequency, level] of [
        [220, 0.3],
        [440, 0.18],
        [593, 0.1],
        [818, 0.06],
        [1060, 0.05],
      ]) {
        const partial = this._osc('sine', frequency),
          gain = this._g(0.0001)
        this._env(gain, t, level, 0.012, 3.5)
        partial.connect(gain)
        gain.connect(this._sfxBus)
        this._fire([partial], [partial, gain], t, t + 3.55)
      }
      return
    }

    if (type === 'oath' && this._ctx && !this._muted) return chime(this, this._ctx.currentTime + 0.02)
    if (!this._ctx || this._muted) return
    if (!Object.prototype.hasOwnProperty.call(SFX_METHODS, type)) return

    const now = this._ctx.currentTime
    const last = this._lastPlay[type]
    if (last !== undefined && now - last < SFX_COOLDOWN_S[type]) return

    this._voiceEnds = this._voiceEnds.filter((end) => end > now)
    if (this._voiceEnds.length >= MAX_VOICES) return

    this._lastPlay[type] = now
    const duration = this[SFX_METHODS[type]](now + 0.005)
    this._voiceEnds.push(now + duration)
  }

  // Scheduling and music

  _tick() {
    const ctx = this._ctx
    if (!ctx) return
    const now = ctx.currentTime
    if (this._nextBarTime < now + 0.02) {
      this._nextBarTime = now + 0.05
    }
    while (this._nextBarTime < now + LOOKAHEAD_S) {
      this._nextBarTime += this._scheduleBar(this._nextBarTime)
    }
  }

  _scheduleBar(t) {
    const style = this.woods
      ? this._battle
        ? woodsStyles.duel
        : woodsStyles.woods
      : this._battle
        ? STYLES.battle
        : STYLES.calm
    const beat = 60 / style.bpm
    const barLen = beat * 4
    const idx = this._bar
    const chord = style.chords[Math.floor(idx / 2) % style.chords.length]
    const bus = this._musicBus

    if (idx % 2 === 0) {
      this._pad(chord.tones, t, barLen * 2, style.padLevel, style.padCutoff)
    }

    if (style.drums) {
      for (let i = 0; i < 8; i++) {
        this._pluck(midiToHz(chord.bass + BATTLE_BASS_PATTERN[i]), t + (i * beat) / 2, 0.08, 0.3, bus)
      }
      this._kick(t)
      this._kick(t + beat * 2)
      for (let i = 0; i < 8; i++) {
        this._hat(t + (i * beat) / 2, i % 2 ? 0.012 : 0.02)
      }
    } else {
      this._pluck(midiToHz(chord.bass), t, 0.1, 1.6, bus)
      this._pluck(midiToHz(chord.bass), t + beat * 2, 0.08, 1.4, bus)
    }

    this._melodyBar(t, beat, chord, style, idx)

    if (style.birds && idx >= this._nextBirdBar) {
      this._bird(t + Math.random() * barLen * 0.5)
      this._nextBirdBar = idx + 4 + Math.floor(Math.random() * 6)
    }

    this._bar++
    return barLen
  }

  _melodyBar(t, beat, chord, style, bar) {
    const slot = beat / 2
    const phraseEnd = bar % 4 === 3
    const pool = phraseEnd && Math.random() < 0.5 ? style.cadences : style.phrases
    const tpl = pool[Math.floor(Math.random() * pool.length)]
    const pull = phraseEnd && this._deg > 2 ? -1 : 0

    for (let i = 0; i < tpl.length; i++) {
      if (tpl[i] !== '1') continue
      let len = 1
      while (i + len < tpl.length && tpl[i + len] !== '1' && len < 3) len++

      const strong = i === 0 || i === 4
      const degree = this._pickDegree(chord, strong, pull)
      const when = Math.max(t, t + i * slot + (Math.random() - 0.5) * 0.016)
      const vel = style.melodyLevel * (strong ? 1 : 0.75) * (0.85 + Math.random() * 0.3)
      const ring = Math.min(2.4, 0.8 + len * slot * 1.5)
      this._pluck(midiToHz(melodyMidi(degree)), when, vel, ring, this._musicBus)
    }
  }

  _pickDegree(chord, strong, pull) {
    const steps = [-2, -1, -1, 0, 1, 1, 2]
    let degree = this._deg + steps[Math.floor(Math.random() * steps.length)] + pull
    degree = Math.max(MELODY_MIN_DEGREE, Math.min(MELODY_MAX_DEGREE, degree))

    if (strong) {
      const pitchClasses = chord.tones.map((m) => m % 12)
      for (const offset of [0, 1, -1, 2, -2]) {
        const candidate = degree + offset
        if (candidate < MELODY_MIN_DEGREE || candidate > MELODY_MAX_DEGREE) continue
        if (pitchClasses.indexOf(melodyMidi(candidate) % 12) !== -1) {
          degree = candidate
          break
        }
      }
    }

    this._deg = degree
    return degree
  }

  _startWater() {
    const flow = this._ctx.createBufferSource()
    flow.buffer = this._brownBuf
    flow.loop = true

    const bp = this._bq('bandpass', 850, 0.8)
    const sweepLfo = this._osc('sine', 0.09)
    const sweepDepth = this._g(260)
    sweepLfo.connect(sweepDepth)
    sweepDepth.connect(bp.frequency)

    const level = this._g(0.07)
    const swellLfo = this._osc('sine', 0.31)
    const swellDepth = this._g(0.025)
    swellLfo.connect(swellDepth)
    swellDepth.connect(level.gain)

    flow.connect(bp)
    bp.connect(level)
    level.connect(this._musicBus)

    flow.start()
    sweepLfo.start()
    swellLfo.start()
  }

  _pad(midis, t, dur, level, cutoff) {
    const lp = this._bq('lowpass', cutoff, 0.7)
    const amp = this._g(MIN_GAIN)

    const lfo = this._osc('sine', 0.17)
    const lfoDepth = this._g(cutoff * 0.25)
    lfo.connect(lfoDepth)
    lfoDepth.connect(lp.frequency)

    const sources = [lfo]
    const nodes = [lfo, lfoDepth, lp, amp]
    const voiceGain = 0.5 / midis.length

    for (const midi of midis) {
      for (const cents of [-7, 6]) {
        const saw = this._osc('sawtooth', midiToHz(midi))
        saw.detune.value = cents
        const g = this._g(voiceGain)
        saw.connect(g)
        g.connect(lp)
        sources.push(saw)
        nodes.push(saw, g)
      }
    }

    lp.connect(amp)
    amp.connect(this._musicBus)

    const attackEnd = t + 1.2
    const releaseStart = Math.max(attackEnd + 0.05, t + dur - 0.6)
    const end = t + dur + 1.0
    const p = amp.gain
    p.setValueAtTime(MIN_GAIN, t)
    p.exponentialRampToValueAtTime(level, attackEnd)
    p.setValueAtTime(level, releaseStart)
    p.exponentialRampToValueAtTime(MIN_GAIN, end)

    this._fire(sources, nodes, t, end + 0.05)
  }

  _pluck(freq, t, vel, dur, bus) {
    const end = t + dur

    const body = this._osc('triangle', freq)
    const partial = this._osc('sine', freq * 2)
    const partialG = this._g(0.2)
    const tone = this._g(MIN_GAIN)
    this._env(tone, t, vel, 0.008, dur)

    const lp = this._bq('lowpass', Math.min(7000, freq * 8), 0.5)
    this._sweep(lp.frequency, t, Math.min(7000, freq * 8), freq * 2.2, dur * 0.7)

    body.connect(tone)
    partial.connect(partialG)
    partialG.connect(tone)
    tone.connect(lp)
    lp.connect(bus)

    const click = this._noise(false)
    const clickBp = this._bq('bandpass', freq * 3, 1.2)
    const clickG = this._g(MIN_GAIN)
    this._env(clickG, t, vel * 0.6, 0.002, 0.03)
    click.connect(clickBp)
    clickBp.connect(clickG)
    clickG.connect(bus)

    this._fire(
      [body, partial, click],
      [body, partial, partialG, tone, lp, click, clickBp, clickG],
      t,
      end + 0.03,
    )
  }

  _kick(t) {
    const body = this._osc('sine', 115)
    this._sweep(body.frequency, t, 115, 42, 0.22)
    const bg = this._g(MIN_GAIN)
    this._env(bg, t, 0.25, 0.002, 0.3)
    body.connect(bg)
    bg.connect(this._musicBus)
    this._fire([body], [body, bg], t, t + 0.33)

    const thud = this._noise(false)
    const lp = this._bq('lowpass', 320, 0.7)
    const tg = this._g(MIN_GAIN)
    this._env(tg, t, 0.12, 0.002, 0.05)
    thud.connect(lp)
    lp.connect(tg)
    tg.connect(this._musicBus)
    this._fire([thud], [thud, lp, tg], t, t + 0.07)
  }

  _hat(t, level) {
    const src = this._noise(false)
    const hp = this._bq('highpass', 7000, 0.8)
    const g = this._g(MIN_GAIN)
    this._env(g, t, level, 0.001, 0.03)
    src.connect(hp)
    hp.connect(g)
    g.connect(this._musicBus)
    this._fire([src], [src, hp, g], t, t + 0.04)
  }

  _bird(t) {
    const calls = 2 + Math.floor(Math.random() * 3)
    const base = 2000 + Math.random() * 1600
    let when = t

    for (let i = 0; i < calls; i++) {
      const d = 0.09 + Math.random() * 0.06
      const f0 = base * (0.95 + Math.random() * 0.1)

      const o = this._osc('sine', f0)
      o.frequency.setValueAtTime(f0, when)
      o.frequency.exponentialRampToValueAtTime(f0 * 1.2, when + d * 0.4)
      o.frequency.exponentialRampToValueAtTime(f0 * 1.05, when + d)

      const vib = this._osc('sine', 30)
      const vibG = this._g(f0 * 0.02)
      vib.connect(vibG)
      vibG.connect(o.frequency)

      const g = this._g(MIN_GAIN)
      this._env(g, when, 0.03, 0.015, d + 0.03)
      o.connect(g)
      g.connect(this._musicBus)

      this._fire([o, vib], [o, vib, vibG, g], when, when + d + 0.06)
      when += d + 0.1 + Math.random() * 0.12
    }
  }

  // Sound effects. Each returns its approximate audible duration in seconds.

  _sfxSlash(t) {
    const hiss = this._noise(false)
    const bp = this._bq('bandpass', 3400, 1.3)
    this._sweep(bp.frequency, t, 3400, 700, 0.14)
    const amp = this._g(MIN_GAIN)
    this._env(amp, t, 0.5, 0.002, 0.2)
    hiss.connect(bp)
    bp.connect(amp)
    amp.connect(this._sfxBus)
    this._fire([hiss], [hiss, bp, amp], t, t + 0.23)

    const body = this._osc('sine', 150)
    this._sweep(body.frequency, t, 150, 55, 0.12)
    const bodyG = this._g(MIN_GAIN)
    this._env(bodyG, t, 0.35, 0.001, 0.14)
    body.connect(bodyG)
    bodyG.connect(this._sfxBus)
    this._fire([body], [body, bodyG], t, t + 0.17)
    return 0.23
  }

  _sfxSpark(t) {
    const src = this._noise(false)
    const hp = this._bq('highpass', 4500, 0.7)
    const g = this._g(MIN_GAIN)
    this._gate(g.gain, t, 3, 0.02, 0.014, 0.5, MIN_GAIN)
    src.connect(hp)
    hp.connect(g)
    g.connect(this._sfxBus)
    this._fire([src], [src, hp, g], t, t + 0.07)
    return 0.08
  }

  _sfxHurt(t) {
    const thump = this._osc('sine', 190)
    this._sweep(thump.frequency, t, 190, 50, 0.18)
    const tg = this._g(MIN_GAIN)
    this._env(tg, t, 0.7, 0.002, 0.22)
    thump.connect(tg)
    tg.connect(this._sfxBus)
    this._fire([thump], [thump, tg], t, t + 0.25)

    const crunch = this._noise(false)
    const lp = this._bq('lowpass', 900, 0.8)
    const cg = this._g(MIN_GAIN)
    this._env(cg, t, 0.3, 0.002, 0.12)
    crunch.connect(lp)
    lp.connect(cg)
    cg.connect(this._sfxBus)
    this._fire([crunch], [crunch, lp, cg], t, t + 0.15)
    return 0.25
  }

  _sfxDash(t) {
    const air = this._noise(false)
    const bp = this._bq('bandpass', 400, 1.1)
    this._sweep(bp.frequency, t, 400, 2600, 0.26)
    const g = this._g(MIN_GAIN)
    this._env(g, t, 0.35, 0.06, 0.3)
    air.connect(bp)
    bp.connect(g)
    g.connect(this._sfxBus)
    this._fire([air], [air, bp, g], t, t + 0.33)
    return 0.33
  }

  _sfxParry(t) {
    const ring = this._noise(false)
    const bp = this._bq('bandpass', 3200, 4)
    const rg = this._g(MIN_GAIN)
    this._env(rg, t, 0.4, 0.002, 0.16)
    ring.connect(bp)
    bp.connect(rg)
    rg.connect(this._sfxBus)
    this._fire([ring], [ring, bp, rg], t, t + 0.19)

    const edge = this._noise(false)
    const hp = this._bq('highpass', 5400, 1.5)
    const eg = this._g(MIN_GAIN)
    this._env(eg, t, 0.25, 0.001, 0.05)
    edge.connect(hp)
    hp.connect(eg)
    eg.connect(this._sfxBus)
    this._fire([edge], [edge, hp, eg], t, t + 0.07)

    const hit = this._osc('triangle', 620)
    this._sweep(hit.frequency, t, 620, 380, 0.05)
    const hg = this._g(MIN_GAIN)
    this._env(hg, t, 0.3, 0.002, 0.06)
    hit.connect(hg)
    hg.connect(this._sfxBus)
    this._fire([hit], [hit, hg], t, t + 0.08)
    return 0.2
  }

  _sfxThunder(t) {
    const crack = this._noise(false)
    const crackHp = this._bq('highpass', 900, 0.7)
    const crackG = this._g(MIN_GAIN)
    this._env(crackG, t, 0.7, 0.002, 0.18)
    crack.connect(crackHp)
    crackHp.connect(crackG)
    crackG.connect(this._sfxBus)
    this._fire([crack], [crack, crackHp, crackG], t, t + 0.2)

    const r0 = t + 0.04
    const rumble = this._noise(true)
    const lp = this._bq('lowpass', 520, 0.9)
    this._sweep(lp.frequency, r0, 520, 90, 2.4)
    const rg = this._g(MIN_GAIN)
    this._env(rg, r0, 0.9, 0.12, 2.6)
    rumble.connect(lp)
    lp.connect(rg)
    rg.connect(this._sfxBus)

    const sub = this._osc('sine', 52)
    this._sweep(sub.frequency, r0, 52, 30, 2.4)
    const sg = this._g(MIN_GAIN)
    this._env(sg, r0, 0.6, 0.15, 2.6)
    sub.connect(sg)
    sg.connect(this._sfxBus)

    this._fire([rumble, sub], [rumble, lp, rg, sub, sg], r0, r0 + 2.7)
    return 2.8
  }

  _sfxBolt(t) {
    const src = this._noise(false)
    const bp = this._bq('bandpass', 4200, 2.2)
    this._sweep(bp.frequency, t, 4200, 900, 0.2)
    const g = this._g(MIN_GAIN)
    this._gate(g.gain, t, 4, 0.05, 0.04, 0.7, MIN_GAIN)
    src.connect(bp)
    bp.connect(g)
    g.connect(this._sfxBus)
    this._fire([src], [src, bp, g], t, t + 0.2)
    return 0.22
  }

  _sfxStorm(t) {
    const dur = 5.5

    const wind = this._noise(true)
    const lp = this._bq('lowpass', 480, 0.8)
    const gustLfo = this._osc('sine', 0.13)
    const gustDepth = this._g(260)
    gustLfo.connect(gustDepth)
    gustDepth.connect(lp.frequency)
    const wg = this._g(MIN_GAIN)
    this._env(wg, t, 0.28, 1.5, dur)
    wind.connect(lp)
    lp.connect(wg)
    wg.connect(this._sfxBus)

    const rain = this._noise(true)
    const hp = this._bq('highpass', 3800, 0.6)
    const rg = this._g(MIN_GAIN)
    this._env(rg, t, 0.05, 1.0, dur)
    rain.connect(hp)
    hp.connect(rg)
    rg.connect(this._sfxBus)

    this._fire(
      [wind, gustLfo, rain],
      [wind, lp, gustDepth, gustLfo, wg, rain, hp, rg],
      t,
      t + dur + 0.05,
    )
    return dur + 0.05
  }

  _sfxDeath(t) {
    const dur = 1.8

    const body = this._osc('triangle', 165)
    this._sweep(body.frequency, t, 165, 41, 1.5)
    const lp = this._bq('lowpass', 900, 1.0)
    this._sweep(lp.frequency, t, 900, 180, 1.5)
    const bg = this._g(MIN_GAIN)
    this._env(bg, t, 0.4, 0.03, dur)
    body.connect(lp)
    lp.connect(bg)
    bg.connect(this._sfxBus)
    this._fire([body], [body, lp, bg], t, t + dur + 0.03)

    const breath = this._noise(false)
    const blp = this._bq('lowpass', 420, 0.7)
    this._sweep(blp.frequency, t, 420, 110, 1.6)
    const ng = this._g(MIN_GAIN)
    this._env(ng, t, 0.22, 0.08, 1.6)
    breath.connect(blp)
    blp.connect(ng)
    ng.connect(this._sfxBus)
    this._fire([breath], [breath, blp, ng], t, t + 1.65)
    return dur + 0.03
  }

  _sfxRespawn(t) {
    const dur = 1.0
    const air = this._noise(false)
    const bp = this._bq('bandpass', 300, 1.2)
    this._sweep(bp.frequency, t, 300, 2200, 0.9)
    const g = this._g(MIN_GAIN)
    this._env(g, t, 0.22, 0.25, dur)
    air.connect(bp)
    bp.connect(g)
    g.connect(this._sfxBus)
    this._fire([air], [air, bp, g], t, t + dur + 0.03)

    const notes = [62, 69, 74]
    for (let i = 0; i < notes.length; i++) {
      this._pluck(midiToHz(notes[i]), t + 0.06 + i * 0.14, 0.2, 1.8, this._sfxBus)
    }
    return dur + 0.03
  }

  _sfxWave(t) {
    const dur = 1.4
    const swell = this._noise(false)
    const bp = this._bq('bandpass', 380, 0.9)
    this._sweep(bp.frequency, t, 380, 1150, 1.2)
    const sg = this._g(MIN_GAIN)
    this._env(sg, t, 0.38, 0.4, dur)
    swell.connect(bp)
    bp.connect(sg)
    sg.connect(this._sfxBus)
    this._fire([swell], [swell, bp, sg], t, t + dur + 0.03)

    const foam = this._noise(false)
    const hp = this._bq('highpass', 2400, 0.7)
    const fg = this._g(MIN_GAIN)
    this._env(fg, t + 0.3, 0.08, 0.4, 1.0)
    foam.connect(hp)
    hp.connect(fg)
    fg.connect(this._sfxBus)
    this._fire([foam], [foam, hp, fg], t + 0.3, t + 1.33)
    return dur + 0.03
  }

  _sfxClear(t) {
    this._pad([62, 69, 74], t, 3.2, 0.05, 1200)
    const notes = [62, 69, 74, 77]
    for (let i = 0; i < notes.length; i++) {
      this._pluck(midiToHz(notes[i]), t + 0.02 + i * 0.12, 0.24, 2.4, this._sfxBus)
    }
    return 4.2
  }

  _sfxQuest(t) {
    this._pluck(midiToHz(69), t, 0.24, 1.6, this._sfxBus)
    this._pluck(midiToHz(74), t + 0.16, 0.22, 2.0, this._sfxBus)
    return 2.2
  }

  _sfxClick(t) {
    const src = this._noise(false)
    const bp = this._bq('bandpass', 2600, 2.5)
    const g = this._g(MIN_GAIN)
    this._env(g, t, 0.35, 0.001, 0.035)
    src.connect(bp)
    bp.connect(g)
    g.connect(this._sfxBus)
    this._fire([src], [src, bp, g], t, t + 0.045)
    return 0.05
  }

  // Helpers

  _resume() {
    if (this._ctx && this._ctx.state === 'suspended') {
      const p = this._ctx.resume()
      if (p && typeof p.catch === 'function') p.catch(() => {})
    }
  }

  _makeBuffer(seconds, brown) {
    const sr = this._ctx.sampleRate
    const len = Math.floor(sr * seconds)
    const buf = this._ctx.createBuffer(1, len, sr)
    const out = buf.getChannelData(0)

    if (!brown) {
      for (let i = 0; i < len; i++) out[i] = Math.random() * 2 - 1
      return buf
    }

    // Brown noise is a random walk, so the loop seam is crossfaded to avoid a click.
    const fade = Math.floor(sr * 0.2)
    const raw = new Float32Array(len + fade)
    let last = 0
    for (let i = 0; i < raw.length; i++) {
      last = (last + 0.02 * (Math.random() * 2 - 1)) / 1.02
      raw[i] = last * 3.5
    }
    for (let i = 0; i < len; i++) {
      out[i] = i < fade ? raw[i] * (i / fade) + raw[len + i] * (1 - i / fade) : raw[i]
    }
    return buf
  }

  _g(value) {
    const node = this._ctx.createGain()
    node.gain.value = value
    return node
  }

  _bq(type, freq, q) {
    const node = this._ctx.createBiquadFilter()
    node.type = type
    node.frequency.value = freq
    node.Q.value = q
    return node
  }

  _osc(type, freq) {
    const node = this._ctx.createOscillator()
    node.type = type
    node.frequency.value = freq
    return node
  }

  _noise(loop) {
    const node = this._ctx.createBufferSource()
    node.buffer = this._noiseBuf
    node.loop = !!loop
    return node
  }

  _env(gainNode, t0, peak, attack, dur) {
    const p = gainNode.gain
    p.setValueAtTime(MIN_GAIN, t0)
    p.exponentialRampToValueAtTime(peak, t0 + attack)
    p.exponentialRampToValueAtTime(MIN_GAIN, t0 + dur)
  }

  _sweep(param, t0, from, to, dur) {
    param.setValueAtTime(from, t0)
    param.exponentialRampToValueAtTime(to, t0 + dur)
  }

  _gate(param, t, count, spacing, width, peak, floor) {
    for (let k = 0; k < count; k++) {
      const b = t + k * spacing
      param.setValueAtTime(floor, b)
      param.exponentialRampToValueAtTime(peak, b + width * 0.15)
      param.exponentialRampToValueAtTime(floor, b + width)
    }
  }

  // Starts sources at `start`, stops them at `end`, and disconnects every node
  // once all sources have ended so finished voices can be garbage collected.
  _fire(sources, nodes, start, end) {
    let pending = sources.length
    const release = () => {
      pending -= 1
      if (pending > 0) return
      for (const node of nodes) node.disconnect()
    }
    for (const source of sources) {
      source.onended = release
      source.start(start)
      source.stop(end)
    }
  }
}
