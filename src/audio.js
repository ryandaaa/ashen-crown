import { woodsStyles, chime } from './music.js'
/*
 * Ashen Crown sound engine.
 * Plays optional recorded MP3s from audio/bgm/ and audio/sfx/ when present,
 * and falls back silently to the synthesized Web Audio soundtrack and effects.
 */

const MIN_GAIN = 0.0001
const LOOKAHEAD_S = 0.6
const TICK_MS = 50
const MAX_VOICES = 24
const MUSIC_BUS_LEVEL = 0.5
const SFX_BUS_LEVEL = 0.9
const SFX_POOL_SIZE = 4
export const CROSSFADE_S = 1.5
export const BGM_BASE_PATH = 'audio/bgm/'
export const SFX_BASE_PATH = 'audio/sfx/'

export const BGM_TRACKS = {
  title: 'bgm_title',
  emberfall: 'bgm_emberfall',
  battle: 'bgm_battle',
  woods: 'bgm_woods',
  varric: 'bgm_varric',
  ironhold: 'bgm_ironhold',
  ironholdBattle: 'bgm_ironhold_battle',
  lockkeeper: 'bgm_lockkeeper',
  alarm: 'bgm_alarm',
  boat: 'bgm_boat',
  bread: 'bgm_bread',
}

export const SFX_FILES = {
  slash: 'sfx_slash',
  spark: 'sfx_hit',
  hurt: 'sfx_hurt',
  dash: 'sfx_dash',
  parry: 'sfx_parry',
  thunder: 'sfx_thunder',
  bolt: 'sfx_bolt',
  storm: 'sfx_storm',
  death: 'sfx_death',
  respawn: 'sfx_respawn',
  wave: 'sfx_wave',
  clear: 'sfx_clear',
  quest: 'sfx_quest',
  click: 'sfx_click',
  bell: 'sfx_bell',
  oath: 'sfx_oath',
  chain: 'sfx_chain',
  splash: 'sfx_splash',
  net: 'sfx_net',
  crossbow: 'sfx_crossbow',
  rod: 'sfx_rod',
  winch: 'sfx_winch',
}

export const SFX_ALIASES = {
  hit: 'spark',
  chainCut: 'chain',
  platformDrop: 'splash',
  tideRise: 'splash',
  crossbowShot: 'crossbow',
  rodAbsorb: 'rod',
  winchProgress: 'winch',
}

export function resolveSfxKey(type) {
  if (!type) return null
  if (Object.prototype.hasOwnProperty.call(SFX_ALIASES, type)) return SFX_ALIASES[type]
  if (Object.prototype.hasOwnProperty.call(SFX_FILES, type)) return type
  return null
}

export function bgmUrl(name, base = BGM_BASE_PATH) {
  return `${base}${name}.mp3`
}

export function sfxUrl(name, base = SFX_BASE_PATH) {
  return `${base}${name}.mp3`
}

export function selectBgmTrack(state = {}) {
  if (state.titleCard || state.stage === 'boat') return BGM_TRACKS.boat
  if (state.title || state.menu) return BGM_TRACKS.title
  if (state.interlude || state.area === 'bread' || state.area === 'interlude') {
    return BGM_TRACKS.bread
  }
  if (state.area === 'ironhold') {
    if (state.boss === 'lockkeeper' || state.lockkeeper) return BGM_TRACKS.lockkeeper
    if (state.stage === 'run' || state.alarm) return BGM_TRACKS.alarm
    if (state.battle) return BGM_TRACKS.ironholdBattle
    return BGM_TRACKS.ironhold
  }
  if (state.area === 'woods' || state.woods) {
    if (state.boss === 'varric' || state.varric || state.stage === 'duel') {
      return BGM_TRACKS.varric
    }
    if (state.battle) return BGM_TRACKS.battle
    return BGM_TRACKS.woods
  }
  if (state.battle) return BGM_TRACKS.battle
  return BGM_TRACKS.emberfall
}

export function chooseAudioSource(status) {
  return status === 'ready' ? 'recorded' : 'synth'
}

export function shouldUseMediaElement({
  protocol = '',
  fetchFailed = false,
  hasAudioElement = false,
} = {}) {
  if (!hasAudioElement) return false
  return protocol === 'file:' || !!fetchFailed
}

export function chooseRecordedBackend({
  protocol = '',
  hasFetch = true,
  fetchFailed = false,
  hasAudioElement = false,
} = {}) {
  if (shouldUseMediaElement({ protocol, fetchFailed, hasAudioElement })) return 'element'
  if (hasFetch && !fetchFailed) return 'webaudio'
  return 'synth'
}

export function computeMediaVolume({
  gain = 1,
  busLevel = MUSIC_BUS_LEVEL,
  muted = false,
} = {}) {
  if (muted) return 0
  return Math.max(0, Math.min(1, gain * busLevel))
}

export function evaluateMediaFade({
  startGain = 0,
  targetGain = 1,
  startTime = 0,
  now = 0,
  duration = CROSSFADE_S,
} = {}) {
  if (duration <= 0) return { gain: targetGain, done: true }
  const p = Math.max(0, Math.min(1, (now - startTime) / duration))
  if (p >= 1) return { gain: targetGain, done: true }
  const { inGain, outGain } = crossfadeGains(p)
  const ease = targetGain >= startGain ? inGain : 1 - outGain
  return { gain: startGain + (targetGain - startGain) * ease, done: false }
}

export function crossfadeGains(progress) {
  const p = Math.max(0, Math.min(1, progress))
  const angle = p * Math.PI * 0.5
  return {
    outGain: Math.cos(angle),
    inGain: Math.sin(angle),
  }
}

export function planCrossfade({ startTime = 0, duration = CROSSFADE_S } = {}) {
  const dur = Math.max(0, duration)
  const endTime = startTime + dur
  return {
    startTime,
    endTime,
    duration: dur,
    fadeOut: { from: 1, to: 0, startTime, endTime },
    fadeIn: { from: 0, to: 1, startTime, endTime },
  }
}

export function planLoopCrossfade({ duration, startTime = 0, overlap = CROSSFADE_S } = {}) {
  const total = Math.max(0, Number(duration) || 0)
  const fade = Math.min(Math.max(0, overlap), total * 0.4)
  const nextStartTime = startTime + Math.max(0.05, total - fade)
  return {
    startTime,
    overlap: fade,
    nextStartTime,
    fadeOutStart: nextStartTime,
    fadeOutEnd: startTime + total,
  }
}

function makeFadeCurve(direction, steps = 16) {
  const curve = new Float32Array(steps)
  for (let i = 0; i < steps; i++) {
    const p = steps === 1 ? 1 : i / (steps - 1)
    const { outGain, inGain } = crossfadeGains(p)
    curve[i] = direction === 'in' ? inGain : outGain
  }
  if (steps > 0) {
    curve[0] = direction === 'in' ? 0 : 1
    curve[steps - 1] = direction === 'in' ? 1 : 0
  }
  return curve
}

const FADE_IN_CURVE = makeFadeCurve('in')
const FADE_OUT_CURVE = makeFadeCurve('out')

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
  bell: 0.5,
  oath: 1.0,
  chain: 0.4,
  splash: 0.5,
  net: 0.35,
  crossbow: 0.18,
  rod: 0.25,
  winch: 1.2,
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
  bell: '_sfxBell',
  oath: '_sfxOath',
  chain: '_sfxChain',
  splash: '_sfxSplash',
  net: '_sfxNet',
  crossbow: '_sfxCrossbow',
  rod: '_sfxRod',
  winch: '_sfxWinch',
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
  constructor(options = {}) {
    this._ctx = null
    this._master = null
    this._musicBus = null
    this._synthBus = null
    this._recordedBus = null
    this._sfxBus = null
    this._noiseBuf = null
    this._brownBuf = null
    this._timer = null
    this._muted = false
    this._battle = false
    this._woods = false
    this._context = {}
    this._bar = 0
    this._deg = 4
    this._nextBarTime = 0
    this._nextBirdBar = 2
    this._voiceEnds = []
    this._lastPlay = {}
    this._bgmBase = options.bgmBase ?? BGM_BASE_PATH
    this._sfxBase = options.sfxBase ?? SFX_BASE_PATH
    this._fetch = options.fetch ?? (typeof fetch === 'function' ? fetch : null)
    this._protocol =
      options.protocol ?? (typeof location !== 'undefined' ? location.protocol : '')
    this._createAudio =
      options.createAudio ??
      (typeof Audio === 'function' ? (src) => new Audio(src) : null)
    this._clock = options.clock ?? (() => (this._ctx ? this._ctx.currentTime : performance.now() / 1000))
    this._bgmCache = new Map()
    this._sfxCache = new Map()
    this._currentTrack = null
    this._activeRecordedTrack = null
    this._activeLoop = null
    this._pendingLoop = null
    this._mediaActive = null
    this._mediaFadingOut = []
    this._activeSfxElements = new Set()
    this._synthMutedForBgm = false
  }

  get woods() {
    return this._woods
  }

  set woods(value) {
    this._woods = !!value
    this._updateMusicState()
  }

  start() {
    if (this._ctx) {
      this._resume()
      this._updateMusicState()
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

    this._musicBus = this._g(MUSIC_BUS_LEVEL)
    this._musicBus.connect(master)
    this._synthBus = this._g(1)
    this._synthBus.connect(this._musicBus)
    this._recordedBus = this._g(1)
    this._recordedBus.connect(this._musicBus)
    this._sfxBus = this._g(SFX_BUS_LEVEL)
    this._sfxBus.connect(master)

    this._noiseBuf = this._makeBuffer(2, false)
    this._brownBuf = this._makeBuffer(4, true)
    this._startWater()

    this._nextBarTime = ctx.currentTime + 0.1
    this._timer = setInterval(() => this._tick(), TICK_MS)
    this._updateMusicState()
    this._tick()
    this._resume()
  }

  mute(on) {
    this._muted = !!on
    if (this._master) {
      this._master.gain.setTargetAtTime(this._muted ? 0 : 1, this._ctx.currentTime, 0.05)
    }
    this._syncMediaVolumes()
  }

  battle(on) {
    this._battle = !!on
    this._updateMusicState()
  }

  setContext(patch = {}) {
    if ('battle' in patch) this._battle = !!patch.battle
    if ('woods' in patch) this._woods = !!patch.woods
    this._context = { ...this._context, ...patch }
    this._updateMusicState()
  }

  currentTrackName() {
    return selectBgmTrack({
      ...this._context,
      woods: this._woods,
      battle: this._battle,
    })
  }

  _updateMusicState() {
    const desired = this.currentTrackName()
    const changed = desired !== this._currentTrack
    this._currentTrack = desired
    if (!this._ctx) return

    const entry = this._ensureBgm(desired)
    const source = chooseAudioSource(entry.status)
    if (source === 'recorded' && entry.kind === 'buffer' && entry.buffer) {
      if (changed || this._activeRecordedTrack !== desired) {
        this._switchToRecorded(desired, entry.buffer)
      }
    } else if (source === 'recorded' && entry.kind === 'element' && entry.url) {
      if (changed || this._activeRecordedTrack !== desired) {
        this._switchToRecordedMedia(desired, entry)
      }
    } else if (changed || this._activeRecordedTrack) {
      this._switchToSynth()
    }
  }

  _ensureBgm(name) {
    let entry = this._bgmCache.get(name)
    if (entry) return entry
    const url = bgmUrl(name, this._bgmBase)
    entry = { status: 'loading', kind: null, buffer: null, url, element: null }
    this._bgmCache.set(name, entry)

    const backend = chooseRecordedBackend({
      protocol: this._protocol,
      hasFetch: !!this._fetch,
      fetchFailed: false,
      hasAudioElement: !!this._createAudio,
    })

    if (backend === 'element') {
      this._loadMediaBgm(name, entry)
      return entry
    }
    if (backend !== 'webaudio') {
      entry.status = 'missing'
      return entry
    }

    this._loadBuffer(url).then((result) => {
      if (result.ok) {
        entry.status = 'ready'
        entry.kind = 'buffer'
        entry.buffer = result.buffer
        if (this._ctx && this._currentTrack === name && this._activeRecordedTrack !== name) {
          this._switchToRecorded(name, result.buffer)
        }
      } else if (result.fetchFailed && this._createAudio) {
        this._loadMediaBgm(name, entry)
      } else {
        entry.status = 'missing'
      }
    })
    return entry
  }

  _ensureSfx(fileName) {
    let entry = this._sfxCache.get(fileName)
    if (entry) return entry
    const url = sfxUrl(fileName, this._sfxBase)
    entry = { status: 'loading', kind: null, buffer: null, url, pool: [] }
    this._sfxCache.set(fileName, entry)

    const backend = chooseRecordedBackend({
      protocol: this._protocol,
      hasFetch: !!this._fetch,
      fetchFailed: false,
      hasAudioElement: !!this._createAudio,
    })

    if (backend === 'element') {
      this._loadMediaSfx(fileName, entry)
      return entry
    }
    if (backend !== 'webaudio') {
      entry.status = 'missing'
      return entry
    }

    this._loadBuffer(url).then((result) => {
      if (result.ok) {
        entry.status = 'ready'
        entry.kind = 'buffer'
        entry.buffer = result.buffer
      } else if (result.fetchFailed && this._createAudio) {
        this._loadMediaSfx(fileName, entry)
      } else {
        entry.status = 'missing'
      }
    })
    return entry
  }

  async _loadBuffer(url) {
    if (!this._ctx || !this._fetch) return { ok: false, missing: true }
    let res
    try {
      res = await this._fetch(url)
    } catch {
      return { ok: false, fetchFailed: true }
    }
    if (!res || !res.ok) return { ok: false, missing: true }
    try {
      const bytes = await res.arrayBuffer()
      if (!bytes || !bytes.byteLength) return { ok: false, missing: true }
      const decoded = await this._ctx.decodeAudioData(bytes)
      return decoded ? { ok: true, buffer: decoded } : { ok: false, missing: true }
    } catch {
      return { ok: false, missing: true }
    }
  }

  _attachMediaListeners(el, events, handler) {
    for (const evt of events) {
      if (typeof el.addEventListener === 'function') {
        el.addEventListener(evt, handler, { once: true })
      }
    }
  }

  _mountMediaElement(el, role) {
    if (typeof document === 'undefined' || !document.body) return
    if (el && typeof el.setAttribute === 'function' && !el.isConnected) {
      el.setAttribute('data-ashen-audio', role)
      el.hidden = true
      document.body.appendChild(el)
    }
  }

  _unmountMediaElement(el) {
    if (el && typeof el.remove === 'function' && el.isConnected) {
      el.remove()
    }
  }

  _loadMediaBgm(name, entry) {
    if (!this._createAudio) {
      entry.status = 'missing'
      return
    }
    let el
    try {
      el = this._createAudio(entry.url)
    } catch {
      entry.status = 'missing'
      return
    }
    el.preload = 'auto'
    el.loop = false
    el.muted = this._muted
    el.volume = 0
    entry.element = el

    let settled = false
    const onReady = () => {
      if (settled) return
      settled = true
      entry.status = 'ready'
      entry.kind = 'element'
      if (this._ctx && this._currentTrack === name && this._activeRecordedTrack !== name) {
        this._switchToRecordedMedia(name, entry)
      }
    }
    const onError = () => {
      if (settled) return
      settled = true
      entry.status = 'missing'
      entry.element = null
      this._unmountMediaElement(el)
    }

    this._attachMediaListeners(el, ['canplay', 'loadeddata', 'canplaythrough'], onReady)
    this._attachMediaListeners(el, ['error'], onError)
    if (typeof el.load === 'function') {
      try {
        el.load()
      } catch {
        onError()
      }
    }
  }

  _loadMediaSfx(_fileName, entry) {
    if (!this._createAudio) {
      entry.status = 'missing'
      return
    }
    let el
    try {
      el = this._createAudio(entry.url)
    } catch {
      entry.status = 'missing'
      return
    }
    el.preload = 'auto'
    el.loop = false
    el.muted = this._muted
    el.volume = computeMediaVolume({ gain: 1, busLevel: SFX_BUS_LEVEL, muted: this._muted })
    entry.pool.push(el)

    let settled = false
    const onReady = () => {
      if (settled) return
      settled = true
      entry.status = 'ready'
      entry.kind = 'element'
    }
    const onError = () => {
      if (settled) return
      settled = true
      entry.status = 'missing'
      entry.pool = []
    }

    this._attachMediaListeners(el, ['canplay', 'loadeddata', 'canplaythrough'], onReady)
    this._attachMediaListeners(el, ['error'], onError)
    if (typeof el.load === 'function') {
      try {
        el.load()
      } catch {
        onError()
      }
    }
  }

  _startMediaBgmItem(name, url, preloadedEl, now, fadeIn) {
    let el = preloadedEl
    if (!el || (!el.paused && !el.ended)) {
      if (!this._createAudio) return null
      try {
        el = this._createAudio(url)
      } catch {
        return null
      }
    }
    el.preload = 'auto'
    el.loop = false
    el.muted = this._muted
    try {
      if (el.currentTime > 0) el.currentTime = 0
    } catch {}
    const startGain = fadeIn > 0 ? 0 : 1
    el.volume = computeMediaVolume({ gain: startGain, busLevel: MUSIC_BUS_LEVEL, muted: this._muted })
    this._mountMediaElement(el, 'bgm')

    const item = {
      name,
      url,
      el,
      gain: startGain,
      fade:
        fadeIn > 0
          ? { startGain: 0, targetGain: 1, startTime: now, duration: fadeIn }
          : null,
      loopStarted: false,
      ended: false,
    }

    if (typeof el.addEventListener === 'function') {
      el.addEventListener(
        'ended',
        () => {
          item.ended = true
          this._unmountMediaElement(el)
        },
        { once: true },
      )
    }

    if (typeof el.play === 'function') {
      const promise = el.play()
      if (promise && typeof promise.catch === 'function') {
        promise.catch((err) => {
          if (err && err.name === 'NotSupportedError') {
            const cached = this._bgmCache.get(name)
            if (cached) cached.status = 'missing'
            item.ended = true
            this._unmountMediaElement(el)
            if (this._currentTrack === name) this._switchToSynth()
          }
        })
      }
    }
    return item
  }

  _fadeOutMediaItem(item, now, duration) {
    if (!item || item.ended) return
    item.fade = {
      startGain: item.gain,
      targetGain: 0,
      startTime: now,
      duration,
    }
    this._mediaFadingOut.push(item)
  }

  _syncMediaVolumes() {
    if (this._mediaActive && this._mediaActive.el) {
      this._mediaActive.el.muted = this._muted
      this._mediaActive.el.volume = computeMediaVolume({
        gain: this._mediaActive.gain,
        busLevel: MUSIC_BUS_LEVEL,
        muted: this._muted,
      })
    }
    for (const item of this._mediaFadingOut) {
      if (!item.el) continue
      item.el.muted = this._muted
      item.el.volume = computeMediaVolume({
        gain: item.gain,
        busLevel: MUSIC_BUS_LEVEL,
        muted: this._muted,
      })
    }
    for (const el of this._activeSfxElements) {
      el.muted = this._muted
      el.volume = computeMediaVolume({
        gain: 1,
        busLevel: SFX_BUS_LEVEL,
        muted: this._muted,
      })
    }
  }

  _updateMediaElements(now) {
    if (this._mediaActive) {
      const item = this._mediaActive
      if (item.fade) {
        const res = evaluateMediaFade({ ...item.fade, now })
        item.gain = res.gain
        if (res.done) item.fade = null
      }
      if (item.el) {
        item.el.muted = this._muted
        item.el.volume = computeMediaVolume({
          gain: item.gain,
          busLevel: MUSIC_BUS_LEVEL,
          muted: this._muted,
        })
        const dur = Number.isFinite(item.el.duration) ? item.el.duration : 0
        if (!item.loopStarted && dur > 0 && this._activeRecordedTrack === item.name) {
          const plan = planLoopCrossfade({ duration: dur, startTime: 0, overlap: CROSSFADE_S })
          if (item.el.currentTime >= plan.nextStartTime) {
            item.loopStarted = true
            this._fadeOutMediaItem(item, now, plan.overlap)
            this._mediaActive = this._startMediaBgmItem(item.name, item.url, null, now, plan.overlap)
          }
        }
      }
      if (item.ended) {
        this._unmountMediaElement(item.el)
        if (this._mediaActive === item) this._mediaActive = null
      }
    }

    const stillFading = []
    for (const item of this._mediaFadingOut) {
      if (item.fade) {
        const res = evaluateMediaFade({ ...item.fade, now })
        item.gain = res.gain
        if (res.done) item.fade = null
      }
      if (item.el) {
        item.el.muted = this._muted
        item.el.volume = computeMediaVolume({
          gain: item.gain,
          busLevel: MUSIC_BUS_LEVEL,
          muted: this._muted,
        })
      }
      if (item.ended || (!item.fade && item.gain <= 0.001)) {
        try {
          item.el?.pause?.()
        } catch {}
        this._unmountMediaElement(item.el)
      } else {
        stillFading.push(item)
      }
    }
    this._mediaFadingOut = stillFading
  }

  _switchToRecordedMedia(name, entry) {
    const now = this._clock()
    if (this._pendingLoop) {
      this._stopLoopEntry(this._pendingLoop, now, CROSSFADE_S)
      this._pendingLoop = null
    }
    if (this._activeLoop) {
      this._stopLoopEntry(this._activeLoop, now, CROSSFADE_S)
      this._activeLoop = null
    }
    if (this._mediaActive) {
      this._fadeOutMediaItem(this._mediaActive, now, CROSSFADE_S)
      this._mediaActive = null
    }

    const next = this._startMediaBgmItem(name, entry.url, entry.element, now, CROSSFADE_S)
    entry.element = null
    if (!next) {
      entry.status = 'missing'
      this._switchToSynth()
      return
    }
    this._activeRecordedTrack = name
    this._mediaActive = next
    this._synthMutedForBgm = true
    if (this._synthBus) {
      this._rampGain(this._synthBus.gain, this._ctx.currentTime + 0.02, 0, CROSSFADE_S)
    }
  }

  _rampGain(gainParam, now, target, duration) {
    if (typeof gainParam.cancelScheduledValues === 'function') {
      gainParam.cancelScheduledValues(now)
    }
    const current = gainParam.value
    if (typeof gainParam.setValueAtTime === 'function') {
      gainParam.setValueAtTime(current, now)
    }
    if (duration <= 0) {
      if (typeof gainParam.setValueAtTime === 'function') gainParam.setValueAtTime(target, now)
      return
    }
    if (typeof gainParam.setValueCurveAtTime === 'function') {
      const curve = new Float32Array(FADE_IN_CURVE.length)
      for (let i = 0; i < curve.length; i++) {
        const p = i / (curve.length - 1)
        const ease = target > current ? crossfadeGains(p).inGain : 1 - crossfadeGains(p).outGain
        curve[i] = current + (target - current) * ease
      }
      curve[0] = current
      curve[curve.length - 1] = target
      gainParam.setValueCurveAtTime(curve, now, duration)
    } else if (typeof gainParam.linearRampToValueAtTime === 'function') {
      gainParam.linearRampToValueAtTime(target, now + duration)
    }
  }

  _stopLoopEntry(entry, now, fadeOut) {
    if (!entry) return
    const { source, gain } = entry
    try {
      if (typeof gain.gain.cancelScheduledValues === 'function') {
        gain.gain.cancelScheduledValues(now)
      }
      if (typeof gain.gain.setValueAtTime === 'function') {
        gain.gain.setValueAtTime(gain.gain.value, now)
      }
      if (fadeOut > 0 && typeof gain.gain.setValueCurveAtTime === 'function') {
        const start = gain.gain.value
        const curve = FADE_OUT_CURVE.map((v) => v * start)
        gain.gain.setValueCurveAtTime(curve, now, fadeOut)
      } else if (fadeOut > 0 && typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(0, now + fadeOut)
      }
      source.stop(now + Math.max(0.02, fadeOut + 0.05))
    } catch {
      // Source may already be stopped or ended.
    }
  }

  _startRecordedInstance(name, buffer, startTime, fadeIn) {
    const source = this._ctx.createBufferSource()
    source.buffer = buffer
    const gain = this._g(fadeIn > 0 ? 0 : 1)
    source.connect(gain)
    gain.connect(this._recordedBus)

    const plan = planLoopCrossfade({ duration: buffer.duration, startTime, overlap: CROSSFADE_S })
    const maxFadeIn = Math.max(0, plan.fadeOutStart - startTime)
    const effFadeIn = Math.min(fadeIn, maxFadeIn)
    if (effFadeIn > 0) {
      if (typeof gain.gain.setValueAtTime === 'function') gain.gain.setValueAtTime(0, startTime)
      if (typeof gain.gain.setValueCurveAtTime === 'function') {
        gain.gain.setValueCurveAtTime(FADE_IN_CURVE, startTime, effFadeIn)
      } else if (typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(1, startTime + effFadeIn)
      }
    }

    if (plan.overlap > 0 && plan.fadeOutEnd > plan.fadeOutStart) {
      if (typeof gain.gain.setValueAtTime === 'function') {
        gain.gain.setValueAtTime(1, plan.fadeOutStart)
      }
      if (typeof gain.gain.setValueCurveAtTime === 'function') {
        gain.gain.setValueCurveAtTime(FADE_OUT_CURVE, plan.fadeOutStart, plan.overlap)
      } else if (typeof gain.gain.linearRampToValueAtTime === 'function') {
        gain.gain.linearRampToValueAtTime(0, plan.fadeOutEnd)
      }
    }

    source.onended = () => {
      source.disconnect()
      gain.disconnect()
    }
    source.start(startTime)
    source.stop(plan.fadeOutEnd + 0.05)

    return { name, buffer, source, gain, plan }
  }

  _switchToRecorded(name, buffer) {
    const now = this._ctx.currentTime + 0.02
    const fade = planCrossfade({ startTime: now, duration: CROSSFADE_S })

    if (this._pendingLoop) {
      this._stopLoopEntry(this._pendingLoop, now, fade.duration)
      this._pendingLoop = null
    }
    if (this._activeLoop) {
      this._stopLoopEntry(this._activeLoop, now, fade.duration)
      this._activeLoop = null
    }
    if (this._mediaActive) {
      this._fadeOutMediaItem(this._mediaActive, this._clock(), fade.duration)
      this._mediaActive = null
    }

    this._activeRecordedTrack = name
    this._activeLoop = this._startRecordedInstance(name, buffer, fade.startTime, fade.duration)
    this._synthMutedForBgm = true
    this._rampGain(this._synthBus.gain, now, 0, fade.duration)
  }

  _switchToSynth() {
    const now = this._ctx.currentTime + 0.02
    const fade = planCrossfade({ startTime: now, duration: CROSSFADE_S })

    if (this._pendingLoop) {
      this._stopLoopEntry(this._pendingLoop, now, fade.duration)
      this._pendingLoop = null
    }
    if (this._activeLoop) {
      this._stopLoopEntry(this._activeLoop, now, fade.duration)
      this._activeLoop = null
    }
    if (this._mediaActive) {
      this._fadeOutMediaItem(this._mediaActive, this._clock(), fade.duration)
      this._mediaActive = null
    }

    this._activeRecordedTrack = null
    this._synthMutedForBgm = false
    this._rampGain(this._synthBus.gain, now, 1, fade.duration)
  }

  play(type) {
    if (!this._ctx || this._muted) return
    const key = resolveSfxKey(type)
    if (!key) return

    const now = this._ctx.currentTime
    const last = this._lastPlay[key]
    if (last !== undefined && now - last < SFX_COOLDOWN_S[key]) return

    this._voiceEnds = this._voiceEnds.filter((end) => end > now)
    if (this._voiceEnds.length >= MAX_VOICES) return

    this._lastPlay[key] = now

    const fileName = SFX_FILES[key]
    const entry = this._ensureSfx(fileName)
    if (chooseAudioSource(entry.status) === 'recorded' && entry.kind === 'buffer' && entry.buffer) {
      const start = now + 0.005
      const src = this._ctx.createBufferSource()
      src.buffer = entry.buffer
      src.connect(this._sfxBus)
      src.onended = () => src.disconnect()
      src.start(start)
      this._voiceEnds.push(now + Math.max(0.05, entry.buffer.duration))
      return
    }
    if (chooseAudioSource(entry.status) === 'recorded' && entry.kind === 'element' && this._createAudio) {
      let el = entry.pool.find((item) => item.paused || item.ended)
      if (!el && entry.pool.length < SFX_POOL_SIZE) {
        try {
          el = this._createAudio(entry.url)
          el.preload = 'auto'
          el.loop = false
          entry.pool.push(el)
        } catch {
          el = null
        }
      }
      if (!el && entry.pool.length) el = entry.pool[0]
      if (el) {
        try {
          el.currentTime = 0
        } catch {}
        el.muted = this._muted
        el.volume = computeMediaVolume({ gain: 1, busLevel: SFX_BUS_LEVEL, muted: this._muted })
        this._activeSfxElements.add(el)
        if (typeof el.addEventListener === 'function') {
          el.addEventListener(
            'ended',
            () => this._activeSfxElements.delete(el),
            { once: true },
          )
        }
        const dur = Number.isFinite(el.duration) && el.duration > 0 ? el.duration : 0.4
        this._voiceEnds.push(now + Math.max(0.05, dur))
        if (typeof el.play === 'function') {
          const p = el.play()
          if (p && typeof p.catch === 'function') {
            p.catch((err) => {
              this._activeSfxElements.delete(el)
              if (err && err.name === 'NotSupportedError') {
                entry.status = 'missing'
                if (Object.prototype.hasOwnProperty.call(SFX_METHODS, key)) {
                  this[SFX_METHODS[key]](now + 0.005)
                }
              }
            })
          }
        }
        return
      }
    }

    if (!Object.prototype.hasOwnProperty.call(SFX_METHODS, key)) return
    const duration = this[SFX_METHODS[key]](now + 0.005)
    this._voiceEnds.push(now + (duration || 0.2))
  }

  // Scheduling and music

  _tick() {
    const ctx = this._ctx
    if (!ctx) return
    const now = ctx.currentTime

    this._updateMediaElements(this._clock())

    if (this._activeLoop && this._activeRecordedTrack) {
      const { name, buffer, plan } = this._activeLoop
      if (this._pendingLoop && now >= this._pendingLoop.plan.startTime) {
        this._activeLoop = this._pendingLoop
        this._pendingLoop = null
      } else if (!this._pendingLoop && plan.nextStartTime <= now + LOOKAHEAD_S) {
        this._pendingLoop = this._startRecordedInstance(
          name,
          buffer,
          Math.max(now + 0.02, plan.nextStartTime),
          plan.overlap,
        )
      }
    }

    if (this._synthMutedForBgm) {
      this._nextBarTime = now + 0.1
      return
    }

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
    const bus = this._synthBus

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
      this._pluck(midiToHz(melodyMidi(degree)), when, vel, ring, this._synthBus)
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
    level.connect(this._synthBus)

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
    amp.connect(this._synthBus)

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
    bg.connect(this._synthBus)
    this._fire([body], [body, bg], t, t + 0.33)

    const thud = this._noise(false)
    const lp = this._bq('lowpass', 320, 0.7)
    const tg = this._g(MIN_GAIN)
    this._env(tg, t, 0.12, 0.002, 0.05)
    thud.connect(lp)
    lp.connect(tg)
    tg.connect(this._synthBus)
    this._fire([thud], [thud, lp, tg], t, t + 0.07)
  }

  _hat(t, level) {
    const src = this._noise(false)
    const hp = this._bq('highpass', 7000, 0.8)
    const g = this._g(MIN_GAIN)
    this._env(g, t, level, 0.001, 0.03)
    src.connect(hp)
    hp.connect(g)
    g.connect(this._synthBus)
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
      g.connect(this._synthBus)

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

  _sfxBell(t) {
    for (const [frequency, level] of [
      [220, 0.3],
      [440, 0.18],
      [593, 0.1],
      [818, 0.06],
      [1060, 0.05],
    ]) {
      const partial = this._osc('sine', frequency)
      const gain = this._g(MIN_GAIN)
      this._env(gain, t, level, 0.012, 3.5)
      partial.connect(gain)
      gain.connect(this._sfxBus)
      this._fire([partial], [partial, gain], t, t + 3.55)
    }
    return 3.55
  }

  _sfxOath(t) {
    chime(this, t)
    return 2.4
  }

  _sfxChain(t) {
    const snap = this._noise(false)
    const hp = this._bq('highpass', 1800, 1.2)
    const sg = this._g(MIN_GAIN)
    this._env(sg, t, 0.45, 0.002, 0.18)
    snap.connect(hp)
    hp.connect(sg)
    sg.connect(this._sfxBus)
    this._fire([snap], [snap, hp, sg], t, t + 0.22)

    const ring = this._osc('triangle', 740)
    this._sweep(ring.frequency, t, 740, 260, 0.35)
    const rg = this._g(MIN_GAIN)
    this._env(rg, t, 0.25, 0.002, 0.42)
    ring.connect(rg)
    rg.connect(this._sfxBus)
    this._fire([ring], [ring, rg], t, t + 0.45)
    return 0.45
  }

  _sfxSplash(t) {
    const wash = this._noise(false)
    const bp = this._bq('bandpass', 620, 0.65)
    this._sweep(bp.frequency, t, 900, 280, 0.85)
    const wg = this._g(MIN_GAIN)
    this._env(wg, t, 0.4, 0.04, 0.95)
    wash.connect(bp)
    bp.connect(wg)
    wg.connect(this._sfxBus)
    this._fire([wash], [wash, bp, wg], t, t + 1.0)
    return 1.0
  }

  _sfxNet(t) {
    const swish = this._noise(false)
    const bp = this._bq('bandpass', 1200, 1.1)
    this._sweep(bp.frequency, t, 1400, 420, 0.24)
    const g = this._g(MIN_GAIN)
    this._env(g, t, 0.28, 0.015, 0.28)
    swish.connect(bp)
    bp.connect(g)
    g.connect(this._sfxBus)
    this._fire([swish], [swish, bp, g], t, t + 0.31)
    return 0.31
  }

  _sfxCrossbow(t) {
    const twang = this._osc('triangle', 290)
    this._sweep(twang.frequency, t, 290, 120, 0.14)
    const tg = this._g(MIN_GAIN)
    this._env(tg, t, 0.28, 0.002, 0.16)
    twang.connect(tg)
    tg.connect(this._sfxBus)
    this._fire([twang], [twang, tg], t, t + 0.19)

    const bolt = this._noise(false)
    const hp = this._bq('highpass', 2400, 1.0)
    const bg = this._g(MIN_GAIN)
    this._env(bg, t + 0.02, 0.16, 0.003, 0.12)
    bolt.connect(hp)
    hp.connect(bg)
    bg.connect(this._sfxBus)
    this._fire([bolt], [bolt, hp, bg], t + 0.02, t + 0.17)
    return 0.2
  }

  _sfxRod(t) {
    const hum = this._osc('sine', 420)
    this._sweep(hum.frequency, t, 420, 680, 0.22)
    const hg = this._g(MIN_GAIN)
    this._env(hg, t, 0.2, 0.01, 0.45)
    hum.connect(hg)
    hg.connect(this._sfxBus)
    this._fire([hum], [hum, hg], t, t + 0.48)

    const ping = this._osc('triangle', 1120)
    const pg = this._g(MIN_GAIN)
    this._env(pg, t, 0.12, 0.003, 0.35)
    ping.connect(pg)
    pg.connect(this._sfxBus)
    this._fire([ping], [ping, pg], t, t + 0.38)
    return 0.48
  }

  _sfxWinch(t) {
    for (const offset of [0, 0.18]) {
      const click = this._noise(false)
      const bp = this._bq('bandpass', 1450, 2.8)
      const cg = this._g(MIN_GAIN)
      this._env(cg, t + offset, 0.22, 0.002, 0.045)
      click.connect(bp)
      bp.connect(cg)
      cg.connect(this._sfxBus)
      this._fire([click], [click, bp, cg], t + offset, t + offset + 0.055)
    }
    return 0.25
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
