import { pathY } from './campaign.js'

// Ground, route and landmarks are driven by each place rather than a generic overlay.
const PALETTES = {
  ship: [
    '#152e39',
    '#3c3a36',
    '#765d41',
    '#554735',
    '#ac9564',
    ['crate', 'barrel', 'ironhold_notice', 'ironhold_boat'],
  ],
  beacon: [
    '#24313b',
    '#4c503c',
    '#676041',
    '#414335',
    '#f0a762',
    ['tower', 'litbeacon', 'pine', 'rock'],
  ],
  cathedral: [
    '#1c1b26',
    '#303440',
    '#4e515d',
    '#393a48',
    '#9daccf',
    ['pillar', 'shrine', 'brazier', 'standard'],
  ],
  vault: [
    '#282027',
    '#40313b',
    '#6b533f',
    '#4d3f38',
    '#d8ad60',
    ['ironhold_loft', 'crate', 'pillar', 'barrel'],
  ],
  field: [
    '#322e3d',
    '#483c47',
    '#625456',
    '#514250',
    '#bc6b64',
    ['standard', 'stump', 'cart', 'rock'],
  ],
  snow: [
    '#425363',
    '#636b72',
    '#929692',
    '#778186',
    '#f1d394',
    ['pine', 'pine', 'cottage', 'rock'],
  ],
  ash: [
    '#35333e',
    '#4b4950',
    '#68616a',
    '#504950',
    '#daa87a',
    ['cottage', 'lamp', 'ironhold_toll', 'cart'],
  ],
  market: [
    '#302a38',
    '#48444a',
    '#6e6254',
    '#555050',
    '#efce8e',
    ['tavern', 'lamp', 'cart', 'cottage'],
  ],
  gate: [
    '#293447',
    '#353743',
    '#565261',
    '#414453',
    '#c6d6f3',
    ['gate', 'tower', 'standard', 'brazier'],
  ],
}
const TAU = Math.PI * 2
const fract = (x) => x - Math.floor(x)
const seed = (x, y, n) => fract(Math.sin(x * 14.276 + y * 73.13 + n * 12.412) * 18732.8)
const dot = (c, x, y, rx, ry, fill, stroke = null) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.stroke()
  }
}
const poly = (c, points, fill) => {
  c.fillStyle = fill
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  c.fill()
}
function prop(c, imgs, key, x, y, scale) {
  const im = imgs[key]
  if (!im) return
  const sourceWidth = key === 'ironhold_boat' ? im.width / 4 : im.width
  const w = Math.round(sourceWidth * scale),
    h = Math.round(im.height * scale)
  c.drawImage(
    im,
    0,
    0,
    sourceWidth,
    im.height,
    Math.round(x - w / 2),
    Math.round(y - h * 0.86),
    w,
    h,
  )
}

function paintGround(c, game, bounds, imgs) {
  const { left, top, right, bottom } = bounds
  const [edge, ground, trail, alternate, lamp, props] = PALETTES[game.data.style]
  const salt = game.chapter + (game.memory ? 19 : 0)
  const path = game.data.path
  c.fillStyle = edge
  c.fillRect(left, top, right - left, bottom - top)
  const xx0 = Math.floor(left / 46) * 46 - 46
  const yy0 = Math.floor(top / 12) * 12 - 24
  for (let y = yy0; y < bottom + 24; y += 12) {
    const off = Math.abs(Math.round(y / 12)) % 2 ? 23 : 0
    for (let x0 = xx0; x0 < right + 46; x0 += 46) {
      const x = x0 + off
      const dy = y - pathY(path, x)
      if (x < game.minX - 22 || x > game.maxX + 22 || Math.abs(dy) > game.width + 13) {
        if (seed(x, y, salt) > 0.82) {
          c.fillStyle = ground
          c.fillRect(x - 13, y, 8 + Math.round(seed(x, y, 3) * 15), 1)
        }
        continue
      }
      const r = seed(x, y, salt)
      poly(
        c,
        [
          [x - 23, y],
          [x, y - 12],
          [x + 23, y],
          [x, y + 12],
        ],
        Math.abs(dy) < 47 + r * 10 ? (r < 0.17 ? alternate : trail) : r < 0.35 ? alternate : ground,
      )
      c.fillStyle = edge
      c.fillRect(x - 6, y + 5, Math.floor(r * 13 + 2), 1)
      if (r > 0.63) c.fillRect(x + 7, y - 4, 6, 1)
    }
  }
  if (game.data.style === 'ship') {
    // The playable surface is the ship's own midship deck, not a chain of little ships.
    for (
      let x = Math.max(game.minX + 4, Math.floor(left / 23) * 23);
      x < Math.min(right + 46, game.maxX);
      x += 23
    ) {
      const y = pathY(path, x)
      const toY = pathY(path, x + 23)
      for (const sign of [-1, 1]) {
        const rail = sign * (game.width + 1)
        poly(
          c,
          [
            [x, y + rail],
            [x + 23, toY + rail],
            [x + 23, toY + rail + 13],
            [x, y + rail + 13],
          ],
          sign < 0 ? '#513f33' : '#422e2d',
        )
        poly(
          c,
          [
            [x, y + rail - 2],
            [x + 23, toY + rail - 2],
            [x + 23, toY + rail + 2],
            [x, y + rail + 2],
          ],
          '#aa8256',
        )
      }
    }
    for (
      let x = Math.max(game.minX + 10, Math.floor(left / 31) * 31);
      x < Math.min(right + 30, game.maxX);
      x += 31
    ) {
      const y = pathY(path, x)
      for (const dir of [-1, 1]) {
        c.fillStyle = '#2a252b'
        c.fillRect(x, y + dir * 92 - 13, 4, 14)
        c.fillStyle = '#9c8056'
        c.fillRect(x - 2, y + dir * 92 - 13, 8, 3)
      }
    }
  }
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i]
    if (x < left - 260 || x > right + 260) continue
    const side = i % 3 === 1 ? 1 : -1
    const fy = y + side * (game.data.style === 'ship' && i > 0 ? game.width - 19 : game.width + 12)
    const ship = game.data.style === 'ship'
    const large = ship && i === 0 ? 'ironhold_boat' : ship ? props[i % 3] : props[i % props.length]
    const minor = ship ? props[(i + 1) % 2] : props[(i + 2) % props.length]
    const scale = large === 'ironhold_boat' ? 0.5 : 0.55 + seed(i, i, salt) * 0.22
    dot(c, x + 19, fy, 43, 10, '#12131b62')
    prop(c, imgs, large, x - 13, fy, scale)
    prop(c, imgs, minor, x + 67, y - side * (game.width + (ship ? -24 : 20)), 0.39)
    if (i === 0 || i === path.length - 1 || i % 3 === 1) {
      const lx = x + 46,
        ly = y + side * (game.width - 11)
      const g = c.createRadialGradient(lx, ly - 18, 1, lx, ly - 18, 74)
      g.addColorStop(0, lamp + '60')
      g.addColorStop(1, lamp + '00')
      c.fillStyle = g
      c.fillRect(lx - 74, ly - 92, 148, 148)
      prop(c, imgs, 'lamp', lx, ly, 0.55)
    }
  }
}
let groundCache
export function drawCampaignTerrain(c, game, bounds, imgs, time) {
  const { left, top, right, bottom } = bounds
  const salt = game.chapter + (game.memory ? 19 : 0)
  const edge = PALETTES[game.data.style][0]
  c.fillStyle = edge
  c.fillRect(left, top, right - left, bottom - top)
  // Reuse one bounded backing surface. Old chapters do not retain canvases.
  if (groundCache?.data !== game.data) {
    const x = game.minX - 240,
      y = Math.min(...game.data.path.map((p) => p[1])) - game.width - 350
    const r = game.maxX + 240,
      b = Math.max(...game.data.path.map((p) => p[1])) + game.width + 220
    const canvas = groundCache?.canvas || document.createElement('canvas')
    canvas.width = r - x
    canvas.height = b - y
    const ctx = canvas.getContext('2d', { alpha: false })
    ctx.setTransform(1, 0, 0, 1, -x, -y)
    ctx.imageSmoothingEnabled = false
    paintGround(ctx, game, { left: x, top: y, right: r, bottom: b }, imgs)
    groundCache = { data: game.data, canvas, x, y }
  }
  c.drawImage(groundCache.canvas, groundCache.x, groundCache.y)
  const target = game.target
  if (target) {
    if (game.data.style === 'ship' && game.index > 0 && game.index % 3 === 2) {
      poly(
        c,
        [
          [target.x + 30, target.y - 24],
          [target.x + 26, target.y - 115],
          [target.x + 33, target.y - 118],
          [target.x + 37, target.y - 24],
        ],
        '#735940',
      )
      poly(
        c,
        [
          [target.x + 26, target.y - 115],
          [target.x + 94, target.y - 102],
          [target.x + 33, target.y - 88],
        ],
        '#6d4548',
      )
    }
    const active = game.beat.kind === 'hold' && game.squadStarted
    const p = game.player
    const dx = target.x - p.x,
      dy = target.y - p.y
    const dist = Math.hypot(dx, dy)
    if (dist > 58) {
      for (let i = 1; i < 5; i++) {
        const f = Math.min(0.9, (i * 27) / dist)
        if (f < 0.88) dot(c, p.x + dx * f, p.y + dy * f, 3, 1.5, '#f2c76caa')
      }
    }
    dot(c, target.x, target.y, active ? 68 : 21, active ? 38 : 10, '#f4c96416', '#cfac66')
    if (active) {
      c.beginPath()
      c.ellipse(
        target.x,
        target.y,
        67,
        37,
        0,
        -Math.PI / 2,
        -Math.PI / 2 + (TAU * game.held) / game.beat.seconds,
      )
      c.strokeStyle = '#ffe1a0'
      c.lineWidth = 3
      c.stroke()
    }
  }
  if (game.patrol) {
    const { x, y, radius } = game.patrol
    dot(c, x, y, radius, radius * 0.63, '#ffd37b32', '#e4ac69')
    prop(c, imgs, 'lamp', x, y, 0.4)
  }
  if (game.warning) {
    const { x, y, radius, life } = game.warning
    dot(c, x, y, radius, radius * 0.6, '#f7764b55', '#ffa47b')
    dot(
      c,
      x,
      y,
      Math.max(2, radius * (1 - life / 0.85)),
      Math.max(2, radius * 0.6 * (1 - life / 0.85)),
      '#ffb16b51',
    )
  }
  if (game.memory || game.data.style === 'cathedral') {
    const p = game.player,
      lit = game.data.style === 'cathedral' && game.flare > 0
    const radius = lit ? 315 : game.memory ? 225 : 145
    const g = c.createRadialGradient(p.x, p.y - 12, 24, p.x, p.y - 12, radius)
    g.addColorStop(0, '#12152200')
    g.addColorStop(1, game.memory ? '#12152276' : '#10131cc4')
    c.fillStyle = g
    c.fillRect(left, top, right - left, bottom - top)
  }
  if (time && ['storm', 'snow', 'rain'].includes(game.sky)) {
    const snow = game.sky === 'snow'
    for (let i = 0; i < 75; i++) {
      const px = left + fract(seed(i, 1, salt) + time * (snow ? -0.017 : -0.079)) * (right - left)
      const py = top + fract(seed(i, 2, salt) + time * (snow ? 0.037 : 0.28)) * (bottom - top)
      c.fillStyle = snow ? '#dae4eb92' : '#a5cfee45'
      if (snow) c.fillRect(Math.round(px), Math.round(py), 2, 2)
      else
        poly(
          c,
          [
            [px, py],
            [px + 2, py],
            [px - 3, py + 9],
          ],
          '#a5cfee48',
        )
    }
  }
}

const CIVILIAN = {
  Kael: ['#322e34', '#685753', '#995957'],
  Danek: ['#302c3b', '#62606c', '#9d784d'],
  Sabin: ['#34322b', '#665a45', '#bdad76'],
  Isidor: ['#2c2938', '#555365', '#a397a5'],
  Corvin: ['#3a2e36', '#694751', '#ba945e'],
  Hadda: ['#342d37', '#785050', '#c67d65'],
  Mathis: ['#293843', '#557385', '#b9a778'],
  Brask: ['#343231', '#7c6654', '#aa8b66'],
  Lucan: ['#333644', '#59647b', '#b1a28d'],
  Aled: ['#382a36', '#75505f', '#a96d5e'],
}
export function drawCampaignWalker(c, game, imgs, time) {
  const p = game.player
  const role = game.data.role || 'Kael'
  const im = { Varric: imgs.varric, Ilse: imgs.ilse }[role]
  const walking = p.moving && time
  const step = walking ? Math.floor(time * 10) % 4 : 0
  const bob = walking && step % 2 ? -1 : 0
  c.save()
  c.translate(Math.round(p.x), Math.round(p.y) + bob)
  c.scale(p.fx < 0 ? -1 : 1, 1)
  if (im) {
    const size = 144
    c.filter = 'saturate(78%) brightness(90%)'
    c.drawImage(im, step * size, walking ? 144 : 0, size, size, -72, -110, 144, 144)
  } else {
    const [ink, coat, cuff] = CIVILIAN[role] || CIVILIAN.Kael
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    rect(-13, -6, 25, 5, '#131620')
    rect(-12, -15, 8, 14 + (step % 2), ink)
    rect(4, -17, 8, 14 - (step % 2), ink)
    rect(-13, -37, 27, 23, ink)
    rect(-10, -39, 19, 23, coat)
    rect(-6, -38, 10, 20, cuff)
    rect(7, -34, 6, 12, ink)
    rect(10, -26, 5, 6, cuff)
    rect(-10, -48, 16, 13, ink)
    rect(-8, -50, 12, 4, coat)
    rect(0, -44, 9, 7, '#ae846e')
    rect(5, -43, 4, 2, ink)
    rect(-7, -17, 15, 2, '#aa8963')
    if (role === 'Kael') {
      rect(-13, -43, 5, 31, '#754445')
      rect(-17, -35, 5, 25, '#503941')
    }
    if (role === 'Isidor' || role === 'Lucan' || role === 'Mathis') {
      rect(12, -26, 4, 8, cuff)
      rect(14, -25, 3, 6, '#d1b88d')
    }
  }
  c.restore()
  return true
}
