import { test } from 'node:test'
import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import {
  BGM_TRACKS,
  CROSSFADE_S,
  SFX_FILES,
  Soundtrack,
  bgmUrl,
  chooseAudioSource,
  chooseRecordedBackend,
  computeMediaVolume,
  crossfadeGains,
  evaluateMediaFade,
  planCrossfade,
  planLoopCrossfade,
  resolveSfxKey,
  selectBgmTrack,
  sfxUrl,
  shouldUseMediaElement,
} from '../src/audio.js'
import { CREDITS_TEXT, parseCredits } from '../src/credits.js'

function approx(actual, expected, eps = 1e-6) {
  assert.ok(Math.abs(actual - expected) <= eps, `expected ${actual} ≈ ${expected}`)
}

function makeFakeParam(initial = 0) {
  const calls = []
  return {
    value: initial,
    calls,
    setValueAtTime(v, t) {
      this.value = v
      calls.push(['set', v, t])
    },
    linearRampToValueAtTime(v, t) {
      this.value = v
      calls.push(['linear', v, t])
    },
    exponentialRampToValueAtTime(v, t) {
      this.value = v
      calls.push(['exp', v, t])
    },
    setTargetAtTime(v, t, tc) {
      this.value = v
      calls.push(['target', v, t, tc])
    },
    setValueCurveAtTime(curve, t, d) {
      this.value = curve[curve.length - 1]
      calls.push(['curve', curve, t, d])
    },
    cancelScheduledValues(t) {
      calls.push(['cancel', t])
    },
  }
}

function makeFakeAudioContext() {
  const created = { sources: [], gains: [], oscs: [] }
  class FakeAudioContext {
    constructor() {
      this.currentTime = 0
      this.sampleRate = 48000
      this.state = 'running'
      this.destination = { connect() {} }
      this.created = created
    }
    resume() {
      return Promise.resolve()
    }
    createGain() {
      const node = {
        gain: makeFakeParam(1),
        connectedTo: [],
        connect(dest) {
          this.connectedTo.push(dest)
          return dest
        },
        disconnect() {},
      }
      created.gains.push(node)
      return node
    }
    createDynamicsCompressor() {
      return {
        threshold: makeFakeParam(-14),
        knee: makeFakeParam(12),
        ratio: makeFakeParam(4),
        attack: makeFakeParam(0.005),
        release: makeFakeParam(0.25),
        connect(dest) {
          return dest
        },
        disconnect() {},
      }
    }
    createBiquadFilter() {
      return {
        type: 'lowpass',
        frequency: makeFakeParam(1000),
        Q: makeFakeParam(1),
        connect(dest) {
          return dest
        },
        disconnect() {},
      }
    }
    createOscillator() {
      const node = {
        type: 'sine',
        frequency: makeFakeParam(440),
        detune: makeFakeParam(0),
        onended: null,
        connect(dest) {
          return dest
        },
        disconnect() {},
        start() {},
        stop() {},
      }
      created.oscs.push(node)
      return node
    }
    createBuffer(channels, length, sampleRate) {
      const data = new Float32Array(length)
      return {
        numberOfChannels: channels,
        length,
        sampleRate,
        duration: length / sampleRate,
        getChannelData: () => data,
      }
    }
    createBufferSource() {
      const node = {
        buffer: null,
        loop: false,
        onended: null,
        startedAt: null,
        stoppedAt: null,
        connectedTo: [],
        connect(dest) {
          this.connectedTo.push(dest)
          return dest
        },
        disconnect() {},
        start(t) {
          this.startedAt = t
        },
        stop(t) {
          this.stoppedAt = t
        },
      }
      created.sources.push(node)
      return node
    }
    decodeAudioData(buf) {
      if (!buf || buf.byteLength === 0) return Promise.reject(new Error('bad audio'))
      return Promise.resolve({ duration: 12.0, length: 12 * 48000, sampleRate: 48000 })
    }
  }
  return { FakeAudioContext, created }
}

test('selectBgmTrack maps every documented area and state', () => {
  assert.equal(selectBgmTrack({ title: true }), BGM_TRACKS.title)
  assert.equal(selectBgmTrack({ menu: true }), BGM_TRACKS.title)
  assert.equal(selectBgmTrack({ area: 'emberfall', battle: false }), BGM_TRACKS.emberfall)
  assert.equal(selectBgmTrack({}), BGM_TRACKS.emberfall)
  assert.equal(selectBgmTrack({ area: 'emberfall', battle: true }), BGM_TRACKS.battle)
  assert.equal(selectBgmTrack({ area: 'woods', battle: false }), BGM_TRACKS.woods)
  assert.equal(selectBgmTrack({ woods: true, battle: false }), BGM_TRACKS.woods)
  assert.equal(selectBgmTrack({ area: 'woods', battle: true }), BGM_TRACKS.battle)
  assert.equal(selectBgmTrack({ area: 'woods', stage: 'duel', battle: true }), BGM_TRACKS.varric)
  assert.equal(selectBgmTrack({ area: 'woods', boss: 'varric' }), BGM_TRACKS.varric)
  assert.equal(selectBgmTrack({ area: 'ironhold', battle: false }), BGM_TRACKS.ironhold)
  assert.equal(selectBgmTrack({ area: 'ironhold', battle: true }), BGM_TRACKS.ironholdBattle)
  assert.equal(
    selectBgmTrack({ area: 'ironhold', boss: 'lockkeeper', battle: true }),
    BGM_TRACKS.lockkeeper,
  )
  assert.equal(selectBgmTrack({ area: 'ironhold', stage: 'run', battle: true }), BGM_TRACKS.alarm)
  assert.equal(selectBgmTrack({ area: 'ironhold', stage: 'boat' }), BGM_TRACKS.boat)
  assert.equal(selectBgmTrack({ titleCard: true, menu: true }), BGM_TRACKS.boat)
  assert.equal(selectBgmTrack({ interlude: 'bread', area: 'emberfall' }), BGM_TRACKS.bread)
  assert.equal(selectBgmTrack({ area: 'bread' }), BGM_TRACKS.bread)
})

test('BGM and SFX URLs match docs/AUDIO.md filenames', () => {
  assert.equal(bgmUrl('bgm_title'), 'audio/bgm/bgm_title.mp3')
  assert.equal(sfxUrl('sfx_hit'), 'audio/sfx/sfx_hit.mp3')
  assert.equal(resolveSfxKey('spark'), 'spark')
  assert.equal(SFX_FILES[resolveSfxKey('spark')], 'sfx_hit')
  assert.equal(SFX_FILES[resolveSfxKey('chainCut')], 'sfx_chain')
  assert.equal(SFX_FILES[resolveSfxKey('platformDrop')], 'sfx_splash')
  assert.equal(SFX_FILES[resolveSfxKey('tideRise')], 'sfx_splash')
  assert.equal(SFX_FILES[resolveSfxKey('crossbowShot')], 'sfx_crossbow')
  assert.equal(SFX_FILES[resolveSfxKey('rodAbsorb')], 'sfx_rod')
  assert.equal(SFX_FILES[resolveSfxKey('winchProgress')], 'sfx_winch')
  assert.equal(SFX_FILES[resolveSfxKey('net')], 'sfx_net')
  assert.equal(resolveSfxKey('unknownEvent'), null)
})

test('crossfade scheduling uses 1.5s equal-power curves and clamps short loops', () => {
  assert.equal(CROSSFADE_S, 1.5)
  const fade = planCrossfade({ startTime: 4 })
  assert.equal(fade.duration, 1.5)
  assert.equal(fade.endTime, 5.5)
  assert.equal(fade.fadeOut.from, 1)
  assert.equal(fade.fadeOut.to, 0)
  assert.equal(fade.fadeIn.from, 0)
  assert.equal(fade.fadeIn.to, 1)

  for (const p of [0, 0.25, 0.5, 0.75, 1]) {
    const { outGain, inGain } = crossfadeGains(p)
    approx(outGain * outGain + inGain * inGain, 1)
  }

  const longLoop = planLoopCrossfade({ duration: 120, startTime: 10, overlap: 1.5 })
  approx(longLoop.overlap, 1.5)
  approx(longLoop.nextStartTime, 128.5)
  approx(longLoop.fadeOutStart, 128.5)
  approx(longLoop.fadeOutEnd, 130)

  const shortLoop = planLoopCrossfade({ duration: 0.2, startTime: 1, overlap: 1.5 })
  approx(shortLoop.overlap, 0.08)
  approx(shortLoop.nextStartTime, 1.12)
  approx(shortLoop.fadeOutEnd, 1.2)
})

test('chooseAudioSource falls back to synth unless ready', () => {
  assert.equal(chooseAudioSource('ready'), 'recorded')
  assert.equal(chooseAudioSource('idle'), 'synth')
  assert.equal(chooseAudioSource('loading'), 'synth')
  assert.equal(chooseAudioSource('missing'), 'synth')
  assert.equal(chooseAudioSource('error'), 'synth')
  assert.equal(chooseAudioSource(undefined), 'synth')
})

test('Soundtrack loads lazily, silences synth when recorded BGM loads, and falls back on 404', async () => {
  const prevAudioContext = globalThis.AudioContext
  const { FakeAudioContext, created } = makeFakeAudioContext()
  globalThis.AudioContext = FakeAudioContext
  const fetched = []
  try {
    const fakeFetch = async (url) => {
      fetched.push(url)
      if (url.endsWith('bgm_emberfall.mp3') || url.endsWith('sfx_slash.mp3')) {
        return {
          ok: true,
          arrayBuffer: async () => new Uint8Array([0xff, 0xfb, 0x90, 0x00]).buffer,
        }
      }
      return { ok: false, status: 404 }
    }

    const soundtrack = new Soundtrack({ fetch: fakeFetch })
    assert.equal(fetched.length, 0, 'must not fetch before user gesture start()')

    soundtrack.start()
    clearInterval(soundtrack._timer)
    await new Promise((r) => setTimeout(r, 15))

    assert.ok(fetched.includes('audio/bgm/bgm_emberfall.mp3'))
    assert.equal(soundtrack._activeRecordedTrack, 'bgm_emberfall')
    assert.equal(soundtrack._synthMutedForBgm, true)
    assert.equal(soundtrack._synthBus.gain.value, 0)

    // Switch to missing track: synth comes back without throwing
    soundtrack.setContext({ area: 'ironhold', battle: false })
    await new Promise((r) => setTimeout(r, 15))
    assert.ok(fetched.includes('audio/bgm/bgm_ironhold.mp3'))
    assert.equal(soundtrack._activeRecordedTrack, null)
    assert.equal(soundtrack._synthMutedForBgm, false)
    assert.equal(soundtrack._synthBus.gain.value, 1)

    // SFX: first play starts lazy fetch and plays synth fallback immediately;
    // second play after load uses the recorded AudioBufferSourceNode on _sfxBus.
    const beforeSfx = created.sources.length
    soundtrack.play('slash')
    assert.equal(soundtrack._sfxCache.get('sfx_slash').status, 'loading')
    await new Promise((r) => setTimeout(r, 15))
    assert.equal(soundtrack._sfxCache.get('sfx_slash').status, 'ready')

    soundtrack._ctx.currentTime = 1.0
    soundtrack.play('slash')
    assert.ok(created.sources.length > beforeSfx)
    const lastSrc = created.sources[created.sources.length - 1]
    assert.ok(lastSrc.connectedTo.includes(soundtrack._sfxBus))

    // Mute mutes master bus for both synth and recorded audio
    soundtrack.mute(true)
    assert.equal(soundtrack._master.gain.value, 0)
    soundtrack.mute(false)
    assert.equal(soundtrack._master.gain.value, 1)
  } finally {
    globalThis.AudioContext = prevAudioContext
  }
})

test('CREDITS_TEXT matches docs/CREDITS.md fenced text block verbatim', () => {
  const md = readFileSync(new URL('../docs/CREDITS.md', import.meta.url), 'utf8')
  const match = md.match(/```text\n([\s\S]*?)\n```/)
  assert.ok(match, 'expected fenced text block in docs/CREDITS.md')
  assert.equal(CREDITS_TEXT, match[1])
  assert.ok(CREDITS_TEXT.includes('ryandaaa'))
  assert.ok(CREDITS_TEXT.includes('Suno'))
  assert.ok(CREDITS_TEXT.includes('ElevenLabs'))
  assert.match(CREDITS_TEXT,/Audio in this build\n  Synthesized soundtrack and sound effects/)
  assert.match(CREDITS_TEXT,/Optional recordings \(not included in release packages\)/)
  const blocks = parseCredits(CREDITS_TEXT)
  assert.equal(blocks[0].isTitle, true)
  assert.equal(blocks[0].lines[0].text, 'ASHEN CROWN')
})

test('media element backend decision handles file://, fetch failure, volume and fades', () => {
  assert.equal(
    shouldUseMediaElement({ protocol: 'file:', fetchFailed: false, hasAudioElement: true }),
    true,
  )
  assert.equal(
    shouldUseMediaElement({ protocol: 'https:', fetchFailed: true, hasAudioElement: true }),
    true,
  )
  assert.equal(
    shouldUseMediaElement({ protocol: 'https:', fetchFailed: false, hasAudioElement: true }),
    false,
  )
  assert.equal(
    shouldUseMediaElement({ protocol: 'file:', fetchFailed: true, hasAudioElement: false }),
    false,
  )

  assert.equal(
    chooseRecordedBackend({ protocol: 'file:', hasFetch: true, hasAudioElement: true }),
    'element',
  )
  assert.equal(
    chooseRecordedBackend({ protocol: 'http:', hasFetch: true, fetchFailed: true, hasAudioElement: true }),
    'element',
  )
  assert.equal(
    chooseRecordedBackend({ protocol: 'http:', hasFetch: true, fetchFailed: false, hasAudioElement: true }),
    'webaudio',
  )
  assert.equal(
    chooseRecordedBackend({ protocol: 'http:', hasFetch: false, fetchFailed: false, hasAudioElement: false }),
    'synth',
  )

  assert.equal(computeMediaVolume({ gain: 1, busLevel: 0.5, muted: false }), 0.5)
  assert.equal(computeMediaVolume({ gain: 1, busLevel: 0.9, muted: false }), 0.9)
  assert.equal(computeMediaVolume({ gain: 1, busLevel: 0.9, muted: true }), 0)
  assert.equal(computeMediaVolume({ gain: 2, busLevel: 0.9, muted: false }), 1)

  const start = evaluateMediaFade({ startGain: 0, targetGain: 1, startTime: 10, now: 10, duration: 1.5 })
  assert.equal(start.gain, 0)
  assert.equal(start.done, false)
  const mid = evaluateMediaFade({ startGain: 0, targetGain: 1, startTime: 10, now: 10.75, duration: 1.5 })
  approx(mid.gain, Math.SQRT1_2)
  assert.equal(mid.done, false)
  const end = evaluateMediaFade({ startGain: 0, targetGain: 1, startTime: 10, now: 11.5, duration: 1.5 })
  assert.equal(end.gain, 1)
  assert.equal(end.done, true)
})

function makeFakeMediaElement(src, missingPaths = new Set()) {
  const listeners = new Map()
  return {
    src,
    preload: '',
    loop: false,
    muted: false,
    volume: 1,
    currentTime: 0,
    duration: 4.0,
    paused: true,
    ended: false,
    playCalls: 0,
    pauseCalls: 0,
    addEventListener(type, fn) {
      if (!listeners.has(type)) listeners.set(type, [])
      listeners.get(type).push(fn)
    },
    emit(type) {
      for (const fn of listeners.get(type) ?? []) fn()
      listeners.delete(type)
    },
    load() {
      queueMicrotask(() => {
        if (missingPaths.has(src)) this.emit('error')
        else this.emit('canplay')
      })
    },
    play() {
      this.paused = false
      this.playCalls++
      return Promise.resolve()
    },
    pause() {
      this.paused = true
      this.pauseCalls++
    },
  }
}

test('Soundtrack uses HTMLAudioElement on file:// without fetch, crossfades, pools SFX and mutes', async () => {
  const prevAudioContext = globalThis.AudioContext
  const { FakeAudioContext } = makeFakeAudioContext()
  globalThis.AudioContext = FakeAudioContext
  let now = 0
  let fetchCalls = 0
  const createdElements = []
  const missing = new Set(['audio/bgm/bgm_ironhold.mp3'])

  try {
    const soundtrack = new Soundtrack({
      protocol: 'file:',
      clock: () => now,
      fetch: async () => {
        fetchCalls++
        throw new Error('must not fetch on file://')
      },
      createAudio: (src) => {
        const el = makeFakeMediaElement(src, missing)
        createdElements.push(el)
        return el
      },
    })

    soundtrack.start()
    clearInterval(soundtrack._timer)
    await new Promise((r) => setTimeout(r, 15))

    assert.equal(fetchCalls, 0, 'file:// must skip fetch and use HTMLAudioElement')
    assert.equal(soundtrack._activeRecordedTrack, 'bgm_emberfall')
    assert.equal(soundtrack._synthMutedForBgm, true)
    assert.ok(soundtrack._mediaActive?.el.src.includes('bgm_emberfall.mp3'))
    assert.equal(soundtrack._mediaActive.el.paused, false)

    // Crossfade progress updates element.volume up to MUSIC_BUS_LEVEL (0.5)
    now = 0.75
    soundtrack._updateMediaElements(now)
    assert.ok(soundtrack._mediaActive.el.volume > 0.25 && soundtrack._mediaActive.el.volume < 0.5)
    now = 1.6
    soundtrack._updateMediaElements(now)
    approx(soundtrack._mediaActive.el.volume, 0.5)

    // Trigger loop crossfade before end (duration 4.0, overlap 1.5 -> next starts at 2.5)
    const firstEl = soundtrack._mediaActive.el
    firstEl.currentTime = 2.6
    now = 2.6
    soundtrack._updateMediaElements(now)
    assert.notEqual(soundtrack._mediaActive.el, firstEl)
    assert.equal(soundtrack._mediaFadingOut.length, 1)
    assert.equal(soundtrack._mediaFadingOut[0].el, firstEl)

    // Mute sets muted=true and volume=0 on active & fading elements
    soundtrack.mute(true)
    assert.equal(soundtrack._mediaActive.el.muted, true)
    assert.equal(soundtrack._mediaActive.el.volume, 0)
    assert.equal(firstEl.volume, 0)
    soundtrack.mute(false)

    // Missing file falls back to synth cleanly
    soundtrack.setContext({ area: 'ironhold', battle: false })
    await new Promise((r) => setTimeout(r, 15))
    assert.equal(soundtrack._activeRecordedTrack, null)
    assert.equal(soundtrack._synthMutedForBgm, false)

    // SFX pool plays via HTMLAudioElement at SFX_BUS_LEVEL (0.9)
    soundtrack.play('slash')
    await new Promise((r) => setTimeout(r, 15))
    assert.equal(soundtrack._sfxCache.get('sfx_slash').status, 'ready')
    assert.equal(soundtrack._sfxCache.get('sfx_slash').kind, 'element')
    soundtrack._ctx.currentTime = 1.0
    soundtrack.play('slash')
    const sfxEl = soundtrack._sfxCache.get('sfx_slash').pool[0]
    assert.equal(sfxEl.playCalls, 1)
    approx(sfxEl.volume, 0.9)
  } finally {
    globalThis.AudioContext = prevAudioContext
  }
})
