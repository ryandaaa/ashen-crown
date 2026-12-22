import { opaqueTiles } from './opaqueTiles.js'
import { pilgrimBlocked,clearTrailProp,drawPilgrimGround } from './pilgrimTrail.js'
import { FORD, streamBlocked, drawWoodFord } from './woodFord.js'
// Projected coordinates share the same 2:1 ground axes as Emberfall.
export const arch = { x: 1344, y: 0 }
export const entrance = { x: -704, y: 0 }
export const shrine = { x: 100, y: -32 }
export const court = { x: 960, y: 0 }
export const woodProps = []
// Kael's grave beside the pilgrims' path. The name flips to 'gravePulled' once the marker is removed.
export const marker = {
  name: 'grave',
  x: 470,
  y: -40,
  scale: 1,
  flip: false,
  radius: 0,
}
woodProps.push(marker)
const obstacles = []
const roots = ['willow', 'elder']
function put(name, x, y, scale = 1, flip = false, r = 0) {
  const prop = { name, x, y, scale, flip, radius: r * scale }
  woodProps.push(prop)
  if (r) obstacles.push(prop)
}
export function woodBlocked(x, y) {
  if (x < -770 || x > 1420 || Math.abs(y) > 372 || streamBlocked(x, y) || pilgrimBlocked(x,y)) return true
  return obstacles.some(
    (o) =>
      Math.abs(x - o.x) < o.radius &&
      Math.hypot(x - o.x, (y - o.y + o.radius * 0.22) * 1.6) < o.radius,
  )
}
const trail = (x) => 38 * Math.sin(x / 126) - 14 * Math.cos(x / 67)
const dist = (x, y) =>
  Math.min(
    Math.abs(y - trail(x)) - 45,
    Math.hypot(x - 960, y * 1.55) - 330,
    Math.hypot(x - 100, y * 1.5) - 160,
  )
export function woodland(makeCanvas = () => document.createElement('canvas'), progress) {
  let seed = 2425
  const random = () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296
  const pick = (a) => a[Math.floor(random() * a.length)]
  const canvas = makeCanvas()
  canvas.width = 4000
  canvas.height = 1664
  const c = canvas.getContext('2d', { alpha: false })
  c.translate(2000, 832)
  function rect(x, y, w, h, col) {
    c.fillStyle = col
    c.fillRect(Math.floor(x), Math.floor(y), w, h)
  }
  const grass = [
    '#101d37',
    '#102c40',
    '#14394b',
    '#194954',
    '#1d5359',
    '#205e61',
    '#286a68',
    '#3c8172',
  ]
  const stone = [
    '#27344e',
    '#2f4059',
    '#344b62',
    '#39566c',
    '#49637b',
    '#506883',
    '#58768a',
    '#638395',
  ]
  const base = opaqueTiles(c, canvas.width, canvas.height)
  for (let x = -2000; x < 2000; x += 4) {
    if ((x + 2000) % 128 === 0) progress?.()
    const bend = trail(x)
    for (let y = -832; y < 832; y += 4) {
      let edge = Math.min(
        Math.abs(y - bend) - 45,
        Math.hypot(x - 960, y * 1.55) - 330,
        Math.hypot(x - 100, y * 1.5) - 160,
      )
      const d = edge + random() * 12 + Math.sin((x + y) / 12) * 8
      const v =
        3 +
        Math.sin(x * 0.029 - y * 0.046) +
        Math.cos(y / 11 + x / 24) * 0.57 +
        Math.sin(x * 0.008 + y * 0.01) * 1.45 +
        random() * 1.45
      const i = Math.max(0, Math.min(7, Math.floor(v)))
      base.tile(x + 2000, y + 832, 4, d < 8 ? stone[i] : grass[i])
    }
  }
  base.finish()
  progress?.()
  for (let n = 0; n < 85000; n++) {
    if (n % 4096 === 0) progress?.()
    const x = random() * 4000 - 2000,
      y = random() * 1664 - 832,
      d = dist(x, y)
    if (d > random() * 18 - 12) {
      const green = pick(['#3c847b', '#155055', '#338575', '#81c0a0', '#456b99'])
      const w = Math.floor(random() * 5) + 2
      rect(x, y, w + 2, 2, '#0b213b80')
      for (let j = 0; j < 3; j++) {
        const h = 1 + Math.floor(random() * 6)
        rect(x + j * 2, y - h, 1, h, green)
        rect(x + j * 2 - 1, y - h, 1, 2, green)
      }
      if (random() < 0.1) rect(x + 3, y - 4, 2, 2, pick(['#86d4dc', '#73edd3', '#d488fb']))
    } else {
      rect(x, y, (random() * 6) | 1, 1, pick(['#859ab8', '#415873', '#213c57']))
    }
  }
  progress?.()
  // Scattered flagstones on the pilgrims' path.
  for (let x = -1670; x < 1800; x += 18) {
    for (let y = -390; y < 390; y += 9) {
      const px = x + (y % 2 ? 9 : 0),
        d = dist(px, y)
      if (d > 0 || random() < 0.22 || Math.hypot(px - 960, y * 1.55) < 295) continue
      let w = 12 + Math.floor(random() * 6),
        h = 6 + Math.floor(random() * 3)
      const col = pick(['#587693', '#526887', '#44607a', '#3e5471', '#52748a'])
      rect(px + 2, y, w - 4, h + 1, '#20304c')
      rect(px, y + 2, w, h - 3, '#20304c')
      rect(px + 2, y, w - 4, h - 1, col)
      rect(px, y + 2, w, h - 4, col)
      rect(px + 3, y, (w * 0.6) | 0, 1, '#86a9b6')
    }
  }
  drawPilgrimGround(c)
  // A broken compass rose marks the duel court.
  c.save()
  c.translate(court.x, court.y)
  c.scale(1, 1 / 1.55)
  for (let i = 0; i < 32; i++) {
    const a = (i * Math.PI) / 16
    for (const [r, size] of [
      [283, 6],
      [262, 2],
      [215, 2],
      [104, 4],
      [35, 3],
    ]) {
      c.beginPath()
      c.arc(0, 0, r, a + 0.01, a + Math.PI / 16 - 0.01)
      c.strokeStyle = i % 4 === 0 ? '#9fd0c3' : '#8bafbf99'
      c.lineWidth = size
      c.stroke()
    }
    if (i % 4 === 0) {
      c.save()
      c.rotate(a)
      c.beginPath()
      c.moveTo(0, 28)
      c.lineTo(-33, 84)
      c.lineTo(0, i % 8 === 0 ? 243 : 167)
      c.lineTo(33, 84)
      c.closePath()
      c.fillStyle = '#192f4a70'
      c.fill()
      c.strokeStyle = '#84b1b6'
      c.lineWidth = 3
      c.stroke()
      c.beginPath()
      c.moveTo(0, 28)
      c.lineTo(0, i % 8 === 0 ? 243 : 167)
      c.stroke()
      c.restore()
    }
  }
  c.restore()
  drawWoodFord(c, -2000, 2000)
  progress?.()
  put('gate', -717, -36, 1)
  put('shrine', 100, -64, 1.12, false, 65)
  for (const [x, y] of [
    [-479, -103],
    [-120, 128],
    [352, -94],
    [497, 125],
    [613, -126],
    [1295, -113],
    [1300, 135],
  ]) {
    put('pillar', x, y, 0.7 + random() * 0.5, random() < 0.5, 29)
    put('cap', x + 23, y + 9, 0.66)
  }
  for (const [x, y] of [
    [11, -55],
    [189, -55],
    [610, -35],
    [610, 100],
    [1302, -75],
    [1302, 88],
    [842, -199],
    [1078, -199],
  ]) {
    put('brazier', x, y, 0.88, false, 19)
  }
  put('gate', 960, -198, 1.25)
  for (const x of [765, 1155]) put('standard', x, -180, 1.16, x > 960, 14)
  for (const [x, y] of [
    [-642, -108],
    [-411, -119],
    [-161, -146],
    [278, -125],
    [503, -148],
    [-530, 359],
    [-78, 363],
    [350, 352],
    [1410, 238],
    [1215, 433],
    [1135, 465],
  ]) {
    put(pick(roots), x, y, 0.86 + random() * 0.29, random() < 0.5, 22)
  }
  const fixedProps=woodProps.length
  for (let n = 0; n < 1450; n++) {
    const x = Math.floor(random() * 3600 - 1600),
      y = Math.floor(random() * 1690 - 752)
    if (x > 510 && x < 1000 && y > -240 && y < 500) continue
    if (dist(x, y) < 154 || (y > 0 && y < 335) || (Math.abs(y) < 224 && x > -740 && x < 1380))
      continue
    if (woodProps.some((o) => Math.hypot(o.x - x, (o.y - y) * 1.6) < 135)) continue
    put(pick(roots), x, y, 0.75 + random() * 0.46, random() < 0.5, 21)
  }
  for (let n = 0; n < 1900; n++) {
    const x = Math.floor(random() * 3400 - 1540),
      y = Math.floor(random() * 1080 - 540)
    if (x > FORD.west - 18 && x < FORD.east + 18) continue
    if (x > 535 && x < 865 && (Math.abs(y - FORD.bridgeY) < 32 || Math.abs(y - FORD.stonesY) < 38))
      continue
    if (dist(x, y) < 12 || (Math.abs(x - 100) < 92 && Math.abs(y) < 85)) continue
    put(pick(['fern', 'fern', 'thorn', 'cap']), x, y, 0.38 + random() * 0.62, random() < 0.5)
  }
  for(let i=woodProps.length-1;i>=fixedProps;i--){
    const prop=woodProps[i]
    const overhang=roots.includes(prop.name)&&prop.x>-530&&prop.x<35&&prop.y>-325&&prop.y<-80
    if(!clearTrailProp(prop.x,prop.y)&&!overhang)continue
    woodProps.splice(i,1)
    const idx=obstacles.indexOf(prop)
    if(idx>=0)obstacles.splice(idx,1)
  }
  // Move two old foreground canopies to the upper edges after the original
  // seeded placement. Their trunks and the horn/shoulder stay readable.
  for(const prop of woodProps){
    if(!roots.includes(prop.name))continue
    if(prop.x===-411&&prop.y===-119)Object.assign(prop,{x:-490,y:-345})
    if(prop.x===-161&&prop.y===-146)Object.assign(prop,{x:-40,y:-345})
  }
  return canvas
}

// The marker is shared with WoodsGame. Keep the main-thread object (and its
// current grave/gravePulled name), rather than replacing it with a worker clone.
export function woodlandLayout() {
  return { props: woodProps.filter(p => p !== marker) }
}
export function installWoodland(layout) {
  woodProps.splice(0, woodProps.length, marker, ...layout.props)
  obstacles.length = 0
  for (const p of woodProps) if (p.radius) obstacles.push(p)
}
