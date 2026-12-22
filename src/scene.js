import { drawResident } from './emberfallShelterArt.js'
import { startShelter } from './emberfallShelter.js'
import { STAIR_WEIGHTS } from './stairBalance.js'
import { TRAIL_HORN,drawPilgrimHorn,drawRunnerMark } from './pilgrimTrail.js'
import { outworkDrawItems,drawOutworkItem } from './outworks.js'
import { drawFordRipples } from './woodFord.js'
import { EASTWATCH_STAGES, GATE, WATCH_POST, CART_START, CART_PLATE, gateReleased, gateLineX } from './eastwatch.js'
import { WASH, washEdge } from './backwash.js'
import { drawCampaignTerrain, drawCampaignWalker, drawCampaignSpeaker, drawGrainSled, drawFieldRider, drawAssayWeight } from './campaignScene.js'
import { drawPortal } from './portal.js'
import { AREAS, drawPassage } from './travel.js'
import { makeGuide } from './guidance.js'
import { bell, courier, wardRadius, chargeTime } from './road.js'
import { woodland, woodProps, installWoodland } from './woods.js'
import { scout, orders } from './story.js'
import { landscape, props, lights, ripples, foliage, onBridge, installLandscape } from './world.js'
import TerrainWorker from './terrain.worker.js?worker&inline'
import { makeIronholdArt, PLATFORM_ELEVATION } from './ironholdart.js'
import { HOOK_WINDUP, NET_WINDUP, SPIN_WINDUP, SHIELD_BREAK_TIME } from './lockkeeper.js'
import { COAST_ROAD, BOAT_SPOT, KING_SHIP, CRANE_METAL, CHAIN_SITES, LOCK_TOWER, LOCK_WINCH } from './ironhold.js'
import { createInterludeRenderer, INTERLUDE_OPTIONAL_FILES } from './interludeScene.js'
import {
  houseOverlays,
  shutterWindow,
  shutterNear,
  createShutter,
  stepShutter,
  shutterLight,
} from './narrative.js'
const TAU = Math.PI * 2
const anchors = {
  willow: 22,
  elder: 22,
  cap: 5,
  thorn: 4,
  fern: 4,
  shrine: 32,
  gate: 53,
  standard: 7,
  pillar: 17,
  brazier: 9,
  oak: 14,
  oak2: 14,
  pine: 6,
  bush: 6,
  rock: 10,
  stump: 7,
  flowers: 6,
  reeds: 6,
  lamp: 5,
  cart: 12,
  grave: 24,
  gravePulled: 24,
}
const imgs = {},
  shade = {}
const warm = '#ff913b',
  blue = '#4bbaff'
export const spriteURL = (name) => globalThis.ashenSprites?.[name] ?? (import.meta.env?.BASE_URL ?? '/') + 'art/' + name + '.png'
// Narrative art from art/narrative.md. Each entry is optional. Until a PNG exists, the
// logical name falls back to an existing sprite, or is skipped.
const narrativeSprites = {
  bakehouse: 'narrative_house',
  grave: 'narrative_grave',
  gravePulled: 'narrative_grave_pulled',
}
const narrativeFallback = { bakehouse: 'cottage', grave: 'rock', gravePulled: '' }
const narrativeFiles =
  'narrative_house narrative_house_gap narrative_house_open narrative_window_peek narrative_window_open narrative_chalk narrative_knock narrative_grave narrative_grave_pulled narrative_patch narrative_sword_door narrative_shutter_close'
const ironholdFiles =
  'ironhold_causeway ironhold_buildings ironhold_tide ironhold_puddle ironhold_lock ironhold_platform ironhold_tower ironhold_chain ironhold_crane ironhold_wall ironhold_notice ironhold_boat ironhold_ship ilse ilse_portrait lockkeeper lockkeeper_broken netter hookman guard_sergeant fx_net fx_drizzle fx_conduct tarshield rodbearer crossbowman ironhold_rod_anim ironhold_toll ironhold_toll_boom ironhold_loft ironhold_gantry ironhold_moored ironhold_sluice_gate'
const chalked = [
  [127, -125],
  [-196, -52],
  [-438, -262],
  [939, -301],
  [-48, 525],
]
// Centre of the door leaf at chest height, in sprite pixels from the top left of each
// building image (cottage 230x275, tavern 301x384).
const doorMark = { cottage: [69, 225], tavern: [79, 323] }
async function loadSprite(n) {
  const im = new Image()
  im.src = spriteURL(n)
  await im.decode()
  const s = (shade[n] = document.createElement('canvas'))
  s.width = im.width
  s.height = im.height
  const sc = s.getContext('2d')
  sc.drawImage(im, 0, 0)
  sc.globalCompositeOperation = 'source-in'
  sc.fillStyle = '#21142d'
  sc.fillRect(0, 0, s.width, s.height)
  imgs[n] = im
}
export async function loadArt() {
  await Promise.all(
    'tavern cottage tower barrel crate lamp well cart oak oak2 pine bush rock stump flowers reeds kael guard mira varric kneel willow elder fern cap thorn gate shrine pillar standard brazier warden beacon litbeacon survivor chevron'
      .split(' ')
      .map(loadSprite),
  )
  await Promise.all(narrativeFiles.split(' ').map((n) => loadSprite(n).catch(() => {})))
  await Promise.all(ironholdFiles.split(' ').map((n) => loadSprite(n).catch(() => {})))
  await Promise.all(INTERLUDE_OPTIONAL_FILES.map((n) => loadSprite(n).catch(() => {})))
}
// Resolves a logical prop name to the sprite key that is actually loaded.
function spriteOf(name) {
  if (!(name in narrativeSprites)) return name
  const want = narrativeSprites[name]
  return imgs[want] ? want : narrativeFallback[name]
}
// Sizes and anchors a prop from its current name. Props whose sprite is missing are skipped.
function measure(p) {
  const key = spriteOf(p.name)
  const im = imgs[key]
  p.sprite = key
  p.measured = p.name
  p.absent = !im
  if (!im) {
    p.w = p.h = 0
    return
  }
  const s = p.scale
  p.w = Math.round(im.width * s)
  p.h = Math.round(im.height * s)
  p.ax = p.name === 'standard' ? Math.round(13 * s) : Math.floor(p.w / 2)
  p.ay = p.h - Math.round((anchors[p.name] || 0) * s)
}

const shelterBeforeBell = startShelter().residents

export function makeScene(canvas) {
  const drawGuide = makeGuide()
  const drawInterlude = createInterludeRenderer(imgs)
  const c = canvas.getContext('2d', { alpha: false })
  let ground = null, woodGround = null, classicJob = null
  // Preserve the legacy eastern gate glow in the woods even when the
  // player loads the woods directly, without preparing Emberfall first.
  const gate = AREAS.village.gate
  const forestLights = [[gate.x - 16, gate.y - 168, 62, '#2dbbff']]
  let activeLights = lights
  const effects = [],
    dust = [],
    smoke = []
  let art = null // Ironhold art, built the first time that area is drawn
  let perches = [] // raised standing places of the Ironhold area being drawn
  const rodFx = new Map() // rod id -> when its last bolt landed
  const shutter = createShutter()
  let shutterProp = null // the chalked cottage whose window closes after the raid
  let shutterLamp = null // that window's entry in the light list
  let drawnSword = false,
    drawnShutter = -1
  let left,
    top,
    right,
    bottom,
    t = 0,
    shake = 0
  const view = { x: 0, y: -34 }
  let reduce = matchMedia('(prefers-reduced-motion: reduce)').matches
  const box = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), w, h)
  }
  const oval = (x, y, w, h, fill) => {
    c.beginPath()
    c.ellipse(x, y, w, h, 0, 0, TAU)
    c.fillStyle = fill
    c.fill()
  }
  function line(x, y, a, b, col, w = 1) {
    c.beginPath()
    c.moveTo(x, y)
    c.lineTo(a, b)
    c.lineWidth = w
    c.strokeStyle = col
    c.stroke()
  }
  const glowCache = new Map()
  function glowSprite(color, radius, innerStop = 0.35, centerAlpha = '', outerColor = null) {
    const bucket = Math.max(16, Math.min(256, 1 << Math.ceil(Math.log2(Math.max(1, radius)))))
    const key = color + '|' + bucket + '|' + innerStop + '|' + centerAlpha + '|' + (outerColor ?? '')
    let cached = glowCache.get(key)
    if (!cached) {
      const size = bucket * 2
      cached = document.createElement('canvas')
      cached.width = size
      cached.height = size
      const gc = cached.getContext('2d')
      const g = gc.createRadialGradient(bucket, bucket, 0, bucket, bucket, bucket)
      g.addColorStop(0, color + centerAlpha)
      if (innerStop > 0 && innerStop < 1) g.addColorStop(innerStop, color + '80')
      g.addColorStop(1, outerColor ?? color + '00')
      gc.fillStyle = g
      gc.fillRect(0, 0, size, size)
      glowCache.set(key, cached)
    }
    return cached
  }
  const mistSprite = glowSprite('#a0ddff', 256, 0, '26', '#80beff00')
  const fireflyGlow = glowSprite('#2dfdb7', 16, 0.35, '')
  const SWAY_TREES = new Set(['oak', 'oak2', 'pine', 'willow', 'elder'])
  const SWAY_FRAMES = 7
  const SWAY_MAX = 1.5
  const SWAY_PAD = 4
  const swayCache = new Map()
  function swayFrames(name, w, h) {
    const key = name + '|' + w + '|' + h
    let frames = swayCache.get(key)
    if (!frames) swayCache.set(key, frames = new Array(SWAY_FRAMES))
    return frames
  }
  function bakeSwayFrame(name, w, h, i) {
    const frames = swayFrames(name, w, h)
    if (frames[i]) return frames[i]
    const image = imgs[name]
    const wind = -SWAY_MAX + (i / (SWAY_FRAMES - 1)) * SWAY_MAX * 2
    const cv = document.createElement('canvas')
    cv.width = w + SWAY_PAD * 2
    cv.height = h
    const sc = cv.getContext('2d')
    sc.imageSmoothingEnabled = false
    for (let offset = 0; offset < h; offset += 12) {
      const end = Math.min(h, offset + 12)
      const y0 = Math.round((offset * image.height) / h)
      const y1 = Math.round((end * image.height) / h)
      sc.drawImage(
        image, 0, y0, image.width, y1 - y0,
        SWAY_PAD + Math.round(wind * 2 * (1 - offset / h) ** 2),
        offset, w, end - offset,
      )
    }
    return frames[i] = cv
  }
  function getSwayFrames(name, w, h) {
    const frames = swayFrames(name, w, h)
    for (let i = 0; i < SWAY_FRAMES; i++) if (!frames[i]) bakeSwayFrame(name, w, h, i)
    return frames
  }
  const washCache = new Map()
  function getWashSprite(forest) {
    let cv = washCache.get(forest)
    if (!cv) {
      cv = document.createElement('canvas')
      cv.width = 128
      cv.height = 128
      const wc = cv.getContext('2d')
      const g = wc.createLinearGradient(0, 0, 128, 128)
      g.addColorStop(0, forest ? '#41aed233' : '#ffba5466')
      g.addColorStop(0.44, forest ? '#5dafff09' : '#ffbe4d0b')
      g.addColorStop(1, forest ? '#0a0c315e' : '#2113425e')
      wc.fillStyle = g
      wc.fillRect(0, 0, 128, 128)
      washCache.set(forest, cv)
    }
    return cv
  }
  const shaftSprite = (() => {
    const cv = document.createElement('canvas')
    cv.width = 313
    cv.height = 480
    const sc = cv.getContext('2d')
    sc.scale(0.5, 0.5)
    sc.translate(245, 700)
    const ray = sc.createLinearGradient(0, -380, 360, 180)
    ray.addColorStop(0, '#7cdfff2c')
    ray.addColorStop(1, '#a8f7ff00')
    sc.fillStyle = ray
    sc.beginPath()
    sc.moveTo(-245, -700)
    sc.lineTo(-190, -700)
    sc.lineTo(380, 260)
    sc.lineTo(210, 260)
    sc.fill()
    return cv
  })()
  const flashCache = new WeakMap()
  function getFlash(im) {
    let cached = flashCache.get(im)
    if (!cached) {
      cached = document.createElement('canvas')
      cached.width = im.width
      cached.height = im.height
      const fc = cached.getContext('2d')
      fc.filter = 'brightness(1.65)'
      fc.drawImage(im, 0, 0)
      flashCache.set(im, cached)
    }
    return cached
  }
  function glow(x, y, r, color, power = 1) {
    const sprite = glowSprite(color, r)
    const prevComp = c.globalCompositeOperation
    const prevAlpha = c.globalAlpha
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = Math.min(power, 1)
    c.drawImage(sprite, x - r, y - r, 2 * r, 2 * r)
    c.globalAlpha = prevAlpha
    c.globalCompositeOperation = prevComp
  }
  function bolt(x, y, a, b, thick = 2) {
    const len = Math.max(1, Math.ceil(Math.hypot(a - x, b - y) / 12))
    let ox = x,
      oy = y
    for (let i = 1; i <= len; i++) {
      const u = i / len,
        j = reduce || i === len ? 0 : 14
      let dx = x + u * (a - x) + j * (Math.random() - 0.5),
        dy = y + u * (b - y) + j * (Math.random() - 0.5)
      line(ox, oy, dx, dy, '#197aff95', thick * 4)
      line(ox, oy, dx, dy, '#39ddff', thick * 2)
      line(ox, oy, dx, dy, '#f6ffff', thick)
      ox = dx
      oy = dy
    }
  }
  function measureArea(areaProps, forest) {
    for (const p of areaProps) {
      let { x, y, name: n, scale: s, flip } = p
      if (n === 'rail' || n === 'fence') continue
      measure(p)
      const im = imgs[p.sprite]
      if (chalked.some(([cx, cy]) => cx === x && cy === y) && (n === 'cottage' || n === 'tavern'))
        p.chalk = true
      if (n === 'cottage' && x === 127 && y === -125 && !p.absent) {
        shutterProp = p
        p.window = shutterWindow(p)
      }
      if (n === 'brazier') forestLights.push([x, y - 46 * s, 96, warm])
      if (n === 'shrine') forestLights.push([x, y - 94 * s, 108, '#20dffe'])
      if (n === 'cap' && s > 0.72) forestLights.push([x, y - 20 * s, 34, '#22e6c2'])
      if (forest && n === 'gate') forestLights.push([x - 16 * s, y - 168 * s, 62, '#2dbbff'])
      if (n === 'lamp') lights.push([x, y - 84 * s, 83])
      if (n === 'tavern' || n === 'cottage' || n === 'bakehouse') {
        const tav = n === 'tavern'
        smoke.push([x + (tav ? 70 : 50) * s * (flip ? -1 : 1), y - p.h + 16 * s])
        for (const [dx, dy] of tav
          ? [
              [41, 289],
              [165, 327],
              [261, 206],
              [81, 168],
              [213, 230],
              [41, 216],
              [261, 279],
            ]
          : [
              [164, 202],
              [68, 201],
              [68, 138],
            ]) {
          const lamp = [x + (dx - im.width / 2) * s * (flip ? -1 : 1), y - p.h + dy * s, 54]
          lights.push(lamp)
          if (p === shutterProp && dx === 164) shutterLamp = lamp
        }
      }
    }
  }
  // Geometry and collision arrays are produced together with the terrain.
  // Keep a prepared area for revisits so seeded props and lights never duplicate.
  const classicArea = game => game.campaign || game.interlude || game.ironhold
    ? null : game.woods ? 'woods' : 'village'
  const hasClassic = area => area === 'woods' ? !!woodGround : !!ground
  function cancelClassic() {
    if (!classicJob) return
    const job = classicJob
    classicJob = null
    clearTimeout(job.timer)
    job.worker?.terminate()
    job.status = 'cancelled'
  }
  function prepareClassic(game) {
    const area = classicArea(game)
    if (!area || hasClassic(area)) return
    if (classicJob?.area === area) cancelClassic()
    if (area === 'woods') {
      woodGround = woodland()
      measureArea(woodProps, true)
    } else {
      ground = landscape()
      measureArea(props, false)
    }
  }
  function queueDestinationSway(job, game, mode) {
    // The first reveal uses both the checkpoint camera and the portal/road
    // arrival camera. Bake the same seven frames in small slices under cover.
    const gate = AREAS[mode === 'road' && job.area === 'village' ? 'coast' : job.area].gate
    const p = game.player, margin = 64
    const x0 = Math.min(p.x, gate.x) - canvas.width / 2 - margin
    const x1 = Math.max(p.x, gate.x) + canvas.width / 2 + margin
    const y0 = Math.min(p.y, gate.y) - 34 - canvas.height / 2 - margin
    const y1 = Math.max(p.y, gate.y) - 34 + canvas.height / 2 + margin
    const keys = new Set()
    job.warm = []
    job.warmIndex = 0
    if (!reduce) for (const o of job.area === 'woods' ? woodProps : props) {
      if (o.absent || !o.w || !SWAY_TREES.has(o.name)) continue
      const xPad = Math.max(o.ax, o.w - o.ax) + SWAY_PAD + 4
      if (o.x + xPad < x0 || o.x - xPad > x1 || o.y - o.ay + o.h < y0 || o.y - o.ay - 4 > y1) continue
      const key = o.name + '|' + o.w + '|' + o.h
      if (keys.has(key)) continue
      keys.add(key)
      const frames = swayFrames(o.name, o.w, o.h)
      for (let i = 0; i < SWAY_FRAMES; i++) if (!frames[i]) job.warm.push([o.name, o.w, o.h, i])
    }
    job.status = 'warming'
    stepDestination()
  }
  function stepDestination() {
    const job = classicJob
    if (job?.status !== 'warming') return
    const end = performance.now() + 8
    while (job.warmIndex < job.warm.length) {
      bakeSwayFrame(...job.warm[job.warmIndex++])
      if (performance.now() >= end) break
    }
    if (job.warmIndex >= job.warm.length) {
      job.status = 'ready'
      classicJob = null
    }
  }
  function prepareDestination(game, mode) {
    const area = classicArea(game)
    if (!area || hasClassic(area)) return () => true
    cancelClassic()
    const job = { area, status: 'pending', worker: null, timer: null, covered: false }
    classicJob = job
    function failed() {
      if (classicJob !== job) return
      clearTimeout(job.timer)
      job.worker?.terminate()
      job.worker = null
      job.status = 'fallback'
    }
    function watchProgress() {
      clearTimeout(job.timer)
      job.timer = setTimeout(failed, 60000)
    }
    try {
      if (typeof Worker !== 'function' || typeof OffscreenCanvas !== 'function')
        throw new Error('Background canvas unavailable')
      const worker = job.worker = new TerrainWorker()
      worker.onmessage = ({ data }) => {
        const bitmap = data?.bitmap
        if (classicJob !== job || job.status !== 'pending') {
          bitmap?.close()
          return
        }
        if (data?.area === area && data.progress === true) {
          watchProgress()
          return
        }
        const layout = data?.layout
        if (data?.area !== area || data.error || !Array.isArray(layout?.props) || !bitmap ||
            bitmap.width !== (area === 'woods' ? 4000 : 4040) ||
            bitmap.height !== (area === 'woods' ? 1664 : 2160) ||
            (area === 'village' && (!Array.isArray(layout.ripples) || !Number.isInteger(layout.seed)))) {
          bitmap?.close()
          failed()
          return
        }
        clearTimeout(job.timer)
        worker.terminate()
        job.worker = null
        if (area === 'woods') {
          installWoodland(layout)
          woodGround = bitmap
          measureArea(woodProps, true)
        } else {
          installLandscape(layout)
          ground = bitmap
          measureArea(props, false)
        }
        queueDestinationSway(job, game, mode)
      }
      worker.onerror = event => {
        event.preventDefault?.()
        failed()
      }
      worker.onmessageerror = failed
      // A blocked/unresponsive worker must never trap the player in a portal.
      watchProgress()
      worker.postMessage(area)
    } catch {
      failed()
    }
    return () => {
      if (job.status === 'warming') return false
      if (hasClassic(area)) return true
      if (job.status === 'fallback' && job.covered) return true
      // Even the compatibility path paints a fully covered origin frame
      // before its synchronous destination preparation.
      job.covered = true
      return false
    }
  }
  function drawWaitingPassage(travel, dt) {
    t += dt
    view.x = travel.actor.x
    view.y = travel.actor.y - 34
    left = Math.round(view.x - canvas.width / 2)
    top = Math.round(view.y - canvas.height / 2)
    right = left + canvas.width
    bottom = top + canvas.height
    c.setTransform(1, 0, 0, 1, 0, 0)
    c.globalAlpha = 1
    c.fillStyle = travel.mode === 'road' ? '#0f1c2b' : '#15243b'
    c.fillRect(0, 0, canvas.width, canvas.height)
    c.setTransform(1, 0, 0, 1, -left, -top)
    // At full cover, paint the moving veil only; no underlying map is visible.
    drawPassage(c, travel, reduce ? 0 : t)
    c.setTransform(1, 0, 0, 1, 0, 0)
    return { left, top }
  }
  function rail({ name, x, y, scale }) {
    const isBridge = name === 'rail',
      dx = isBridge ? 50 : 32,
      dy = isBridge ? -25 : scale === 1 ? 16 : -16
    if (!isBridge || scale === 1) {
      for (let h of [11, 24]) {
        line(x, y - h, x + dx, y + dy - h, '#462b2a', 6)
        line(x, y - h - 1, x + dx, y + dy - h - 1, '#98552d', 4)
        line(x, y - h - 3, x + dx, y + dy - h - 3, '#edac60', 1)
      }
    }
    box(x - 5, y - 31, 10, 32, '#4f302a')
    box(x - 4, y - 30, 5, 29, '#95552b')
    box(x - 4, y - 29, 1, 27, '#c08143')
    box(x - 5, y - 32, 10, 3, '#f4b868')
    if (isBridge) box(x - 5, y - 26, 10, 3, '#433939')
  }
  const visible = (x, y, d = 0) => x > left - d && x < right + d && y > top - d && y < bottom + d
  // Height of the raised place an actor stands on (Ironhold perches), or of the lock platform.
  function liftOf(a) {
    if (a.onPlatform) return PLATFORM_ELEVATION - 4
    if (!a.perch) return 0
    const perch = perches.find((q) => q.id === a.perch)
    return perch ? perch.elevation : 0
  }
  // Rows and frames of the three chapter 3 enemies, from art/ironhold.md. Facing away adds 3 to
  // rows 0 to 2 (and 6 to 8 on the Tarshield). The Rodbearer has empty-handed rows 6 to 9 for the
  // time his rod stands in the ground. The Crossbowman's reload plays on after the shot ends.
  function harborPose(a, s) {
    const loop = (fps) => Math.floor(t * fps) % 8
    const prog = (k, n = 8) => Math.min(n - 1, Math.max(0, Math.floor(k * n)))
    const back = s.back
    if (a.tarshield) {
      let row = 0,
        frame = loop(7)
      if (a.staggerLeft > 0) {
        row = 7
        frame = prog(1 - a.staggerLeft / 1.5)
      } else if (!a.shieldUp && a.shieldDown > 0) {
        row = 6
        frame = loop(8)
      } else if (a.attack > 0) {
        row = 2
        frame = 4 + prog(1 - a.attack / 0.34, 4)
      } else if (a.windup > 0) {
        row = 2
        frame = prog(1 - a.windup / 0.8, 4)
      } else if (a.hit > 0) {
        row = 8
        frame = prog(1 - a.hit / 0.15)
      } else if (a.moving) {
        row = 1
        frame = loop(9)
      }
      return { row: back ? row + 3 : row, frame }
    }
    if (a.rodbearer) {
      if (a.planting && a.windup > 0) return { row: back ? 5 : 2, frame: prog(1 - a.windup / 1.2, 7) }
      const walking = a.moving
      if (a.rod && a.rod.active) {
        const row = (walking ? 7 : 6) + (back ? 2 : 0)
        return { row, frame: loop(walking ? 11 : 6) }
      }
      return { row: (walking ? 1 : 0) + (back ? 3 : 0), frame: loop(walking ? 11 : 6) }
    }
    // Crossbowman
    if (a.attack > 0 && !s.wasAttack) s.shotT0 = t
    s.wasAttack = a.attack > 0
    if (a.windup > 0) {
      s.shotT0 = null
      return { row: back ? 4 : 1, frame: prog(1 - a.windup / 0.7) }
    }
    if (s.shotT0 != null) {
      const age = t - s.shotT0
      if (age < 1.15) return { row: back ? 5 : 2, frame: prog(age / 1.15) }
      s.shotT0 = null
    }
    if (a.hit > 0) return { row: back ? 7 : 6, frame: prog(1 - a.hit / 0.15) }
    return { row: back ? 3 : 0, frame: loop(6) }
  }
  const actorFields = new WeakMap()
  function actor(a, hero, shadow = false) {
    let s = actorFields.get(a) || { dir: 1, back: false }
    if (Math.abs(a.fx) > 0.1) s.dir = a.fx < 0 ? -1 : 1
    if (a.moving || a.attack > 0 || a.windup > 0 || a.tarshield || a.rodbearer || a.crossbowman) s.back = a.fy < -0.18
    actorFields.set(a, s)
    const x = Math.round(a.x),
      y = Math.round(a.y)
    let row = a.attack > 0 || a.windup > 0 ? 2 : a.moving ? 1 : 0
    let frame =
      a.windup > 0
        ? 1
        : row === 2
          ? Math.min(7, Math.max(0, Math.floor(((0.34 - a.attack) * 8) / 0.34)))
          : Math.floor(t * (row === 1 ? (a.sprinting ? 17 : 13) : 7)) % 8
    // Phase 3 uses its own sheet (art/ironhold.md, lockkeeper_broken.png): the stub of the shield, a spin in
    // rows 6 and 7 and the shield-break one-shot in row 8. Without it the old sheet and rows serve.
    const broken = !!a.lockkeeper && (a.phase ?? 1) >= 3 && !!imgs.lockkeeper_broken
    if (a.lockkeeper && imgs.lockkeeper) {
      // row 2 hook thrust (frames 0-2 wind up, 3-7 thrust), row 6 net throw, and on the broken sheet the spin
      // (frames 0-3 wind up over SPIN_WINDUP, 4-7 the sweep)
      const net = a.attackKind === 'net'
      const four = net || (broken && a.attackKind === 'spin')
      if (a.windup > 0) {
        const total = net ? NET_WINDUP : a.attackKind === 'spin' ? SPIN_WINDUP : HOOK_WINDUP
        const k = Math.min(0.999, Math.max(0, 1 - a.windup / total))
        row = four ? 6 : 2
        frame = four ? Math.floor(k * 4) : Math.floor(k * 3)
      } else if (a.attack > 0) {
        const k = Math.min(0.999, Math.max(0, 1 - a.attack / 0.34))
        row = four ? 6 : 2
        frame = four ? 4 + Math.floor(k * 4) : 3 + Math.floor(k * 5)
      }
    }
    if (a.mirrorExposed) { row = 2; frame = 7 }
    if (s.back) row = row === 6 ? 7 : row + 3
    if (broken && a.shieldBreak > 0) {
      // the shield breaks: row 8 plays once while he is held still, the same from every side
      row = 8
      frame = Math.min(7, Math.floor((1 - a.shieldBreak / SHIELD_BREAK_TIME) * 8))
    }
    if (!hero && (a.tarshield || a.rodbearer || a.crossbowman)) ({ row, frame } = harborPose(a, s))
    const lift = liftOf(a)
    const sheetFor = (src) =>
      hero
        ? src.kael
        : a.lockkeeper
          ? ((broken ? src.lockkeeper_broken : src.lockkeeper) ?? src.warden)
          : a.netter
            ? (src.netter ?? src.guard)
            : a.hookman
              ? (src.hookman ?? src.guard)
              : a.tarshield
                ? (src.tarshield ?? src.guard)
                : a.rodbearer
                  ? (src.rodbearer ?? src.guard)
                  : a.crossbowman
                    ? (src.crossbowman ?? src.guard)
              : a.sergeant
                ? (src.guard_sergeant ?? src.guard)
                : a.boss
                  ? src.varric
                  : a.warden
                    ? src.warden
                    : src.guard
    const scale = a.lockkeeper ? 1.2 : a.boss ? 1.45 : a.warden ? 1.18 : 1
    if (shadow) {
      let dx = 0.77,
        dy = 0.27
      for (const [lx, ly, radius] of activeLights) {
        if (radius < 65) continue
        const vx = x - lx,
          vy = y - ly - 84,
          d = Math.hypot(vx, vy)
        if (d < 110) {
          const weight = (110 - d) / 110
          dx += (weight * vx) / 53
          dy += (weight * vy) / 80
        }
      }
      c.save()
      c.translate(x, y - lift)
      c.transform(s.dir, 0, -dx, -dy, 0, 0)
      if (scale !== 1) c.scale(scale, scale)
      c.globalAlpha = 0.34
      c.drawImage(
        sheetFor(shade),
        frame * 144,
        row * 144,
        144,
        144,
        -72,
        -110,
        144,
        144,
      )
      c.restore()
      return
    }
    c.save()
    c.translate(x, y - lift)
    c.scale(s.dir, 1)
    if (scale !== 1) c.scale(scale, scale)
    if (hero && a.netted > 0 && imgs.fx_net) {
      // caught in a net: the net lies around his feet, flat on the ground
      c.drawImage(imgs.fx_net, 5 * 112, 0, 112, 80, -56, -58, 112, 80)
    }
    if (hero && a.dash > 0 && !reduce) {
      c.globalAlpha = 0.28
      for (let i = 3; i >= 1; i--)
        c.drawImage(
          imgs.kael,
          frame * 144,
          row * 144,
          144,
          144,
          -72 - a.fx * s.dir * i * 15,
          -110 - a.fy * i * 15,
          144,
          144,
        )
      c.globalAlpha = 1
    }
    const spriteSheet = sheetFor(imgs)
    const useFlash = a.hit > 0 || (hero && a.invuln > 0 && a.dash <= 0)
    c.drawImage(
      useFlash ? getFlash(spriteSheet) : spriteSheet,
      frame * 144,
      row * 144,
      144,
      144,
      -72,
      -110,
      144,
      144,
    )
    c.restore()
    if (hero) {
      glow(x + 34 * s.dir, y - lift - 44, 30, blue, 0.28 + 0.07 * Math.sin(6 * t))
      if (a.netted > 0) {
        for (let i = -16; i <= 16; i += 8) {
          line(x + i, y - lift - 44, x + i + 7, y - lift - 6, '#d8c898aa', 1)
          line(x + i + 7, y - lift - 44, x + i, y - lift - 6, '#b09c70aa', 1)
        }
      }
      if (a.guard) {
        c.beginPath()
        c.ellipse(x, y - lift - 31, 43, 47, 0, 0, TAU)
        c.fillStyle = '#38c1ff38'
        c.fill()
        c.strokeStyle = '#c1faff'
        c.lineWidth = 2
        c.stroke()
      }
    } else {
      if (a.warden || a.lockkeeper) {
        if (a.shielded) {
          for (let i = 0; i < 3; i++) {
            box(x - 17 + 12 * i, y - 104 - lift, 11, 6, '#132139')
            box(x - 16 + 12 * i, y - 103 - lift, 9, 4, i < a.shield ? '#80ebff' : '#465671')
          }
        }
        if (a.lockkeeper && a.onPlatform) {
          glow(x, y - 20 - lift, 44, '#56d0f0', 0.28)
        }
        if (a.windup > 0) glow(x + 28 * s.dir, y - 54 - lift, 48, warm, 0.47)
        return
      }
      if (a.boss) {
        if (a.windup > 0 || a.hp <= 16)
          glow(x + 38 * s.dir, y - 75, 68, warm, a.windup > 0 ? 0.65 : 0.27)
        return
      }
      box(x - 19, y - 82 - lift, 38, 5, '#26182b')
      box(x - 18, y - 81 - lift, Math.ceil((36 * a.hp) / a.maxHp), 3, a.sergeant ? '#f2bc68' : '#e54e40')
      if (a.windup > 0 && !a.crossbowman) {
        glow(x, y - 50 - lift, 52, '#ff562d', 0.55)
        box(x - 1, y - 98 - lift, 3, 9, '#ffdc68')
        box(x - 1, y - 87 - lift, 3, 3, '#ffdc68')
      }
    }
  }
  // A locked line on the ground, sized to match the actual attack hitbox.
  // Its half width is the hit width in ground units, so on screen it narrows with the 2:1 view.
  function drawShotLine(w) {
    const dx = w.tx - w.x,
      dy = w.ty - w.y,
      gy = dy * 1.55,
      len = Math.hypot(dx, gy)
    if (len < 1) return
    const nx = -gy / len,
      ny = dx / len,
      hw = w.halfWidth ?? 14
    const ox = nx * hw,
      oy = (ny * hw) / 1.55
    const band = (k, fill, start = 0) => {
      const sx = w.x + dx * start, sy = w.y + dy * start
      const ex = w.x + dx * k,
        ey = w.y + dy * k
      c.beginPath()
      c.moveTo(sx - ox, sy - oy)
      c.lineTo(ex - ox, ey - oy)
      c.lineTo(ex + ox, ey + oy)
      c.lineTo(sx + ox, sy + oy)
      c.closePath()
      c.fillStyle = fill
      c.fill()
    }
    if (typeof w.travel === 'number') {
      // Remaining danger stays outlined; the bright edge is the contact.
      // The cut already passed behind it, so that area is no longer red.
      band(1, '#a62c3f55', w.travel)
      band(w.travel, '#ef8e533f', Math.max(0, w.travel - 0.2))
      const x = w.x + dx * w.travel, y = w.y + dy * w.travel
      c.beginPath()
      c.moveTo(x - ox, y - oy)
      c.lineTo(x + ox, y + oy)
      c.strokeStyle = '#ffe7b1'
      c.lineWidth = 4
      c.stroke()
      return
    }
    band(1, w.halfWidth ? '#a62c3fbb' : '#bd281955')
    band(Math.min(1, w.progress), '#ff650e88')
    c.beginPath()
    c.moveTo(w.x - ox, w.y - oy)
    c.lineTo(w.x + dx - ox, w.y + dy - oy)
    c.moveTo(w.x + ox, w.y + oy)
    c.lineTo(w.x + dx + ox, w.y + dy + oy)
    if (w.halfWidth) {
      c.moveTo(w.x + dx - ox, w.y + dy - oy)
      c.lineTo(w.x + dx + ox, w.y + dy + oy)
      c.moveTo(w.x - ox, w.y - oy)
      c.lineTo(w.x + ox, w.y + oy)
    }
    c.strokeStyle = '#ffb05c'
    c.lineWidth = 2
    c.stroke()
  }
  function drawAttackWarning(warning) {
    if (!warning) return
    if (warning.kind === 'line') {
      drawShotLine(warning)
      return
    }
    const { x, y, radius: r, progress: k } = warning
    oval(x, y, r, r / 1.55, '#bd281963')
    oval(x, y, r * k, (r * k) / 1.55, '#ff650e66')
    c.beginPath()
    c.ellipse(x, y, r, r / 1.55, 0, 0, TAU)
    c.strokeStyle = '#ffb05c'
    c.lineWidth = 2
    c.stroke()
    c.beginPath()
    c.ellipse(x, y, r, r / 1.55, 0, -Math.PI / 2, TAU * k - Math.PI / 2)
    c.strokeStyle = '#fff3a7'
    c.lineWidth = 4
    c.stroke()
  }
  function emit(events) {
    for (const e of events) {
      const { type, x, y } = e
      const life = {
        block: 0.22,
        break: 0.42,
        chime: 1.25,
        unseal: 1.1,
        impact: 0.42,
        oathCut: 0.24,
        crossbowShot: 0.15,
        wardReturn: 0.27,
        washBrace: 0.26,
        washSplash: 0.31,
        slash: 0.22,
        storm: 0.78,
        bolt: 0.32,
        conduct: 0.38,
        metal: 0.58,
        net: 0.36,
        hook: 0.32,
        hookBreak: 0.36,
        platformDrop: 0.55,
        dash: 0.19,
        thunder: 0.44,
        parry: 0.26,
        hurt: 0.3,
        death: 0.38,
        spark: 0.37,
        knock: 0.5,
        tarBlock: 0.22,
        rodBreak: 0.42,
        rodOverload: 1.5,
      }[type]
      if (type === 'rodAbsorb' && e.id) rodFx.set(e.id, t)
      if (!life || !Number.isFinite(x + y) || (type === 'oathCut' && e.travelling)) continue
      effects.push({ ...e, life, age: 0 })
      if (['impact', 'spark', 'parry', 'death', 'hurt', 'thunder', 'storm'].includes(type)) {
        if (!reduce) shake = Math.max(shake, type === 'storm' ? 7 : type === 'spark' ? 1.5 : 3)
        for (let i = 0; i < (type === 'death' ? 26 : 11); i++) {
          const a = Math.random() * TAU,
            v = 50 + Math.random() * 155
          dust.push({
            x,
            y: y - 33,
            dx: Math.cos(a) * v,
            dy: Math.sin(a) * v - 66,
            color: Math.random() < 0.55 ? '#fffcc8' : type === 'death' ? '#dc5729' : '#45cfff',
            life: 0.15 + Math.random() * 0.25,
          })
        }
      }
    }
  }
  function drawEffects(dt) {
    for (let i = effects.length - 1; i >= 0; i--) {
      let e = effects[i],
        { x, y, type, tx, ty } = e
      const k = (e.age += dt) / e.life
      if (k >= 1) {
        effects.splice(i, 1)
        continue
      }
      c.save()
      c.globalAlpha = Math.min(1, 2 - 2 * k)
      if (type === 'chime' || type === 'unseal') {
        c.beginPath()
        c.ellipse(x, y, wardRadius * k, (wardRadius * k) / 1.55, 0, 0, TAU)
        c.lineWidth = 3
        c.strokeStyle = '#bffaff'
        c.stroke()
        glow(x, y - 96, 90, blue, 0.7 * (1 - k))
      } else if (type === 'rodOverload') {
        // art/ironhold.md: row 2, frames 0 to 4 run out the ring, frame 5 is the bent rod left in the mud
        const sheet = imgs.ironhold_rod_anim
        if (sheet) {
          const age = e.age
          const f = age < 0.72 ? Math.min(4, Math.floor(age * 7)) : 5
          c.drawImage(sheet, f * 208, 2 * 224, 208, 224, x - 104, y - 172, 208, 224)
        }
      } else if (type === 'block' || type === 'break' || type === 'tarBlock' || type === 'rodBreak') {
        glow(x, y - 44, 70, '#71deff', 0.68 * (1 - k))
        for (let j = 0; j < 10; j++) {
          const l = type === 'break' ? k * 83 : k * 33
          box(x + Math.cos(j * 1.9) * l, y - 44 + Math.sin(j * 1.9) * l, 5, 4, '#bbfbff')
        }
      } else if (type === 'washBrace' || type === 'washSplash') {
        for (let j = 0; j < 8; j++)
          box(x - j * k * 7, y + (j - 4) * k * 8 - (j % 3) * 3, 6, 3, '#e4f2da')
      } else if (type === 'crossbowShot' || type === 'wardReturn') {
        const returned = type === 'wardReturn'
        const start = Math.max(0, k - 0.38)
        const end = Math.min(1, k + 0.15)
        line(
          x + (tx - x) * start, y - 24 + (ty - y) * start,
          x + (tx - x) * end, y - 24 + (ty - y) * end,
          returned ? '#b9f8ff' : '#ffd496', returned ? 3 : 2,
        )
      } else if (type === 'oathCut') {
        c.save()
        c.globalAlpha *= 1 - k
        drawShotLine({ ...e, progress: 1 })
        c.restore()
      } else if (type === 'impact') {
        glow(x, y, e.radius * 1.6, '#ff6026', 0.67 * (1 - k))
        for (let j = 0; j < 28; j++) {
          const a = (j * TAU) / 28,
            dx = x + Math.cos(a) * e.radius * (0.6 + k * 0.48),
            dy = y + (Math.sin(a) * e.radius * (0.6 + k * 0.48)) / 1.55
          const height = (1 - k) * (23 + 18 * Math.sin(j * 17))
          box(dx, dy - height, 6, height, '#ff672d')
          box(dx + 1, dy - height * 0.6, 3, height * 0.6, '#ffe588')
        }
      } else if (type === 'slash' || type === 'thunder') {
        let a = Math.atan2(ty - y, tx - x) || 0
        const r = (type === 'thunder' ? 165 : 64) * (k * 0.55 + 0.72)
        c.translate(x, y - 32)
        c.scale(1, 0.68)
        for (let j = 0; j < 3; j++) {
          c.beginPath()
          c.arc(0, 0, r - j * 3, a - 1.5 + k * 1.3, a + 0.55 + k * 1.3)
          c.strokeStyle = ['#3789ff', '#40eafa', '#fff'][j]
          c.lineWidth = 6 - j * 2
          c.stroke()
        }
      } else if (type === 'bolt' || type === 'parry' || type === 'conduct') {
        bolt(x, y - (type === 'conduct' ? 8 : 34), tx ?? x + 25, (ty ?? y) - (type === 'conduct' ? 8 : 34), type === 'conduct' ? 2.5 : 2)
        glow(tx ?? x, (ty ?? y) - (type === 'conduct' ? 8 : 30), type === 'conduct' ? 68 : 90, '#56d0f0', 0.72 * (1 - k))
        if (type === 'conduct' && imgs.fx_conduct) {
          // lightning crawling over the water under the struck enemy (art/ironhold.md, fx_conduct)
          const frame = Math.min(5, Math.floor(k * 6))
          c.globalAlpha = 1
          c.drawImage(imgs.fx_conduct, frame * 128, 0, 128, 64, (tx ?? x) - 64, (ty ?? y) - 34, 128, 64)
          c.drawImage(imgs.fx_conduct, frame * 64, 64, 64, 32, x - 32, y - 18, 64, 32)
        }
      } else if (type === 'metal' || type === 'platformDrop') {
        const rad = (e.radius ?? 180) * (0.25 + 0.75 * k)
        c.beginPath()
        c.ellipse(x, y, rad, rad / 1.55, 0, 0, TAU)
        c.strokeStyle = '#aaf4ff'
        c.lineWidth = 4
        c.stroke()
        glow(x, y, Math.min(260, rad * 0.9), '#56d0f0', 0.65 * (1 - k))
        for (let j = 0; j < 6; j++) {
          const a = (j * TAU) / 6 + k * 0.8
          bolt(x, y - 40, x + Math.cos(a) * rad * 0.8, y + (Math.sin(a) * rad * 0.8) / 1.55, 2)
        }
        if (imgs.fx_conduct) {
          const frame = Math.min(5, Math.floor(k * 6))
          c.globalAlpha = 1
          for (let j = 0; j < 8; j++) {
            const a = (j * TAU) / 8 + 0.4
            const r2 = rad * (j % 2 ? 0.45 : 0.8)
            c.drawImage(imgs.fx_conduct, frame * 128, 0, 128, 64, x + Math.cos(a) * r2 - 64, y + (Math.sin(a) * r2) / 1.55 - 34, 128, 64)
          }
        }
      } else if (type === 'net') {
        const nx = x + (tx - x) * k
        const ny = y - 28 + (ty - y) * k
        if (imgs.fx_net) {
          // the net opens as it flies: frames 0-1 bundle, 2-3 open, 4 on the ground
          const frame = k < 0.25 ? 0 : k < 0.45 ? 1 : k < 0.65 ? 2 : k < 0.85 ? 3 : 4
          c.globalAlpha = 1
          c.drawImage(imgs.fx_net, frame * 112, 0, 112, 80, x + (tx - x) * k - 56, y + (ty - y) * k - 58, 112, 80)
          c.restore()
          continue
        }
        c.strokeStyle = '#f2e6b8'
        c.lineWidth = 2
        c.beginPath()
        c.arc(nx, ny, 14, 0, TAU)
        c.stroke()
        line(nx - 10, ny - 6, nx + 10, ny + 6, '#d8c898', 1.5)
        line(nx + 10, ny - 6, nx - 10, ny + 6, '#d8c898', 1.5)
      } else if (type === 'hook' || type === 'hookBreak') {
        if (type === 'hook') line(x, y - 34, tx ?? x, (ty ?? y) - 34, '#d0cfd4', 3)
        else glow(x, y - 34, 42, '#ffdc68', 0.75 * (1 - k))
      } else if (type === 'storm') {
        glow(x, y, 360, blue, 0.65 * (1 - k))
        for (let j = 0; j < 7; j++) {
          let dx = x + Math.cos(j * 2.4) * j * 39,
            dy = y + Math.sin(j * 2.4) * j * 22
          bolt(dx + 42, dy - 540, dx, dy, 3)
        }
        c.beginPath()
        c.ellipse(x, y, 335 * k, 190 * k, 0, 0, TAU)
        c.strokeStyle = '#adfbff'
        c.lineWidth = 4
        c.stroke()
      } else if (type === 'spark') {
        glow(x, y - 30, 33, blue, 0.7 * (1 - k))
        if (e.amount) {
          c.font = 'bold 13px sans-serif'
          c.textAlign = 'center'
          c.fillStyle = 'white'
          c.strokeStyle = '#391c23'
          c.lineWidth = 3
          c.strokeText(e.amount, x, y - 86 - 28 * k)
          c.fillText(e.amount, x, y - 86 - 28 * k)
        }
      } else if (type === 'knock') {
        // Six frames at 12 fps. Row 0 is the warm hilt knock, row 1 the cold steel salute.
        const sheet = imgs.narrative_knock
        if (sheet) {
          const frame = Math.min(5, Math.floor(k * 6))
          c.drawImage(sheet, frame * 64, (e.row | 0) * 48, 64, 48, x - 32, y - 34, 64, 48)
        }
      } else if (type === 'hurt') box(left, top, canvas.width, canvas.height, '#b11d1d30')
      c.restore()
    }
    for (let i = dust.length - 1; i >= 0; i--) {
      let d = dust[i]
      if ((d.life -= dt) < 0) {
        dust.splice(i, 1)
        continue
      }
      d.x += dt * d.dx
      d.y += dt * d.dy
      d.dy += dt * 430
      box(d.x, d.y, 3, 2, d.color)
    }
  }
  function drawBackwash(wave) {
    if (!wave || wave.resting) return
    const { north, south, west, east, halfWidth } = WASH
    const shore = (x, y) => [washEdge(x, y), y]
    c.save()
    c.setLineDash([14, 12])
    for (const y of [north, south])
      line(...shore(west, y), ...shore(east, y), wave.warning ? '#f1ce8b' : '#b9d8d680', 2)
    c.restore()
    if (wave.warning) return
    c.fillStyle = '#7ed0dc66'
    c.beginPath()
    for (const [i, point] of [
      shore(wave.x - halfWidth, north), shore(wave.x + halfWidth, north),
      shore(wave.x + halfWidth, south), shore(wave.x - halfWidth, south),
    ].entries()) {
      if (i === 0) c.moveTo(...point)
      else c.lineTo(...point)
    }
    c.closePath()
    c.fill()
    for (let row = 0, y = north; y < south; row++, y += 4 + ((row * 7) % 9)) {
      const x = washEdge(wave.x - halfWidth, y) + ((row * 5) % 7) - (row % 4)
      box(x, y, 7 + ((row * 11) % 18), Math.min(2 + row % 3, south - y), '#eef3d8')
      if (row % 3 === 0) box(x + 31, y, 11, 2, '#b4e4db')
    }
  }
  function drawIronhold(game, dt, instant, travel) {
    const p = travel?.actor ?? game.player,
      w = canvas.width,
      h = canvas.height
    art ??= makeIronholdArt(imgs, shade)
    const focus =
      game.stage === 'boat'
        ? { x: (BOAT_SPOT.x + KING_SHIP.x) / 2 + 40, y: (BOAT_SPOT.y + KING_SHIP.y) / 2 - 10 }
        : p
    const f = instant || travel ? 1 : 1 - Math.exp(-dt * 9)
    view.x += (focus.x - view.x) * f
    view.y += (focus.y - 34 - view.y) * f
    shake *= Math.exp(-dt * 12)
    left = Math.round(view.x - w / 2 + shake * (Math.random() - 0.5))
    top = Math.round(view.y - h / 2 + shake * (Math.random() - 0.5))
    right = left + w
    bottom = top + h
    c.setTransform(1, 0, 0, 1, -left, -top)
    c.imageSmoothingEnabled = false
    const time = reduce ? 0 : t
    const vw = { left, top, right, bottom }
    activeLights = art ? art.lights : []

    // Bay, ground, then the tide over the ground and the low curbs of the lock basin.
    if (art) {
      art.drawWater(c, game, time, vw)
      art.drawGround(c, vw)
      art.drawTide(c, game, time, vw)
      drawBackwash(game.backwash)
      art.drawCurbs(c, game, vw)
    } else {
      box(left - 20, top - 20, w + 40, h + 40, '#102131')
    }

    // Golden ground arrows
    if (!travel && game.stage !== 'boat' && !p.perch) drawGuide(c, game, time, reduce, imgs.chevron)

    // Actors: their shadows and warning circles go on the ground, the bodies join the depth sort.
    const items = []
    const actors = game.stage === 'boat' ? [] : [p, ...game.enemies]
    perches = game.perches || []
    if (art) {
      art.rodFx = rodFx
      art.now = t
    }
    for (const a of actors) {
      oval(a.x, a.y - liftOf(a), 23, 8, '#16142777')
      actor(a, a === p, true)
      drawAttackWarning(a.warning)
      items.push({
        y: a.perch && art?.perchSortY ? art.perchSortY(a) : a.y + (a.onPlatform ? 3 : 0),
        draw() {
          c.save()
          if (travel && a === p) c.globalAlpha = travel.opacity
          actor(a, a === p)
          c.restore()
        },
      })
    }
    // The beaten Lockkeeper sits in the water where he fell.
    if (game.lockkeeperDefeated && game.lockkeeperBody && imgs.lockkeeper) {
      const { x, y } = game.lockkeeperBody
      items.push({
        y,
        draw() {
          c.fillStyle = '#16142766'
          c.beginPath()
          c.ellipse(x, y, 30, 10, 0, 0, TAU)
          c.fill()
          c.save()
          c.translate(x, y)
          c.scale(1.2, 1.2)
          c.drawImage(imgs.lockkeeper, (Math.floor(time * 3) % 8) * 144, 8 * 144, 144, 144, -72, -110, 144, 144)
          c.restore()
        },
      })
    }

    // Everything standing on the ground, cut into strips and sorted with the actors.
    const list = art ? art.collect(game, time, vw, p, dt, items) : items
    for (const o of list) if (o.shadow) o.draw(c)
    const sorted = list.filter((o) => !o.shadow).sort((a, b) => a.y - b.y)
    for (const o of sorted) o.draw(c)
    if(!travel&&p.perch) drawGuide(c,game,time,reduce,imgs.chevron,liftOf(p))

    // Lights: windows, lanterns, candles. The art paints only lit pixels, the glow is added here.
    for (const [x, y, r, col] of art ? art.lights : [])
      if (visible(x, y, r)) glow(x, y, r, col, ((r > 65 ? 0.5 : 0.26) + 0.04 * Math.sin(time * 6 + x)) * 0.8)
    // Things the player can hit glow faintly cyan so they read as strikeable
    for (const site of CHAIN_SITES) {
      if (game.chainsCut.includes(site.id)) continue
      const hp = game.chainHp[site.id] ?? 3
      glow(site.x, site.y - 14, 44, '#ffda88', 0.14 + 0.05 * (3 - hp) + 0.04 * Math.sin(time * 4))
    }
    if (game.craneMetal && !game.craneMetal.used) {
      glow(CRANE_METAL.x, CRANE_METAL.y - 110, 56, '#56d0f0', 0.28 + 0.12 * Math.sin(time * 6))
    }
    if (game.stage === 'lock' && !game.lockkeeperDefeated && game.chamberFlooded) {
      for (const plat of game.lockPlatforms || [])
        if (!plat.dropped) glow(plat.x, plat.y - 112, 40, '#56d0f0', 0.3 + 0.12 * Math.sin(time * 5))
    }
    if (game.lockkeeperDefeated && !game.lockOpen) {
      glow(LOCK_TOWER.x - 36, LOCK_TOWER.y - 143, 62, '#ffda88', 0.5 + 0.2 * Math.sin(time * 5))
    }
    void LOCK_WINCH

    // Ironhold baseline overcast tint
    const wash = c.createLinearGradient(left, top, right, bottom)
    wash.addColorStop(0, '#5d7c9826')
    wash.addColorStop(0.55, '#2b3a4f1c')
    wash.addColorStop(1, '#0d152266')
    c.fillStyle = wash
    c.fillRect(left, top, w, h)

    if (art) art.drawDrizzle(c, vw, time, reduce, game.stage === 'boat')

    drawEffects(dt)
    if (travel) drawPassage(c, travel, time)
    c.setTransform(1, 0, 0, 1, 0, 0)
    return { left, top }
  }
  function draw(game, dt, instant = false, travel = null) {
    t += dt
    drawnSword = false
    drawnShutter = -1
    if (game.campaign) {
      const p = game.player
      const f = instant ? 1 : 1 - Math.exp(-dt * 9)
      view.x += (p.x + Math.min(98, canvas.width * 0.14) - view.x) * f
      view.y += (p.y - 34 - view.y) * f
      left = Math.round(view.x - canvas.width / 2)
      top = Math.round(view.y - canvas.height / 2)
      right = left + canvas.width
      bottom = top + canvas.height
      c.setTransform(1, 0, 0, 1, -left, -top)
      c.imageSmoothingEnabled = false
      activeLights = []
      drawCampaignTerrain(c, game, { left, top, right, bottom }, imgs, reduce ? 0 : t)
      const crew = game.escort ? [game.escort] : []
      if (game.chapter === 8 && !game.memory) crew.push(...game.fieldRiders)
      if (game.sled) {
        crew.push(game.sled)
        if (game.sled.hitched) {
          line(game.sled.x, game.sled.y - 9, p.x, p.y - 21, '#211d1a', 4)
          line(game.sled.x, game.sled.y - 9, p.x, p.y - 21, '#d6ba84', 2)
        }
      }
      for (const a of [p, ...game.enemies, ...crew].sort((a, b) => a.y - b.y)) {
        if (a.fieldRider) {
          drawFieldRider(c,a,reduce?0:t)
          continue
        }
        if (a === game.sled) {
          drawGrainSled(c, a)
          continue
        }
        oval(a.x, a.y, 22, 8, '#16152480')
        if (a===game.escort) {
          drawCampaignWalker(c,{player:a,data:{role:a.role||'Danek'}},imgs,reduce?0:t)
          continue
        }
        if (a === p && game.data.unarmed && drawCampaignWalker(c, game, imgs, reduce ? 0 : t))
          continue
        const mirrored = a.campaignBoss && game.chapter === 12
        actor(a, a === p || mirrored, true)
        if (mirrored) {
          c.save()
          c.filter = 'hue-rotate(24deg) saturate(72%) brightness(85%)'
        }
        actor(a, a === p || mirrored)
        if (mirrored) c.restore()
        if(a===p&&game.stair?.carry>=0)
          drawAssayWeight(c,p.x+(p.fx<0?-14:14),p.y-15,STAIR_WEIGHTS[game.stair.carry].load)
        if(a===p&&game.carryingTimber){
          const x=p.x-42,y=p.y-33
          box(x,y,84,15,'#554034')
          box(x,y,84,4,'#c3a27a')
          box(x+2,y+7,80,2,'#967452')
          box(x+10,y-1,5,17,'#63544a')
          box(x+69,y-1,5,17,'#63544a')
        }
        if (a === p && game.carriedLamp) {
          // The light is visibly kept in Kael's free hand, in front of the
          // existing actor sprite. The lamp is not an extra HUD icon.
          const x=p.x+(p.fx<0?19:-19),y=p.y-29
          box(x-2,y-14,4,5,'#b99b6a')
          box(x-7,y-9,14,14,'#463a36')
          box(x-6,y-8,12,2,'#bc9d6e')
          box(x-4,y-5,8,8,'#efb96a')
          box(x-2,y-3,4,5,'#ffe1a1')
          box(x-1,y-6,2,10,'#7d684f')
          box(x-7,y+4,14,2,'#ad9067')
        }
        if (a === p && game.beat?.kind === 'ember') {
          const x = p.x + 11, y = p.y - 19
          oval(x, y + 4, 9, 4, '#22202a')
          box(x - 7, y, 14, 4, '#806949')
          box(x - 6, y - 2, 12, 2, '#b49a74')
          box(x - 5, y - 2, Math.ceil(10 * game.heat), 2, '#ffc47c')
          if (game.heat > 0 && !p.guard) box(x + 1, y - 5, 2, 2, '#e4a15e')
        }
      }
      for (const rod of game.rods) {
        if (rod.dead) continue
        box(rod.x - 2, rod.y - 22, 4, 23, '#cfb48f')
        glow(rod.x, rod.y - 21, 20, blue, 0.65)
      }
      drawEffects(dt)
      c.setTransform(1, 0, 0, 1, 0, 0)
      return { left, top }
    }
    if (game.interlude) return drawInterlude(c, game, dt, instant)
    if (game.ironhold) return drawIronhold(game, dt, instant, travel)
    const p = travel?.actor ?? game.player,
      w = canvas.width,
      h = canvas.height
    const f = instant || travel ? 1 : 1 - Math.exp(-dt * 9)
    view.x += (p.x - view.x) * f
    view.y += (p.y - 34 - view.y) * f
    shake *= Math.exp(-dt * 12)
    left = Math.round(view.x - w / 2 + shake * (Math.random() - 0.5))
    top = Math.round(view.y - h / 2 + shake * (Math.random() - 0.5))
    right = left + w
    bottom = top + h
    c.setTransform(1, 0, 0, 1, -left, -top)
    c.imageSmoothingEnabled = false
    prepareClassic(game)
    const forest = game.woods,
      terrain = forest ? woodGround : ground
    activeLights = forest ? forestLights : lights
    // Copy only the visible integer-aligned ground pixels. Preserve the old
    // behavior at map edges (the source is clipped, not stretched).
    const tx = -terrain.width / 2, ty = -terrain.height / 2
    const gx = Math.max(left, tx), gy = Math.max(top, ty)
    const gw = Math.min(right, tx + terrain.width) - gx
    const gh = Math.min(bottom, ty + terrain.height) - gy
    if (gw > 0 && gh > 0)
      c.drawImage(terrain, gx - tx, gy - ty, gw, gh, gx, gy, gw, gh)

    let time = reduce ? 0 : t
    if (forest) drawFordRipples(c,time,left,right,top,bottom)
    const near = !travel && !!shutterProp && shutterNear(game.player, shutterProp.window)
    const shut = forest ? null : stepShutter(shutter, game, near, dt, reduce)
    for (const [x, y, s] of forest ? [] : ripples) {
      if (!visible(x, y) || onBridge(x, y)) continue
      let u = (time * 0.38 + s) % 1
      if (u < 0.61) box(x + u * 19, y + u * 8, Math.ceil(Math.sin(u * 5.1) * 12), 1, '#e0ffed93')
    }
    // The grave changes sprite when the marker is pulled, so re-measure renamed props.
    if (forest) for (const p of woodProps) if (p.measured !== p.name) measure(p)
    let list = (forest ? woodProps : props).filter((o) => {
      if (!o.w) return o.x > left - 80 && o.x < right + 80 && o.y >= top - 40 && o.y < bottom + 60
      if (o.y < top - 40 || o.y >= bottom + 410) return false
      const padX = Math.max(o.ax, o.w - o.ax) + 12
      const shadowReach = o.ay + 12
      return o.x + padX + shadowReach >= left && o.x - padX <= right
    })
    const sun = 0.81 + Math.sin(time * 0.065) * 0.16
    const groundAlpha = c.globalAlpha
    c.globalAlpha = 0.33
    for (const o of list) {
      const { x, y, name, w, h, ax, ay } = o
      if (!w || y > bottom + 20) continue
      if (x - ax > right + 160 || x - ax + w + ay < left) continue
      const lift = ['tavern', 'cottage', 'bakehouse'].includes(name) ? w * 0.17 : 0
      const flip = o.flip ? -1 : 1
      // Reject the exact transformed rectangle (with a conservative pixel
      // margin), rather than submitting off-screen shadows to the renderer.
      const a = -ax * flip, b = (w - ax) * flip
      if (x + Math.max(a, b) + sun * ay < left - 2 ||
          x + Math.min(a, b) + sun * (ay - h) > right + 2 ||
          y - lift + 0.29 * ay < top - 2 ||
          y - lift + 0.29 * (ay - h) > bottom + 2) continue
      c.setTransform(flip, 0, -sun, -0.29, x - left, y - lift - top)
      c.drawImage(shade[o.sprite], -ax, -ay, w, h)
    }
    c.setTransform(1, 0, 0, 1, -left, -top)
    c.globalAlpha = groundAlpha
    if (!travel) drawGuide(c, game, time, reduce, imgs.chevron)
    if(forest&&visible(TRAIL_HORN.x,TRAIL_HORN.y))list.push({...TRAIL_HORN,pilgrimHorn:true})
    if(!forest&&game.road&&right>540&&left<920&&bottom>-550&&top<-90)list.push(...outworkDrawItems(game.road))
    if (!forest && game.road && ['bridge', ...EASTWATCH_STAGES, 'captain', 'orders'].includes(game.road) &&
        right > 720 && left < 1120) {
      const open = gateReleased(game.road)
      // The watchyard has a physical post line and a weighted plate on the south lane.
      const plate=CART_PLATE
      oval(plate.x,plate.y,32,14,'#392c286a')
      box(plate.x-23,plate.y-11,46,23,'#615047')
      box(plate.x-19,plate.y-9,38,19,open?'#ae8b54':'#827365')
      for(let i=0;i<5;i++) line(plate.x-18+i*8,plate.y-8,plate.x-14+i*8,plate.y+8,'#4e4036',2)
      line(plate.x,plate.y+14,GATE.x-15,GATE.bottom-25,'#69513d',3)
      const cart=game.cart ?? (open ? CART_PLATE : CART_START)
      list.push({...cart,eastwatchCart:true})
      // Mud-polished wheel ruts identify the approach rather than adding another control.
      for(let i=0;i<8;i++) {
        const x=CART_START.x-42+i*18
        for(const side of [-1,1]) line(x,CART_START.y+side*13,x+13,CART_START.y+side*13,'#6d553c92',2)
      }
      for(let y=GATE.top;y<=GATE.bottom;y+=28) {
        const middle=Math.abs(y-GATE.y)<GATE.gap
        if(middle && open) continue
        const height=middle?33:45
        const x=gateLineX(y)
        box(x-7,y-height,12,height+4,'#513b35')
        box(x-5,y-height,4,height,'#a1845a')
        if(middle) box(x-8,y-height+10,15,5,'#866e55')
        const next=y+28
        if(next<=GATE.bottom && (!open||Math.abs(next-GATE.y)>=GATE.gap)){
          line(x,y-height+17,gateLineX(next),next-height+17,'#75583e',5)
          line(x,y-12,gateLineX(next),next-12,'#513b35',4)
          if(middle) line(x,y-height+4,gateLineX(next),next-12,'#9c7950',3)
        }
      }
      for(const side of [-1,1]){
        const y=GATE.y+side*(GATE.gap+6)
        const x=gateLineX(y)
        box(x-10,y-67,20,69,'#382b28')
        box(x-6,y-68,6,67,'#b08e5b')
        box(x-16,y-73,32,7,'#765440')
      }
      // A watch rack, red pennant and lantern distinguish the north encounter.
      const w=WATCH_POST
      box(w.x-22,w.y-45,5,45,'#56413c')
      box(w.x+21,w.y-45,5,45,'#56413c')
      line(w.x-20,w.y-39,w.x+23,w.y-39,'#8d6b4a',4)
      box(w.x-12,w.y-38,27,17,'#713e45')
      box(w.x-8,w.y-34,19,2,'#c98b68')
      glow(w.x+34,w.y-29,35,warm,.31)
      box(w.x+30,w.y-31,6,13,'#eeb971')
    }
    if (!forest && game.road) {
      const active = game.road === 'defend'
      if (!game.open) {
        const k = 0.62 + 0.22 * Math.cos(time * 3)
        c.save()
        c.globalAlpha = k
        for (let i = 0; i < 4; i++)
          line(381, 15 - i * 10, 479, 64 - i * 10, i === 3 ? '#eefbff' : '#4bc8ff', 3)
        glow(430, 26, 65, blue, 0.53)
        c.restore()
      }
      list.push({ ...bell, bell: true })
      if (['rescue', 'courier'].includes(game.road)) list.push({ ...courier, courier: true })
      if (!game.open) {
        for (const resident of game.shelter?.residents ?? shelterBeforeBell)
          if (!resident.sheltered) list.push({ ...resident, resident:true })
      }
      if (active) {
        const { x, y } = bell
        oval(x, y, wardRadius, wardRadius / 1.55, '#2698e730')
        c.beginPath()
        c.ellipse(x, y, wardRadius, wardRadius / 1.55, 0, 0, TAU)
        c.strokeStyle = '#134b72'
        c.lineWidth = 5
        c.stroke()
        c.lineWidth = 2
        c.strokeStyle = '#84f7ff'
        c.stroke()
        c.beginPath()
        c.ellipse(
          x,
          y,
          wardRadius,
          wardRadius / 1.55,
          0,
          -Math.PI / 2,
          (TAU * game.charge) / chargeTime - Math.PI / 2,
        )
        c.strokeStyle = '#fff5aa'
        c.lineWidth = 4
        c.stroke()
      }
    }
    const actors = [p, ...game.enemies]
    if (forest && ['awakened', 'fallen'].includes(game.stage)) {
      actors.push({
        ...game.varric,
        boss: true,
        fx: -1,
        fy: 0,
        attack: 0,
        windup: 0,
        hp: 32,
        fallen: game.stage === 'fallen',
      })
    }
    for (const a of actors) {
      oval(a.x, a.y, 23, 8, '#1e142c66')
      actor(a, a === p, true)
      if (a.warning) drawAttackWarning(a.warning)
      else if (a.windup > 0) oval(a.x, a.y, 46, 25, '#f8533350')
      list.push({ x: a.x, y: a.y, a })
    }
    if (!forest) list.push({ ...(game.shelter?.mira ?? scout), npc: true })
    if (!forest && game.finished && game.woodsStage === 'complete') {
      list.push({ ...COAST_ROAD, coastSign: true })
    }
    if (game.wave === 3 && !game.finished) list.push({ ...orders, letter: true })
    list.sort((a, b) => a.y - b.y)
    for (const o of list) {
      if(o.pilgrimHorn){drawPilgrimHorn(c,game.trailAlerted);continue}
      if(o.outworkStone||o.outworkRail){drawOutworkItem(c,o);continue}
      if (o.eastwatchCart) {
        const {x,y}=o
        oval(x,y,30,10,'#2b261f75')
        const im=imgs.cart
        if(im) {
          const w=92,h=Math.round(im.height/im.width*w)
          c.drawImage(im,x-w/2,y-h*.86,w,h)
        }
        continue
      }
      if (o.coastSign) {
        const { x, y } = o
        oval(x, y, 22, 8, '#150c2766')
        box(x - 4, y - 54, 8, 56, '#5e4237')
        box(x - 24, y - 48, 48, 15, '#7c5a45')
        box(x - 22, y - 46, 44, 11, '#d8b06d')
        glow(x + 22, y - 40, 28, warm, 0.45 + 0.12 * Math.sin(time * 4))
        continue
      }
      if (o.bell) {
        const lit = game.open || game.road === 'defend'
        const { x, y } = o
        oval(x - 9, y - 4, 56, 20, '#12193562')
        c.save()
        if (p.y < y && p.y > y - 132 && Math.abs(p.x - x + 12) < 76) c.globalAlpha = 0.42
        c.drawImage(lit ? imgs.litbeacon : imgs.beacon, x - 79, y - 139)
        c.restore()
        if (lit) glow(x, y - 121, 47, blue, 0.48 + 0.13 * Math.sin(time * 4))
        continue
      }
      if (o.courier) {
        oval(o.x, o.y, 24, 8, '#150c2766')
        c.drawImage(imgs.survivor, o.x - 26, o.y - 47)
        continue
      }
      if (o.resident) {
        oval(o.x,o.y,15,5,'#1e142c66')
        drawResident(c,o)
        continue
      }
      if (o.npc) {
        const { x, y } = o
        oval(x, y, 18, 6, '#1e142c66')
        c.drawImage(imgs.mira, 144 * (Math.floor(time * 7) % 8), 0, 144, 144, x - 72, y - 110, 144, 144)
        if (game.road === 'mira' && Math.hypot(p.x - x, p.y - y) > 93) {
          box(x - 10, y - 83, 20, 11, '#302433')
          box(x - 8, y - 85, 16, 15, '#302433')
          box(x - 3, y - 71, 4, 4, '#302433')
          for (let j = -1; j <= 1; j++) box(x + j * 5 - 1, y - 79, 3, 3, '#ffeaac')
        }
        continue
      }
      if (o.letter) {
        const { x, y } = o
        glow(x, y, 45, warm, 0.45)
        box(x - 11, y - 7, 22, 14, '#553121')
        box(x - 10, y - 6, 20, 12, '#f7da95')
        line(x - 10, y - 6, x, y, '#8c5837')
        line(x, y, x + 10, y - 6, '#8c5837')
        box(x - 2, y - 1, 5, 4, '#ae292e')
        continue
      }
      if (o.a) {
        if (o.a.fallen) {
          c.drawImage(imgs.kneel, Math.round(o.a.x) - 104, Math.round(o.a.y) - 159, 208, 208)
        } else {
          c.save()
          if (travel && o.a === p) c.globalAlpha = travel.opacity
          actor(o.a, o.a === p)
          if(o.a.signalRunner)drawRunnerMark(c,o.a)
          c.restore()
        }
        continue
      }
      if (o.absent) continue
      if (!o.w) {
        rail(o)
        continue
      }
      let { x, y, name, w, h, ax, ay } = o
      const leftPad = name === 'gate' ? 80 : SWAY_PAD + 4
      const topPad = name === 'gate' ? 80 : 4
      if (x + Math.max(ax, w - ax) + leftPad < left || x - Math.max(ax, w - ax) - leftPad > right || y - ay + h < top || y - ay - topPad > bottom) {
        continue
      }
      const obscured = y > p.y + 3 && y - p.y < h - 12 && Math.abs(p.x - x) < w * 0.48 + 8
      o.opacity = (o.opacity ?? 1) + ((obscured ? 0.32 : 1) - (o.opacity ?? 1)) * Math.min(1, dt * 13)
      const propAlpha = c.globalAlpha
      c.globalAlpha = o.opacity
      const px = o.flip ? 0 : x, py = o.flip ? 0 : y
      if (o.flip) c.setTransform(-1, 0, 0, 1, x - left, y - top)
      if (!reduce && SWAY_TREES.has(name)) {
        const wind = Math.sin(time * 1.55 + x * 0.025) + 0.45 * Math.sin(time * 2.2 + y)
        const idx = Math.max(
          0,
          Math.min(SWAY_FRAMES - 1, Math.round(((wind + SWAY_MAX) / (SWAY_MAX * 2)) * (SWAY_FRAMES - 1))),
        )
        const frames = getSwayFrames(name, w, h)
        c.drawImage(frames[idx], px - ax - SWAY_PAD, py - ay)
      } else c.drawImage(imgs[o.sprite], px - ax, py - ay, w, h)
      if (o.sprite === 'narrative_house') {
        for (const layer of houseOverlays(game))
          if (imgs[layer]) {
            c.drawImage(imgs[layer], px - ax, py - ay, w, h)
            if (layer === 'narrative_sword_door') drawnSword = true
          }
      }
      if (o === shutterProp && shut && imgs.narrative_shutter_close) {
        // Same transform as the cottage; one 230x275 frame of the sheet covers the whole canvas.
        c.globalAlpha = o.opacity * shut.alpha
        c.drawImage(imgs.narrative_shutter_close, shut.frame * 230, 0, 230, 275, px - ax, py - ay, w, h)
        c.globalAlpha = o.opacity
        drawnShutter = shut.frame
      }
      if (o.chalk && imgs.narrative_chalk && doorMark[name]) {
        // The mark sits where the door is, but it is drawn the right way round: on a mirrored building the
        // flip is undone first (scaling by -1 again), and the x position is mirrored by hand.
        const [mx, my] = doorMark[name],
          k = o.scale,
          cx = mx * k - ax
        if (o.flip) c.setTransform(1, 0, 0, 1, x - left, y - top)
        c.drawImage(imgs.narrative_chalk, px + (o.flip ? -cx : cx) - 8 * k, py + my * k - ay - 9 * k, 16 * k, 18 * k)
      }
      if (o.flip) c.setTransform(1, 0, 0, 1, -left, -top)
      c.globalAlpha = propAlpha
      if (name === 'gate' && game.finished && (!forest || x < 0)) {
        drawPortal(c, x, y, time, travel?.power ?? 0, reduce, o.scale)
        glow(x, y - 67, 85, '#2cf5ff', 0.18)
      }
    }
    for (const [x, y] of forest ? [] : smoke) {
      for (let i = 0; i < 8; i++) {
        let v = (time * 0.18 + i / 8) % 1
        const sx = x + v * 50 + Math.sin(v * 8) * 9, sy = y - v * 119
        const rx = 6 + v * 13, ry = 6 + v * 11
        if (sx + rx < left - 2 || sx - rx > right + 2 || sy + ry < top - 2 || sy - ry > bottom + 2) continue
        c.globalAlpha = (1 - v) * 0.22
        oval(sx, sy, rx, ry, '#fff0cd')
      }
    }
    c.globalAlpha = 1
    c.drawImage(getWashSprite(forest), left, top, w, h)
    if (forest) {
      // Moonlit shafts behind drifting banks of ground fog.
      c.save()
      for (let i = -3; i < 5; i++) {
        const sx = i * 378 + Math.sin(i * 16 + time * 0.14) * 29
        if (sx + 380 < left || sx - 245 > right) continue
        c.drawImage(shaftSprite, sx - 245, -700, 625, 960)
      }
      c.scale(1, 0.21)
      for (let i = 0; i < 24; i++) {
        const x = ((i * 419 + time * 12) % 2800) - 1100,
          y = Math.sin(i * 13) * 1560
        if (!visible(x, y * 0.21, 320)) continue
        c.drawImage(mistSprite, x - 310, y - 310, 620, 620)
      }
      c.restore()
      glow(p.x, p.y - 42, 105, '#238aff', 0.18)
    }
    for (const lamp of activeLights) {
      const [x, y, r, col = warm] = lamp
      if (!visible(x, y, r)) continue
      const power = (r > 65 ? 0.6 : 0.26) + 0.045 * Math.sin(time * 6 + x)
      glow(x, y, r, col, lamp === shutterLamp ? power * shutterLight(shut) : power)
    }
    const prevComp = c.globalCompositeOperation
    for (let i = 0; i < 100; i++) {
      const u = (i * 731.44 + time * 9) % 1300,
        v = (i * 577.43 + time * 5) % 850
      let x = u + Math.floor((left + 1300 - u) / 1300) * 1300,
        y = v + Math.floor((top + 850 - v) / 850) * 850
      if (!visible(x, y)) continue
      const alpha = 0.55 + Math.sin(time * 2 + i) * 0.4
      c.globalAlpha = alpha
      box(x, y, 2, 2, forest ? '#acfff2' : '#fff5b4')
      if (forest) {
        c.globalCompositeOperation = 'lighter'
        c.globalAlpha = 0.3 * alpha
        c.drawImage(fireflyGlow, x - 10, y - 10, 20, 20)
        c.globalCompositeOperation = prevComp
      }
    }
    c.globalAlpha = 1
    for (const o of forest ? [] : foliage) {
      if (!visible(o.x, o.y, 260)) continue
      for (let j = 0; j < 5; j++) {
        const u = (time * 0.13 + j * 0.21 + Math.abs(o.x * 0.003)) % 1
        const x = o.x + Math.cos(j * 41) * 69 + u * 55 + Math.sin(u * 13) * 12,
          y = o.y - (1 - u) * 160
        box(x, y, 4, 2, o.name === 'oak' ? '#ffab30' : '#e4da48')
      }
    }
    drawEffects(dt)
    if (travel) drawPassage(c, travel, time)
    c.setTransform(1, 0, 0, 1, 0, 0)
    return { left, top }
  }
  function portrait(canvas, name) {
    if (drawCampaignSpeaker(canvas,name)) return true
    if (!imgs[name]) return false
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, 48, 48)
    if (name === 'ilse' && imgs.ilse_portrait) {
      // the 48 x 48 crop of the idle frame, offset (49, 43) like Mira
      ctx.drawImage(imgs.ilse_portrait, 0, 0)
      return true
    }
    const at = { mira: [49, 43], ilse: [49, 43], lockkeeper: [50, 27] }[name] ?? [50, 33]
    const [x, y] = at
    if (imgs[name].width >= 144 && imgs[name].height >= 144) {
      ctx.drawImage(imgs[name], x, y, 48, 48, 0, 0, 48, 48)
    } else {
      ctx.drawImage(imgs[name], 0, 0, imgs[name].width, imgs[name].height, 0, 0, 48, 48)
    }
    return true
  }
  // Shows a narrative picture (96x72) in the dialogue box. Returns false when it is not loaded.
  function inset(canvas, name) {
    const key = 'narrative_' + name
    if (!imgs[key]) return false
    canvas.width = 96
    canvas.height = 72
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, 96, 72)
    ctx.drawImage(imgs[key], 0, 0, 96, 72)
    return true
  }
  return {
    draw,
    prepareClassic,
    prepareDestination,
    stepDestination,
    cancelClassic,
    drawWaitingPassage,
    emit,
    portrait,
    inset,
    hasEffects: () => effects.length > 0,
    groundStats: () => art?.groundStats() ?? null,
    // What the last frame drew of the after-the-raid layers, for the browser check.
    narrative: () =>
      [drawnSword && 'sword', drawnShutter >= 0 && 'shutter' + drawnShutter].filter(Boolean).join(' '),
    reset() {
      dust.length = effects.length = 0
      shake = 0
    },
  }
}
