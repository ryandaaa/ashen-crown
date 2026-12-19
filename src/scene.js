import { drawPortal } from './portal.js'
import { drawPassage } from './travel.js'
import { makeGuide } from './guidance.js'
import { bell, courier, wardRadius, chargeTime } from './road.js'
import { woodland, woodProps } from './woods.js'
import { scout, orders } from './story.js'
import { landscape, props, lights, ripples, foliage, onBridge } from './world.js'
import {
  COAST_ROAD,
  WALL_TITLE,
  MEMORIAL_WALL,
  WALL_NAMES,
  CHALKED_DOOR,
  NOTICE_BOARD,
  CANDLE_SELLER,
  FERRY_HOUSE,
  ILSE_SPOT,
  FERRY_STEPS,
  BOAT_SPOT,
  KING_SHIP,
  CRANE_BASE,
  CRANE_GANTRY,
  CRANE_METAL,
  CHAIN_SITES,
  IRONHOLD_OBSTACLES,
  LOCK_GATE_X,
  LOCK_TOWER,
  LOCK_WINCH,
  IRONHOLD_ENTRY,
} from './ironhold.js'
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
export const spriteURL = (name) => globalThis.ashenSprites?.[name] ?? '/art/' + name + '.png'
// Narrative art from art/narrative.md. Each entry is optional. Until a PNG exists, the
// logical name falls back to an existing sprite, or is skipped.
const narrativeSprites = {
  bakehouse: 'narrative_house',
  grave: 'narrative_grave',
  gravePulled: 'narrative_grave_pulled',
}
const narrativeFallback = { bakehouse: 'cottage', grave: 'rock', gravePulled: '' }
const narrativeFiles =
  'narrative_house narrative_house_gap narrative_house_open narrative_window_peek narrative_window_open narrative_chalk narrative_knock narrative_grave narrative_grave_pulled narrative_patch'
const ironholdFiles =
  'ironhold_causeway ironhold_buildings ironhold_tide ironhold_puddle ironhold_lock ironhold_tower ironhold_chain ironhold_crane ironhold_wall ironhold_notice ironhold_boat ironhold_ship ilse lockkeeper netter hookman guard_sergeant fx_net fx_drizzle fx_conduct'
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
// The bakehouse door and window layers, chosen from the chapter stage.
function houseOverlays(game) {
  if (game.woods) return []
  switch (game.road) {
    case 'bell':
      return ['narrative_house_gap']
    case 'defend':
      return ['narrative_house_gap', 'narrative_window_peek']
    case 'bridge':
    case 'captain':
    case 'orders':
      return ['narrative_house_open', 'narrative_window_open']
    default:
      return []
  }
}

export function makeScene(canvas) {
  const drawGuide = makeGuide()
  const c = canvas.getContext('2d', { alpha: false })
  const ground = landscape(),
    woodGround = woodland()
  const forestLights = []
  let activeLights = lights
  const effects = [],
    dust = [],
    smoke = []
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
  function glow(x, y, r, color, power = 1) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(0.35, color + '80')
    g.addColorStop(1, color + '00')
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = Math.min(power, 1)
    c.fillStyle = g
    c.fillRect(x - r, y - r, 2 * r, 2 * r)
    c.restore()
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
  for (const p of [...props, ...woodProps]) {
    let { x, y, name: n, scale: s, flip } = p
    if (n === 'rail' || n === 'fence') continue
    measure(p)
    const im = imgs[p.sprite]
    if (chalked.some(([cx, cy]) => cx === x && cy === y) && (n === 'cottage' || n === 'tavern'))
      p.chalk = true
    if (n === 'brazier') forestLights.push([x, y - 46 * s, 96, warm])
    if (n === 'shrine') forestLights.push([x, y - 94 * s, 108, '#20dffe'])
    if (n === 'cap' && s > 0.72) forestLights.push([x, y - 20 * s, 34, '#22e6c2'])
    if (n === 'gate') forestLights.push([x - 16 * s, y - 168 * s, 62, '#2dbbff'])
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
        lights.push([x + (dx - im.width / 2) * s * (flip ? -1 : 1), y - p.h + dy * s, 54])
      }
    }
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
  const actorFields = new WeakMap()
  function actor(a, hero, shadow = false) {
    let s = actorFields.get(a) || { dir: 1, back: false }
    if (Math.abs(a.fx) > 0.1) s.dir = a.fx < 0 ? -1 : 1
    if (a.moving || a.attack > 0 || a.windup > 0) s.back = a.fy < -0.18
    actorFields.set(a, s)
    const x = Math.round(a.x),
      y = Math.round(a.y)
    let row = a.attack > 0 || a.windup > 0 ? 2 : a.moving ? 1 : 0
    const frame =
      a.windup > 0
        ? 1
        : row === 2
          ? Math.min(7, Math.max(0, Math.floor(((0.34 - a.attack) * 8) / 0.34)))
          : Math.floor(t * (row === 1 ? (a.sprinting ? 17 : 13) : 7)) % 8
    if (s.back) row += 3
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
      c.translate(x, y)
      c.transform(s.dir, 0, -dx, -dy, 0, 0)
      if (a.boss) c.scale(1.45, 1.45)
      if (a.warden) c.scale(1.18, 1.18)
      c.globalAlpha = 0.34
      c.drawImage(
        hero ? shade.kael : a.boss ? shade.varric : a.warden ? shade.warden : shade.guard,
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
    c.translate(x, y)
    c.scale(s.dir, 1)
    if (a.boss) c.scale(1.45, 1.45)
    if (a.warden) c.scale(1.18, 1.18)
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
    if (a.hit > 0 || (hero && a.invuln > 0 && a.dash <= 0)) c.filter = 'brightness(1.65)'
    const sheet = hero
      ? imgs.kael
      : a.lockkeeper
        ? imgs.warden
        : a.boss
          ? imgs.varric
          : a.warden
            ? imgs.warden
            : imgs.guard
    c.drawImage(sheet, frame * 144, row * 144, 144, 144, -72, -110, 144, 144)
    c.restore()
    if (hero) {
      glow(x + 34 * s.dir, y - 44, 30, blue, 0.28 + 0.07 * Math.sin(6 * t))
      if (a.netted > 0) {
        c.save()
        c.strokeStyle = '#d8c898'
        c.lineWidth = 1.5
        for (let i = -18; i <= 18; i += 9) {
          line(x + i, y - 62, x + i + 8, y - 10, '#d8c898aa', 1.5)
          line(x + i + 8, y - 62, x + i, y - 10, '#b09c70aa', 1.5)
        }
        c.restore()
      }
      if (a.guard) {
        c.beginPath()
        c.ellipse(x, y - 31, 43, 47, 0, 0, TAU)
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
            box(x - 17 + 12 * i, y - 100, 11, 6, '#132139')
            box(x - 16 + 12 * i, y - 99, 9, 4, i < a.shield ? '#80ebff' : '#465671')
          }
        }
        if (a.lockkeeper && a.onPlatform) {
          glow(x, y - 20, 44, '#56d0f0', 0.28)
        }
        if (a.windup > 0) glow(x + 28 * s.dir, y - 54, 48, warm, 0.47)
        return
      }
      if (a.boss) {
        if (a.windup > 0 || a.hp <= 16)
          glow(x + 38 * s.dir, y - 75, 68, warm, a.windup > 0 ? 0.65 : 0.27)
        return
      }
      // Role accessories for Chapter 3 harbor enemies
      if (a.netter) {
        box(x + 12 * s.dir - 6, y - 48, 12, 10, '#7d6a4c')
        line(x + 12 * s.dir - 5, y - 47, x + 12 * s.dir + 5, y - 39, '#f2e6b8', 1)
        line(x + 12 * s.dir + 5, y - 47, x + 12 * s.dir - 5, y - 39, '#f2e6b8', 1)
      }
      if (a.hookman) {
        const len = a.poleBroken ? 18 : 42
        line(x + 10 * s.dir, y - 38, x + (10 + len) * s.dir, y - 52, '#a3a1aa', 3)
        if (!a.poleBroken) {
          c.beginPath()
          c.arc(x + (10 + len) * s.dir, y - 56, 6, 0, Math.PI, true)
          c.strokeStyle = '#d0cfd4'
          c.lineWidth = 2
          c.stroke()
        }
      }
      if (a.sergeant) {
        // Gold rank epaulets and high-guard glint
        box(x - 14, y - 62, 7, 5, '#f2bc68')
        box(x + 7, y - 62, 7, 5, '#f2bc68')
        if (a.highGuard) {
          line(x + 16 * s.dir, y - 76, x + 18 * s.dir, y - 34, '#c1faff', 3)
        }
      }
      box(x - 19, y - 82, 38, 5, '#26182b')
      box(x - 18, y - 81, Math.ceil((36 * a.hp) / a.maxHp), 3, a.sergeant ? '#f2bc68' : '#e54e40')
      if (a.windup > 0) {
        glow(x, y - 50, 52, '#ff562d', 0.55)
        box(x - 1, y - 98, 3, 9, '#ffdc68')
        box(x - 1, y - 87, 3, 3, '#ffdc68')
      }
    }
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
      }[type]
      if (!life || !Number.isFinite(x + y)) continue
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
      } else if (type === 'block' || type === 'break') {
        glow(x, y - 44, 70, '#71deff', 0.68 * (1 - k))
        for (let j = 0; j < 10; j++) {
          const l = type === 'break' ? k * 83 : k * 33
          box(x + Math.cos(j * 1.9) * l, y - 44 + Math.sin(j * 1.9) * l, 5, 4, '#bbfbff')
        }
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
      } else if (type === 'net') {
        const nx = x + (tx - x) * k
        const ny = y - 28 + (ty - y) * k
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
  function drawIronhold(game, dt, instant, travel) {
    const p = travel?.actor ?? game.player,
      w = canvas.width,
      h = canvas.height
    const focus =
      game.stage === 'boat'
        ? { x: (BOAT_SPOT.x + KING_SHIP.x) / 2, y: (BOAT_SPOT.y + KING_SHIP.y) / 2 + 25 }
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

    // Surrounding overcast harbor sea
    box(left - 20, top - 20, w + 40, h + 40, '#102131')
    for (let i = 0; i < 40; i++) {
      const rx = left + ((i * 197 + Math.floor(time * 18)) % (w + 160)) - 80
      const ry = top + ((i * 89) % (h + 40)) - 20
      box(rx, ry, 28 + (i % 4) * 12, 2, '#1d3c5288')
    }

    // Wet sand shelf under causeway
    box(-1265, -135, 920, 270, '#3b363c')
    box(-1255, -120, 900, 240, '#524a4a')
    // Causeway flagstones
    box(-1245, -72, 885, 144, '#343f55')
    for (let x = -1240; x < -365; x += 48) {
      for (let y = -68; y < 68; y += 34) {
        const tone = (x / 48 + y / 34) & 1 ? '#4a5b72' : '#405066'
        box(x + 2, y + 2, 44, 30, tone)
        box(x + 2, y + 2, 44, 2, '#6a809655')
      }
    }

    // Harbour square elevated stone plaza (dry at all tide levels)
    box(-375, -260, 610, 515, '#242a3d')
    box(-365, -245, 590, 490, '#44546b')
    for (let x = -360; x < 220; x += 56) {
      for (let y = -240; y < 236; y += 44) {
        const tone = (x / 56 + y / 44) & 1 ? '#4a5b72' : '#53657b'
        box(x + 2, y + 2, 52, 40, tone)
        box(x + 2, y + 2, 52, 2, '#93a9b844')
      }
    }

    // Ferry terrace & dock steps
    box(215, -238, 315, 472, '#2e2028')
    box(220, -225, 302, 450, '#44302f')
    for (let y = -220; y < 220; y += 22) {
      box(224, y, 294, 18, y % 44 === 0 ? '#5e4237' : '#503730')
      box(224, y, 294, 2, '#7c5a4566')
    }
    // Wooden ferry steps descending into bay water
    for (let s = 0; s < 5; s++) {
      box(316, 182 + s * 10, 88, 9, s % 2 ? '#5e4237' : '#7c5a45')
    }

    // Lower harbour basin (lowest ground; floods progressively at tide 1, 2, 3)
    box(515, -478, 1020, 956, '#1d2236')
    box(520, -470, 1010, 940, '#36435a')
    for (let x = 526; x < 1520; x += 64) {
      for (let y = -464; y < 460; y += 52) {
        box(x + 2, y + 2, 60, 48, (x / 64 + y / 52) & 1 ? '#3a4860' : '#313d52')
      }
    }
    // Raised dry warehouse crate aisle label & crane yard framing
    box(580, -450, 475, 250, '#2a344955')
    // Crane gantry deck (walkable elevated timber bridge)
    box(CRANE_GANTRY.x, CRANE_GANTRY.y, CRANE_GANTRY.w, CRANE_GANTRY.h, '#44302f')
    for (let gx = CRANE_GANTRY.x; gx < CRANE_GANTRY.x + CRANE_GANTRY.w; gx += 18) {
      box(gx + 2, CRANE_GANTRY.y + 3, 14, CRANE_GANTRY.h - 6, '#7c5a45')
    }
    box(CRANE_GANTRY.x, CRANE_GANTRY.y, CRANE_GANTRY.w, 4, '#9a7656')
    box(CRANE_GANTRY.x, CRANE_GANTRY.y + CRANE_GANTRY.h - 4, CRANE_GANTRY.w, 4, '#2e2028')

    // Sea-lock chamber & lock tower floor
    box(LOCK_GATE_X, -242, 1025, 484, '#1d2236')
    box(LOCK_GATE_X, -230, 1012, 460, '#343f55')
    for (let x = LOCK_GATE_X + 8; x < 2525; x += 64) {
      for (let y = -222; y < 222; y += 48) {
        box(x + 2, y + 2, 60, 44, (x / 64 + y / 48) & 1 ? '#414f66' : '#39465c')
      }
    }
    // Chamber walkways (north & south)
    box(1615, -222, 690, 48, '#53657b')
    box(1615, 174, 690, 48, '#53657b')

    // Active water polygons from Tide (puddles level 0, harbour tide 1-3, flooded lock chamber)
    if (game.tide) {
      const bodies = game.tide.activeBodies()
      for (let i = bodies.length - 1; i >= 0; i--) {
        const body = bodies[i]
        const pts = body.points
        if (pts.length < 3) continue
        c.save()
        c.beginPath()
        c.moveTo(pts[0].x, pts[0].y)
        for (let k = 1; k < pts.length; k++) c.lineTo(pts[k].x, pts[k].y)
        c.closePath()
        const isPuddle = body.id.startsWith('causeway')
        const isChamber = body.id === 'lock-chamber'
        const depthFill = isPuddle
          ? '#255068c8'
          : isChamber
            ? '#1b3a50d4'
            : body.level >= 3
              ? '#14293ddb'
              : body.level === 2
                ? '#1b3a50cc'
                : '#255068b8'
        c.fillStyle = depthFill
        c.fill()
        c.lineWidth = isPuddle ? 3 : 5
        c.strokeStyle = isPuddle ? '#5a95a5cc' : '#93c6c999'
        c.stroke()
        c.clip()
        // Subtle water shimmer bands
        const minX = Math.min(...pts.map((pt) => pt.x))
        const maxX = Math.max(...pts.map((pt) => pt.x))
        const minY = Math.min(...pts.map((pt) => pt.y))
        const maxY = Math.max(...pts.map((pt) => pt.y))
        for (let wy = minY + 12; wy < maxY; wy += 28) {
          for (let wx = minX + 14; wx < maxX; wx += 74) {
            const ox = wx + Math.sin(time * 2.1 + wy * 0.08) * 14
            box(ox, wy, 30, 2, '#93c6c966')
          }
        }
        // Subtle eastward current streaks in lock chamber during phase 3
        const boss = game.enemies.find((e) => e.lockkeeper)
        if (isChamber && boss && boss.phase >= 3) {
          for (let cy = minY + 18; cy < maxY - 12; cy += 30) {
            const cx = minX + ((time * 140 + cy * 7) % (maxX - minX))
            box(cx, cy, 42, 3, '#d4efec88')
          }
        }
        c.restore()
      }
    }

    // Golden ground arrows
    if (!travel && game.stage !== 'boat') drawGuide(c, game, time, reduce, imgs.chevron)

    // Sea-lock outer timber gate
    if (!game.gateOpen) {
      box(LOCK_GATE_X - 10, -225, 22, 450, '#2e2028')
      box(LOCK_GATE_X - 6, -220, 14, 440, '#5e4237')
      for (let gy = -180; gy <= 180; gy += 60) {
        box(LOCK_GATE_X - 12, gy, 26, 8, '#7a7882')
      }
      glow(LOCK_GATE_X, 0, 56, '#ff913b', 0.25)
    } else {
      // Open gate leaves swung back against walls
      box(LOCK_GATE_X - 8, -225, 58, 18, '#5e4237')
      box(LOCK_GATE_X - 8, 207, 58, 18, '#5e4237')
    }

    // Lockkeeper chain-hung platforms inside sea-lock chamber
    if (game.stage === 'lock' || game.chamberFlooded) {
      for (const plat of game.lockPlatforms || []) {
        c.save()
        if (plat.dropped) {
          box(plat.x - 44, plat.y - 22, 88, 44, '#242a3d99')
          box(plat.x - 40, plat.y - 18, 80, 36, '#3a4860aa')
          line(plat.chainX, plat.chainY - 28, plat.chainX, plat.chainY - 4, '#56545f', 4)
        } else {
          // Elevated hanging platform with glowing cyan chain target
          oval(plat.x, plat.y + 18, 44, 16, '#0d152299')
          line(plat.x, plat.y - 78, plat.x, plat.y - 22, '#aaf4ff', 4)
          line(plat.x, plat.y - 78, plat.x, plat.y - 22, '#d0cfd4', 2)
          box(plat.x - 46, plat.y - 26, 92, 48, '#2e2028')
          box(plat.x - 42, plat.y - 22, 84, 40, '#7c5a45')
          box(plat.x - 42, plat.y - 22, 84, 4, '#d99a52')
          glow(plat.x, plat.y - 46, 28, '#56d0f0', 0.4 + 0.15 * Math.sin(time * 5))
        }
        c.restore()
      }
    }

    // Three sea-lock chains in lower harbour (warehouse, crane yard, east quay)
    for (const site of CHAIN_SITES) {
      const cut = game.chainsCut.includes(site.id)
      const hp = game.chainHp[site.id] ?? 3
      oval(site.x, site.y + 6, 22, 9, '#16142788')
      // Stone anchor bollard
      box(site.x - 10, site.y - 14, 20, 22, '#242a3d')
      box(site.x - 8, site.y - 12, 16, 16, '#6a8096')
      if (!cut) {
        line(site.x, site.y - 68, site.x, site.y - 6, '#14131d', 9)
        line(site.x, site.y - 68, site.x, site.y - 6, '#d0cfd4', 5)
        for (let ly = -60; ly <= -12; ly += 12) {
          box(site.x - 4, site.y + ly, 8, 5, '#a3a1aa')
        }
        glow(site.x, site.y - 36, 36, '#ffda88', 0.25 + 0.1 * Math.sin(time * 4))
        // Chain HP pips
        for (let k = 0; k < 3; k++) {
          box(site.x - 14 + k * 10, site.y - 82, 8, 5, k < hp ? '#ffda88' : '#262531')
        }
      } else {
        // Broken stub
        line(site.x - 6, site.y - 10, site.x + 8, site.y + 2, '#56545f', 4)
      }
    }

    // Single-use crane chain metal conductor in crane yard
    if (game.craneMetal) {
      const spent = game.craneMetal.used
      line(CRANE_METAL.x, CRANE_METAL.y - 115, CRANE_METAL.x, CRANE_METAL.y - 8, spent ? '#3b3a47' : '#aaf4ff', 5)
      box(CRANE_METAL.x - 9, CRANE_METAL.y - 18, 18, 16, spent ? '#3b3a47' : '#7a7882')
      if (!spent) {
        glow(CRANE_METAL.x, CRANE_METAL.y - 38, 42, '#56d0f0', 0.45 + 0.2 * Math.sin(time * 6))
      }
    }

    // Coast road return signpost
    box(IRONHOLD_ENTRY.x - 4, IRONHOLD_ENTRY.y - 52, 8, 54, '#5e4237')
    box(IRONHOLD_ENTRY.x - 22, IRONHOLD_ENTRY.y - 46, 44, 14, '#7c5a45')
    box(IRONHOLD_ENTRY.x - 20, IRONHOLD_ENTRY.y - 44, 40, 10, '#9a7656')

    // Lock tower winch crank
    box(LOCK_WINCH.x - 14, LOCK_WINCH.y - 46, 28, 48, '#262531')
    box(LOCK_WINCH.x - 10, LOCK_WINCH.y - 42, 20, 40, '#56545f')
    c.beginPath()
    c.arc(LOCK_WINCH.x, LOCK_WINCH.y - 26, 16, 0, TAU)
    c.strokeStyle = game.lockkeeperDefeated && !game.lockOpen ? '#ffda88' : '#a3a1aa'
    c.lineWidth = 4
    c.stroke()
    if (game.lockkeeperDefeated && !game.lockOpen) {
      glow(LOCK_WINCH.x, LOCK_WINCH.y - 26, 48, '#ffda88', 0.45 + 0.2 * Math.sin(time * 5))
    }

    // King's Ship silhouette with three stern lanterns (distant open bay, drawn behind boat)
    const sx = KING_SHIP.x, sy = KING_SHIP.y
    c.save()
    c.translate(sx, sy + Math.sin(time * 1.4) * 3)
    // Hull silhouette
    c.beginPath()
    c.moveTo(-125, -24)
    c.lineTo(130, -36)
    c.lineTo(118, 22)
    c.lineTo(-98, 26)
    c.closePath()
    c.fillStyle = '#0d1522'
    c.fill()
    // Subtle rim highlight so silhouette reads clearly against the dark bay
    c.strokeStyle = '#243a4f'
    c.lineWidth = 2
    c.stroke()
    // Masts & furled sails
    box(-42, -138, 8, 114, '#0d1522')
    box(46, -152, 8, 118, '#0d1522')
    box(-88, -108, 96, 16, '#141d2c')
    box(4, -122, 92, 18, '#141d2c')
    // Three glowing stern lanterns
    for (const [lx, ly] of [
      [108, -28],
      [94, -16],
      [120, -14],
    ]) {
      box(lx - 3, ly - 4, 6, 8, '#ffc46a')
      glow(lx, ly, 36, '#ff913b', 0.72 + 0.12 * Math.sin(time * 5 + lx))
    }
    c.restore()

    // Obstacles (crates, barrels, crane post)
    const drawList = []
    for (const o of IRONHOLD_OBSTACLES) {
      if (o.name === 'crate' || o.name === 'barrel') {
        drawList.push({ y: o.y, kind: 'prop', o })
      }
    }

    // Memorial wall (with 13 plaques + title + wax candles)
    drawList.push({ y: MEMORIAL_WALL.y, kind: 'wall' })
    // Chalked harbour building (silent, no prompt)
    drawList.push({ y: CHALKED_DOOR.y, kind: 'chalkBuilding' })
    // Notice board
    drawList.push({ y: NOTICE_BOARD.y, kind: 'notice' })
    // Ferry house
    drawList.push({ y: FERRY_HOUSE.y, kind: 'ferryhouse' })
    // Lock tower
    drawList.push({ y: LOCK_TOWER.y - 35, kind: 'tower' })
    // Harbour crane mast
    drawList.push({ y: CRANE_BASE.y - 45, kind: 'crane' })
    // Rowboat at the ferry steps
    drawList.push({ y: BOAT_SPOT.y, kind: 'boat' })
    // Candle seller glow on ground
    drawList.push({ y: CANDLE_SELLER.y, kind: 'candles' })
    // Ferrywoman / Ilse
    if (game.stage !== 'boat') drawList.push({ y: ILSE_SPOT.y, kind: 'ilse', x: ILSE_SPOT.x })
    // Defeated Lockkeeper sitting in the water
    if (game.lockkeeperDefeated && game.lockkeeperBody) {
      drawList.push({ y: game.lockkeeperBody.y, kind: 'lockDown', ...game.lockkeeperBody })
    }

    // Actors
    const actors = game.stage === 'boat' ? [] : [p, ...game.enemies]
    for (const a of actors) {
      oval(a.x, a.y, 23, 8, '#16142777')
      actor(a, a === p, true)
      if (a.warning) {
        const { x, y, radius: r, progress: k } = a.warning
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
      drawList.push({ y: a.y, kind: 'actor', a })
    }

    drawList.sort((a, b) => a.y - b.y)

    for (const item of drawList) {
      if (item.kind === 'prop') {
        const { o } = item
        if (o.name === 'crate') {
          oval(o.x, o.y + 10, o.rx, o.ry * 0.5, '#16142766')
          box(o.x - o.rx, o.y - 34, o.rx * 2, 46, '#2e2028')
          box(o.x - o.rx + 3, o.y - 31, o.rx * 2 - 6, 40, '#7c5a45')
          line(o.x - o.rx + 4, o.y - 30, o.x + o.rx - 4, o.y + 8, '#44302f', 3)
          line(o.x + o.rx - 4, o.y - 30, o.x - o.rx + 4, o.y + 8, '#44302f', 3)
          box(o.x - o.rx + 3, o.y - 31, o.rx * 2 - 6, 5, '#9a7656')
        } else {
          oval(o.x, o.y + 6, 18, 8, '#16142766')
          box(o.x - 14, o.y - 26, 28, 34, '#44302f')
          box(o.x - 12, o.y - 24, 24, 30, '#5e4237')
          box(o.x - 14, o.y - 18, 28, 4, '#262531')
          box(o.x - 14, o.y - 4, 28, 4, '#262531')
        }
      } else if (item.kind === 'wall') {
        const wx = MEMORIAL_WALL.x - MEMORIAL_WALL.w / 2
        const wy = MEMORIAL_WALL.y - MEMORIAL_WALL.h
        box(wx - 4, wy - 4, MEMORIAL_WALL.w + 8, MEMORIAL_WALL.h + 10, '#161427')
        box(wx, wy, MEMORIAL_WALL.w, MEMORIAL_WALL.h, '#343f55')
        box(wx, wy, MEMORIAL_WALL.w, 12, '#6a8096')
        // Thirteen bronze/stone plaques along the wall face
        for (const plaque of WALL_NAMES) {
          const read = game.wallRead?.has(plaque.id)
          box(plaque.x - 10, MEMORIAL_WALL.y - 44, 20, 28, '#1d2236')
          box(plaque.x - 8, MEMORIAL_WALL.y - 42, 16, 24, plaque.id === 'kael' ? '#c6d8dc' : read ? '#93a9b8' : '#6a8096')
          box(plaque.x - 6, MEMORIAL_WALL.y - 34, 12, 2, '#161427')
          box(plaque.x - 6, MEMORIAL_WALL.y - 28, 12, 2, '#161427')
        }
        // Title carved along top when approaching
        if (Math.hypot(p.x - MEMORIAL_WALL.x, p.y - MEMORIAL_WALL.y) < 360) {
          c.save()
          c.font = 'bold 11px "Onest Variable", sans-serif'
          c.textAlign = 'center'
          c.fillStyle = '#ffda88'
          c.strokeStyle = '#161427'
          c.lineWidth = 3
          c.strokeText(WALL_TITLE, MEMORIAL_WALL.x, wy - 10)
          c.fillText(WALL_TITLE, MEMORIAL_WALL.x, wy - 10)
          c.restore()
        }
        // Nearest plaque name preview when standing right at a name
        let nearPlaque = null
        let bestD = 42
        for (const pl of WALL_NAMES) {
          const d = Math.hypot(p.x - pl.x, (p.y - pl.y) * 1.55)
          if (d < bestD) {
            bestD = d
            nearPlaque = pl
          }
        }
        if (nearPlaque) {
          c.save()
          c.font = 'bold 11px "Onest Variable", sans-serif'
          c.textAlign = 'center'
          c.fillStyle = '#fff5d4'
          c.strokeStyle = '#161427'
          c.lineWidth = 3
          c.strokeText(nearPlaque.name, nearPlaque.x, MEMORIAL_WALL.y - 52)
          c.fillText(nearPlaque.name, nearPlaque.x, MEMORIAL_WALL.y - 52)
          c.restore()
        }
      } else if (item.kind === 'chalkBuilding') {
        const bx = CHALKED_DOOR.x, by = CHALKED_DOOR.y
        box(bx - 48, by - 116, 96, 118, '#161427')
        box(bx - 44, by - 112, 88, 110, '#343f55')
        box(bx - 52, by - 122, 104, 20, '#242a3d')
        // Door leaf
        box(bx - 16, by - 54, 32, 52, '#2e2028')
        box(bx - 13, by - 51, 26, 46, '#44302f')
        // Silent chalk mark on the door
        if (imgs.narrative_chalk) {
          c.drawImage(imgs.narrative_chalk, bx - 7, by - 36, 14, 16)
        } else {
          line(bx - 4, by - 32, bx + 4, by - 22, '#e8e4d8', 2)
          line(bx + 4, by - 32, bx - 4, by - 22, '#e8e4d8', 2)
        }
      } else if (item.kind === 'notice') {
        const nx = NOTICE_BOARD.x, ny = NOTICE_BOARD.y
        box(nx - 24, ny - 54, 48, 36, '#44302f')
        box(nx - 20, ny - 50, 40, 28, '#5e4237')
        box(nx - 14, ny - 46, 28, 20, '#e8dcc0')
        box(nx - 6, ny - 18, 5, 22, '#2e2028')
        box(nx + 4, ny - 18, 5, 22, '#2e2028')
      } else if (item.kind === 'ferryhouse') {
        const fx = FERRY_HOUSE.x, fy = FERRY_HOUSE.y
        box(fx - 70, fy - 116, 140, 120, '#2e2028')
        box(fx - 66, fy - 112, 132, 112, '#44302f')
        box(fx - 78, fy - 132, 156, 28, '#242a3d')
        box(fx - 18, fy - 54, 36, 54, '#2e2028')
        // Warm glowing windows
        box(fx - 52, fy - 76, 24, 24, '#ffc46a')
        box(fx + 28, fy - 76, 24, 24, '#ffc46a')
        glow(fx - 40, fy - 64, 52, '#ff913b', 0.35)
        glow(fx + 40, fy - 64, 52, '#ff913b', 0.35)
      } else if (item.kind === 'tower') {
        const tx = LOCK_TOWER.x + 55, ty = LOCK_TOWER.y - 35
        box(tx - 46, ty - 170, 92, 180, '#242a3d')
        box(tx - 42, ty - 166, 84, 172, '#4a5b72')
        box(tx - 52, ty - 182, 104, 20, '#343f55')
        box(tx - 10, ty - 122, 20, 28, '#ffc46a')
        glow(tx, ty - 108, 60, '#ff913b', 0.45)
      } else if (item.kind === 'crane') {
        const cx = CRANE_BASE.x, cy = CRANE_BASE.y - 68
        // Timber gantry crane tower & angled jib arm
        box(cx - 12, cy - 118, 24, 128, '#2e2028')
        box(cx - 8, cy - 114, 16, 120, '#5e4237')
        line(cx, cy - 108, cx + 112, cy - 72, '#44302f', 12)
        line(cx, cy - 108, cx + 112, cy - 72, '#9a7656', 6)
        line(cx + 108, cy - 72, cx + 108, cy + 40, '#a3a1aa', 2)
      } else if (item.kind === 'boat') {
        const bx = BOAT_SPOT.x, by = BOAT_SPOT.y + Math.sin(time * 1.9) * 2
        oval(bx, by + 10, 56, 18, '#0b152199')
        c.beginPath()
        c.ellipse(bx, by, 52, 16, 0, 0, TAU)
        c.fillStyle = '#44302f'
        c.fill()
        c.strokeStyle = '#9a7656'
        c.lineWidth = 3
        c.stroke()
        box(bx - 34, by - 5, 68, 4, '#5e4237')
        // Oars
        line(bx - 16, by, bx - 44, by + 18, '#7c5a45', 3)
        line(bx + 16, by, bx + 44, by + 18, '#7c5a45', 3)
        if (game.stage === 'boat') {
          // Draw Ilse and Kael seated in the rowboat facing the ship
          oval(bx - 16, by - 16, 9, 10, '#3a4860')
          box(bx - 24, by - 10, 16, 16, '#4a5b72')
          oval(bx + 16, by - 18, 9, 10, '#503730')
          box(bx + 8, by - 12, 16, 18, '#853445')
          glow(bx + 26, by - 8, 28, blue, 0.45 + 0.25 * Math.sin(time * 8))
        }
      } else if (item.kind === 'candles') {
        for (const [dx, dy] of [
          [-20, 4],
          [-6, -2],
          [10, 6],
          [22, 0],
        ]) {
          box(CANDLE_SELLER.x + dx - 2, CANDLE_SELLER.y + dy - 7, 4, 8, '#e8dcc0')
          box(CANDLE_SELLER.x + dx - 1, CANDLE_SELLER.y + dy - 10, 2, 3, '#ffc46a')
          glow(CANDLE_SELLER.x + dx, CANDLE_SELLER.y + dy - 8, 18, '#ff913b', 0.45)
        }
      } else if (item.kind === 'ilse') {
        const ix = item.x, iy = item.y
        oval(ix, iy, 18, 6, '#16142766')
        if (imgs.ilse) {
          c.drawImage(imgs.ilse, 0, 0, Math.min(144, imgs.ilse.width), Math.min(144, imgs.ilse.height), ix - 48, iy - 92, 96, 96)
        } else {
          // Hooded ferrywoman placeholder
          box(ix - 12, iy - 48, 24, 46, '#242a3d')
          box(ix - 10, iy - 44, 20, 38, '#343f55')
          oval(ix, iy - 52, 10, 11, '#242a3d')
          box(ix - 5, iy - 54, 10, 8, '#cbbd9c')
          line(ix + 14, iy - 64, ix + 14, iy - 2, '#7c5a45', 3)
        }
      } else if (item.kind === 'lockDown') {
        const lx = item.x, ly = item.y
        oval(lx, ly + 4, 26, 10, '#16142788')
        box(lx - 18, ly - 32, 36, 34, '#301531')
        box(lx - 14, ly - 28, 28, 24, '#572158')
        oval(lx, ly - 36, 11, 10, '#503333')
      } else if (item.kind === 'actor') {
        c.save()
        if (travel && item.a === p) c.globalAlpha = travel.opacity
        actor(item.a, item.a === p)
        c.restore()
      }
    }

    // Ironhold baseline overcast tint + rain drizzle
    const wash = c.createLinearGradient(left, top, right, bottom)
    wash.addColorStop(0, '#5d7c9826')
    wash.addColorStop(0.55, '#2b3a4f1c')
    wash.addColorStop(1, '#0d152266')
    c.fillStyle = wash
    c.fillRect(left, top, w, h)

    if (!reduce) {
      const count = game.stage === 'boat' ? 110 : 62
      c.save()
      c.strokeStyle = game.stage === 'boat' ? '#b8d7e888' : '#9ab4c855'
      c.lineWidth = 1
      for (let i = 0; i < count; i++) {
        const rx = left + ((i * 137 - time * (game.stage === 'boat' ? 320 : 190)) % (w + 140) + w + 140) % (w + 140) - 70
        const ry = top + ((i * 97 + time * (game.stage === 'boat' ? 540 : 390)) % (h + 120) + h + 120) % (h + 120) - 60
        c.beginPath()
        c.moveTo(rx, ry)
        c.lineTo(rx - 8, ry + (game.stage === 'boat' ? 22 : 14))
        c.stroke()
      }
      c.restore()
    }

    drawEffects(dt)
    if (travel) drawPassage(c, travel, time)
    c.setTransform(1, 0, 0, 1, 0, 0)
    return { left, top }
  }
  function draw(game, dt, instant = false, travel = null) {
    t += dt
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
    const forest = game.woods,
      terrain = forest ? woodGround : ground
    activeLights = forest ? forestLights : lights
    c.drawImage(terrain, -terrain.width / 2, -terrain.height / 2)
    let time = reduce ? 0 : t
    for (const [x, y, s] of forest ? [] : ripples) {
      if (!visible(x, y) || onBridge(x, y)) continue
      let u = (time * 0.38 + s) % 1
      if (u < 0.61) box(x + u * 19, y + u * 8, Math.ceil(Math.sin(u * 5.1) * 12), 1, '#e0ffed93')
    }
    // The grave changes sprite when the marker is pulled, so re-measure renamed props.
    for (const p of woodProps) if (p.measured !== p.name) measure(p)
    let list = (forest ? woodProps : props).filter(
      (o) => o.x > left - 174 && o.x < right + 174 && o.y >= top - 40 && o.y < bottom + 410,
    )
    let sun = 0.81 + Math.sin(time * 0.065) * 0.16
    for (const o of list) {
      let { x, y, name, w, h, ax, ay } = o
      if (!w || y > bottom + 20) continue
      c.save()
      const lift = ['tavern', 'cottage', 'bakehouse'].includes(name) ? w * 0.17 : 0
      c.translate(x, y - lift)
      c.transform(o.flip ? -1 : 1, 0, -sun, -0.29, 0, 0)
      c.globalAlpha = 0.33
      c.drawImage(shade[o.sprite], -ax, -ay, w, h)
      c.restore()
    }
    if (!travel) drawGuide(c, game, time, reduce, imgs.chevron)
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
        if (game.volley) {
          const v = game.volley
          oval(v.x, v.y, v.radius, v.radius / 1.55, '#a5262582')
          oval(v.x, v.y, v.radius * v.progress, (v.radius * v.progress) / 1.55, '#ff6e3cb0')
          c.beginPath()
          c.ellipse(v.x, v.y, v.radius, v.radius / 1.55, 0, 0, TAU)
          c.strokeStyle = '#ffd786'
          c.lineWidth = 2
          c.stroke()
          if (v.progress > 0.68) {
            const h = 460 * (1 - v.progress)
            for (let i = -1; i <= 1; i++)
              line(
                v.x + 20 * i + h * 0.29,
                v.y - h,
                v.x + 20 * i + h * 0.29 + 10,
                v.y - h - 34,
                '#ffcd67',
                3,
              )
          }
        }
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
      if (a.warning) {
        const { x, y, radius: r, progress: k } = a.warning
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
      } else if (a.windup > 0) oval(a.x, a.y, 46, 25, '#f8533350')
      list.push({ x: a.x, y: a.y, a })
    }
    if (!forest) list.push({ ...scout, npc: true })
    if (!forest && game.finished && game.woodsStage === 'complete') {
      list.push({ ...COAST_ROAD, coastSign: true })
    }
    if (game.wave === 3 && !game.finished) list.push({ ...orders, letter: true })
    list.sort((a, b) => a.y - b.y)
    for (const o of list) {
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
      const obscured = y > p.y + 3 && y - p.y < h - 12 && Math.abs(p.x - x) < w * 0.48 + 8
      o.opacity = (o.opacity ?? 1) + ((obscured ? 0.32 : 1) - (o.opacity ?? 1)) * Math.min(1, dt * 13)
      c.save()
      c.globalAlpha = o.opacity
      c.translate(x, y)
      if (o.flip) c.scale(-1, 1)
      if (
        !reduce &&
        (name === 'oak' || name === 'oak2' || name === 'pine' || name === 'willow' || name === 'elder')
      ) {
        // Bend the canopy in horizontal strips while keeping the roots planted.
        const image = imgs[name]
        const wind = Math.sin(time * 1.55 + x * 0.025) + 0.45 * Math.sin(time * 2.2 + y)
        for (let offset = 0; offset < h; offset += 12) {
          const end = Math.min(h, offset + 12)
          const y0 = Math.round((offset * image.height) / h),
            y1 = Math.round((end * image.height) / h)
          c.drawImage(
            image,
            0,
            y0,
            image.width,
            y1 - y0,
            -ax + Math.round(wind * 2 * (1 - offset / h) ** 2),
            -ay + offset,
            w,
            end - offset,
          )
        }
      } else c.drawImage(imgs[o.sprite], -ax, -ay, w, h)
      if (o.sprite === 'narrative_house') {
        for (const layer of houseOverlays(game))
          if (imgs[layer]) c.drawImage(imgs[layer], -ax, -ay, w, h)
      }
      if (o.chalk && imgs.narrative_chalk && doorMark[name]) {
        // Already inside the flip transform, so the mark follows a mirrored door.
        const [mx, my] = doorMark[name],
          k = o.scale
        c.drawImage(imgs.narrative_chalk, mx * k - ax - 8 * k, my * k - ay - 9 * k, 16 * k, 18 * k)
      }
      c.restore()
      if (name === 'gate' && game.finished && (!forest || x < 0)) {
        drawPortal(c, x, y, time, travel?.power ?? 0, reduce, o.scale)
        glow(x, y - 67, 85, '#2cf5ff', 0.18)
      }
    }
    for (const [x, y] of forest ? [] : smoke) {
      for (let i = 0; i < 8; i++) {
        let v = (time * 0.18 + i / 8) % 1
        c.globalAlpha = (1 - v) * 0.22
        oval(x + v * 50 + Math.sin(v * 8) * 9, y - v * 119, 6 + v * 13, 6 + v * 11, '#fff0cd')
      }
    }
    c.globalAlpha = 1
    const light = c.createLinearGradient(left, top, right, bottom)
    light.addColorStop(0, forest ? '#41aed233' : '#ffba5466')
    light.addColorStop(0.44, forest ? '#5dafff09' : '#ffbe4d0b')
    light.addColorStop(1, forest ? '#0a0c315e' : '#2113425e')
    c.fillStyle = light
    c.fillRect(left, top, w, h)
    if (forest) {
      // Moonlit shafts behind drifting banks of ground fog.
      c.save()
      for (let i = -3; i < 5; i++) {
        const x = i * 378 + Math.sin(i * 16 + time * 0.14) * 29
        const ray = c.createLinearGradient(x, -380, x + 360, 180)
        ray.addColorStop(0, '#7cdfff2c')
        ray.addColorStop(1, '#a8f7ff00')
        c.fillStyle = ray
        c.beginPath()
        c.moveTo(x - 245, -700)
        c.lineTo(x - 190, -700)
        c.lineTo(x + 380, 260)
        c.lineTo(x + 210, 260)
        c.fill()
      }
      c.scale(1, 0.21)
      for (let i = 0; i < 24; i++) {
        const x = ((i * 419 + time * 12) % 2800) - 1100,
          y = Math.sin(i * 13) * 1560
        if (!visible(x, y * 0.21, 320)) continue
        const mist = c.createRadialGradient(x, y, 0, x, y, 310)
        mist.addColorStop(0, '#a0ddff26')
        mist.addColorStop(1, '#80beff00')
        c.fillStyle = mist
        c.fillRect(x - 310, y - 310, 620, 620)
      }
      c.restore()
      glow(p.x, p.y - 42, 105, '#238aff', 0.18)
    }
    for (const [x, y, r, col = warm] of activeLights)
      if (visible(x, y, r)) glow(x, y, r, col, (r > 65 ? 0.6 : 0.26) + 0.045 * Math.sin(time * 6 + x))
    for (let i = 0; i < 100; i++) {
      const u = (i * 731.44 + time * 9) % 1300,
        v = (i * 577.43 + time * 5) % 850
      let x = u + Math.floor((left + 1300 - u) / 1300) * 1300,
        y = v + Math.floor((top + 850 - v) / 850) * 850
      if (!visible(x, y)) continue
      c.globalAlpha = 0.55 + Math.sin(time * 2 + i) * 0.4
      box(x, y, 2, 2, forest ? '#acfff2' : '#fff5b4')
      if (forest) glow(x, y, 10, '#2dfdb7', 0.3 * c.globalAlpha)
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
    if (!imgs[name]) return false
    canvas.width = canvas.height = 48
    const ctx = canvas.getContext('2d')
    ctx.clearRect(0, 0, 48, 48)
    const x = name === 'mira' ? 49 : 50
    const y = name === 'mira' ? 43 : 33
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
    emit,
    portrait,
    inset,
    reset() {
      dust.length = effects.length = 0
      shake = 0
    },
  }
}
