import { opaqueTiles } from './opaqueTiles.js'
import { outworkGround,outworkPathDistance } from './outworks.js'
// Screen-space projection of the village. The two ground axes have slopes ±1/2.
export const river = (y) =>
  460 + 1.27 * y + 23 * Math.sin(y / 72) + (y < -45 ? Math.min(185, (-y - 45) * 1.28) : 0)
export const span = (x) => (460 - x) * 0.5
export const onBridge = (x, y) => Math.abs(y - span(x)) < 43 && Math.abs(x - 460) < 182
export const water = (x, y) => Math.abs(x - river(y)) < 129 + 12 * Math.cos(y / 37)
export const props = []
export const lights = []
export const ripples = []
export const foliage = []
const halfW = 2020,
  halfH = 1080
let seed = 4711
export const rand = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
const choose = (a) => a[Math.floor(rand() * a.length)]
const add = (name, x, y, radius = 0, scale = 1, flip = false) =>
  props.push({ name, x, y, radius, scale, flip })
const road = (x) =>
  x < 0
    ? -x * 0.43 + 18 * Math.sin(x / 95)
    : x < 230
      ? x * 0.5
      : x < 730
        ? span(x)
        : -135 + (x - 730) * 0.4
const lane = (x, y) =>
  Math.min(
    Math.abs(y - road(x)),
    Math.abs(y + x * 0.5) * (x <= 0 ? 1 : 1.25),
    Math.abs(y - x * 0.5) * (x <= 0 ? 1 : 1.3),
  )
const street = (x, y) =>
  Math.min(lane(x, y) - 36, Math.hypot(x * 0.56, y) - 66, Math.hypot((x - 1030) * 0.51, y) - 176)
const size = {
  tavern: 132,
  cottage: 97,
  bakehouse: 97,
  tower: 62,
  well: 34,
  barrel: 12,
  crate: 16,
  lamp: 8,
  cart: 38,
  oak: 18,
  oak2: 18,
  pine: 14,
  rock: 19,
  stump: 16,
}
function place(name, x, y, s = 1, flip = false) {
  add(name, x, y, (size[name] || 0) * s, s, flip)
}
const obstacles = []
const buildings = ['tavern', 'cottage', 'bakehouse', 'tower']
export function blocked(x, y) {
  if (Math.abs(x - 330) > 1120 || Math.abs(y) > 585) return true
  if (water(x, y) && !onBridge(x, y)) return true
  for (const p of obstacles) {
    if (!p.radius || Math.abs(p.x - x) > p.radius + 10) continue
    const r = p.radius,
      dx = Math.abs(x - p.x)
    if (buildings.includes(p.name)) {
      if (dx + Math.abs(y - p.y + r * 0.49) * 2 < r + 16) return true
    } else if (Math.hypot(dx, (y - p.y + r * 0.24) * 1.65) < r + 7) return true
  }
  return false
}
export function landscape(makeCanvas = () => document.createElement('canvas'), progress) {
  const tile = makeCanvas()
  tile.width = halfW * 2
  tile.height = halfH * 2
  const c = tile.getContext('2d', { alpha: false })
  c.translate(halfW, halfH)
  const box = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(Math.floor(x), Math.floor(y), w, h)
  }
  const line = (x, y, x1, y1, color, w = 1) => {
    let n = Math.ceil(Math.max(Math.abs(x1 - x), Math.abs(y1 - y)))
    for (let i = 0; i <= n; i++) box(x + ((x1 - x) * i) / n, y + ((y1 - y) * i) / n, w, w, color)
  }
  function stone(x, y, w, h, pal) {
    const a = Math.max(1, Math.floor(w * 0.21)),
      b = Math.max(1, Math.floor(h * 0.26))
    box(x + a, y, w - a * 2, h + 1, pal[0])
    box(x, y + b, w, h - b * 2 + 1, pal[0])
    box(x + a, y, w - a * 2, h - 1, pal[1])
    box(x, y + b, w, h - b * 2 - 1, pal[1])
    box(x + a, y, Math.ceil(w * 0.46), 1, pal[2])
    box(x + 1, y + b, 2, 1, pal[2])
  }
  const meadow = ['#455e40', '#526b43', '#657841', '#788940', '#899440', '#98a248', '#a7a84c', '#b5ad50']
  const soil = ['#997350', '#ac8153', '#bc905a', '#c79860', '#d6ab70']
  const pool = ['#205572', '#226883', '#24798c', '#348c95', '#489e98', '#629e89']
  const grassTone = (x, y) =>
    Math.sin(x / 53 + y / 63) +
    Math.cos(y / 30 - x / 72) * 0.7 +
    Math.sin(x / 15 + y / 13) * 0.45 +
    Math.cos(x / 120 - y / 80) * 1.2
  const base = opaqueTiles(c, tile.width, tile.height)
  for (let y = -halfH; y < halfH; y += 3) {
    if ((y + halfH) % 96 === 0) progress?.()
    const bank = river(y)
    for (let x = -halfW; x < halfW; x += 3) {
      const d = Math.abs(x - bank) - 12 * Math.cos(y / 37) + rand() * 7
      const l = street(x, y) + Math.sin(x / 14 + y / 12) * 4 + rand() * 11
      const a = grassTone(x, y)
      let color = meadow[Math.max(0, Math.min(7, Math.floor(3.45 + a + rand() * 1.45)))]
      if (l < 8)
        color = soil[Math.max(0, Math.min(4, Math.floor(2.25 + a * 0.55 + rand() - (l > 0 ? 1.6 : 0))))]
      if (d < 126)
        color =
          d < 108
            ? pool[Math.max(0, Math.min(5, Math.floor(d / 26 + rand() * 0.8 + Math.sin(y / 16) * 0.6)))]
            : d < 115
              ? '#414c46'
              : d < 120
                ? '#71533a'
                : '#91623a'
      base.tile(x + halfW, y + halfH, 3, color)
    }
  }
  base.finish()
  progress?.()
  for (let y = -halfH; y < halfH; y += 7) {
    for (let x = -halfW + (y % 2 ? 6 : 0); x < halfW; x += 14) {
      if (water(x, y)) continue
      const dist = street(x, y)
      if (dist > 7 || rand() < (dist > -5 ? 0.73 : dist > -20 ? 0.38 : 0.16)) continue
      const px = x + ~~(rand() * 3),
        py = y + ~~(rand() * 2)
      stone(
        px,
        py,
        7 + ~~(rand() * 7),
        4 + ~~(rand() * 3),
        choose([
          ['#a57750', '#d6ac73', '#e9c78a'],
          ['#ad8057', '#cea26c', '#e2be83'],
          ['#a37954', '#c39561', '#d8ae72'],
          ['#ae8157', '#deb47c', '#efcc90'],
        ]),
      )
    }
  }
  for (let i = 0; i < 148000; i++) {
    if (i % 8192 === 0) progress?.()
    const x = rand() * halfW * 2 - halfW,
      y = rand() * halfH * 2 - halfH
    if (water(x, y)) {
      box(x, y, ~~(rand() * 16 + 2), 1 + ~~(rand() * 2), choose(['#fff9bf28', '#1950713b', '#92fbd439']))
      if (rand() < 0.065) ripples.push([x, y, rand() * 10])
    } else if (street(x, y) > rand() * 16 - 9) {
      const bright = grassTone(x, y) + rand() * 1.4 > 1
      const shade = bright ? '#697a37' : '#455c36',
        light = bright ? '#d9cb58' : '#a0ae45'
      box(x - 1, y, 5, 2, shade)
      for (let j = 0; j < 3; j++) {
        const h = ~~(rand() * 5) + 1
        box(x + j * 2, y - h, 1, h, shade)
        box(x + j * 2 - 1, y - h, 2, 2, light)
      }
      if (rand() < 0.04) box(x + 1, y - 4, 2, 2, choose(['#fff9cc', '#f9a637', '#fed75a']))
    } else box(x, y, ~~(rand() * 4 + 1), 1, choose(['#ffdc9075', '#996c4370']))
  }
  for (let y = -halfH; y < halfH; y += 3) {
    for (const side of [-1, 1]) {
      const x = river(y) + side * (118 + 12 * Math.cos(y / 37) + rand() * 16)
      if (rand() < 0.38)
        stone(x - 7, y, 8 + ~~(rand() * 16), 5 + ~~(rand() * 7), ['#414842', '#74765e', '#b5aa70'])
      if (rand() < 0.1 && Math.abs(y - span(x)) > 62) add('reeds', x, y, 0, 0.45 + rand() * 0.55)
    }
  }
  progress?.()
  // Local dry supply track. Its independent coordinate hash preserves existing
  // terrain and seeded village props, including the six-door path.
  for(let y=-540;y<=-90;y+=3)for(let x=545;x<=920;x+=3){
    if(water(x,y))continue
    const d=outworkPathDistance(x,y)
    const n=((Math.imul(x+1024,73856093)^Math.imul(y+1024,19349663))>>>0)%101
    if(d<22+(n%9))box(x,y,3,3,soil[(n%5)])
    if(d<16&&n%11===0)stone(x,y,6+n%8,3+n%3,['#93724b','#c5a06d','#e4bb83'])
  }
  // Diagonal timber bridge. Each plank runs across the direction of travel.
  for (let i = -152; i < 152; i++) {
    const x = 460 + i,
      y = span(x),
      j = (i + 152) % 13
    line(
      x - 52,
      y - 26,
      x + 52,
      y + 26,
      j === 0 ? '#593732' : j === 1 ? '#f4bd72' : j < 4 ? '#ce874c' : '#b97343',
      2,
    )
    for (let k = 0; k < 3; k++) {
      const u = rand() * 88 - 48
      line(x + u, y + u * 0.5, x + u + 7, y + u * 0.5 + 3.5, '#834d32', 1)
    }
  }
  for (const side of [-1, 1]) {
    for (let i = -150; i <= 150; i += 50) {
      const x = 460 + i + side * 51,
        y = span(460 + i) + side * 25
      add('rail', x, y, 0, i === 150 ? 2 : 1)
    }
  }
  place('tavern', -196, -52)
  place('cottage', 127, -125, 1.12, true)
  place('tower', -38, -305)
  place('bakehouse', -511, 80)
  place('cottage', -438, -262, 1, true)
  place('well', -110, 140, 0.98)
  place('cart', -334, 27)
  place('barrel', -306, -29)
  place('barrel', -281, -15, 0.9)
  place('crate', -251, -29)
  place('barrel', 186, -93)
  place('crate', 218, -72, 0.95)
  place('lamp', -100, -39)
  place('lamp', 239, 37)
  place('lamp', -245, 193)
  place('lamp', 360, 108)
  place('lamp', 562, -116)
  place('lamp', 780, -48)
  place('lamp', 1280, 166)
  place('oak', -382, -81)
  place('oak2', -418, 248)
  place('oak', -290, 344, 1.12)
  place('oak2', 102, 397, 1.1)
  place('oak', 363, 278, 1.08, true)
  place('oak2', -16, -202, 0.87)
  place('pine', -312, -206)
  place('pine', -288, -158, 0.86)
  place('stump', 268, 183)
  place('rock', 299, 160)
  add('gate', 1344, -24, 0, 1)
  place('tower', 1250, -245)
  place('cottage', 939, -301)
  place('cottage', -48, 525, 1.18)
  place('tavern', -652, 381)
  for (const [x, y, n, s] of [
    [-345, 191, 5, -1],
    [100, 175, 5, 1],
    [-122, -93, 4, -1],
    [765, 206, 6, 1],
    [1124, -217, 5, -1],
    [-605, -124, 4, 1],
  ]) {
    for (let i = 0; i < n; i++) add('fence', x + i * 32, y + s * i * 16, 13, s === 1 ? 1 : 2)
  }
  progress?.()
  for (let i = 0; i < 1100; i++) {
    const x = ~~(rand() * halfW * 2 - halfW),
      y = ~~(rand() * halfH * 2 - halfH)
    if (
      water(x, y) ||
      street(x, y) < 44 ||
      (x > -535 && x < 540 && y > -318 && y < 370) ||
      Math.hypot((x - 1000) * 0.55, y) < 260
    )
      continue
    if (
      props.some(
        (p) => p.radius > 0 && Math.hypot(p.x - x, (p.y - y) * 1.6) < Math.max(p.radius + 35, 85),
      )
    )
      continue
    place(choose(['pine', 'pine', 'oak2', 'oak']), x, y, 0.65 + rand() * 0.66, rand() < 0.5)
  }
  for (let i = 0; i < 2450; i++) {
    const x = ~~(rand() * halfW * 2 - halfW),
      y = ~~(rand() * halfH * 2 - halfH)
    if (water(x, y) || street(x, y) < 13 || Math.hypot((x - 1000) * 0.6, y) < 184) continue
    add(choose(['bush', 'flowers', 'flowers', 'rock']), x, y, 0, 0.35 + rand() * 0.61, rand() < 0.5)
  }
  // The south watchyard lane needs a clear view of the real cart and pressure plate.
  // Remove only its foreground canopies after the seeded scenery has been generated.
  for (let i=props.length-1;i>=0;i--) {
    const p=props[i]
    if (outworkGround(p.x,p.y)&&['oak','oak2','pine','bush','flowers','rock'].includes(p.name))props.splice(i,1)
    else if (['oak','oak2','pine'].includes(p.name) && p.x>770 && p.x<1160 && p.y>125 && p.y<390)
      props.splice(i,1)
  }
  place('lamp', 592, -279)
  place('lamp', 751, -475)
  indexLandscapeProps()
  return tile
}
function indexLandscapeProps() {
  obstacles.length = foliage.length = 0
  for (const p of props) {
    if (p.radius) obstacles.push(p)
    if (['oak', 'oak2'].includes(p.name)) foliage.push(p)
  }
}
// The worker's generated geometry is installed before the first collision
// query or draw. Rebuild indices from those same prop objects, not copies.
export function landscapeLayout() {
  return { props, ripples, seed }
}
export function installLandscape(layout) {
  props.splice(0, props.length, ...layout.props)
  ripples.splice(0, ripples.length, ...layout.ripples)
  seed = layout.seed
  indexLandscapeProps()
}
