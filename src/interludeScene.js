// Renderer for Interlude 1 — Bread Before Midnight.
// Uses optional interlude_* sprites when available (drawn by Kiro into public/art/)
// and falls back to night/dawn-tinted existing Ashen Crown sprites so every segment
// reads as part of the game world rather than flat boxes.

import {
  ALLEYS,
  GATE_HEAP,
  MARKET_CROSSING_X,
  MARKET_SHADOW_ZONE,
  SEGMENT_BOUNDS,
  SHADOW_ZONES,
  VARRIC_SPOT,
} from './interlude.js'

const TAU = Math.PI * 2

const STREET_STRIPS = ['interlude_street', 'interlude_street_b', 'interlude_street_c']

export const INTERLUDE_OPTIONAL_FILES = [
  'interlude_odile',
  'interlude_cart',
  'interlude_patrol',
  'interlude_kitchen',
  'interlude_street',
  'interlude_street_b',
  'interlude_street_c',
  'interlude_night_cottage',
  'interlude_night_bakehouse',
  'interlude_night_tavern',
  'interlude_market',
  'interlude_river',
  'interlude_gate',
  'interlude_gauntlet',
  'interlude_shadow',
  'interlude_cloak',
  'interlude_cart_hide',
  'interlude_watch',
  'interlude_cone',
  'interlude_shield',
  'interlude_gauntlet_spark',
  'odile_cart',
  'patrol_lantern',
  'capital_gate',
  'kael_gauntlet',
]

// Tiny deterministic pseudo-random for stone cobbles and fog placement.
function hash(a, b) {
  let h = (Math.imul(a, 374761393) + Math.imul(b, 668265263)) ^ 0x5bd1e995
  h = Math.imul(h ^ (h >>> 13), 1274126177)
  return ((h ^ (h >>> 16)) >>> 0) / 4294967296
}

export function createInterludeRenderer(imgs) {
  const view = { x: 160, y: 0 }
  const tintCache = new Map()
  const cobbleCache = new Map()
  let t = 0

  // Bake filtered sprites once into offscreen canvases so Canvas2D never runs
  // expensive software ctx.filter passes on every frame.
  function getTinted(key, filter) {
    const im = imgs[key]
    if (!im) return null
    if (!filter) return im
    const cacheKey = key + '|' + filter
    let cached = tintCache.get(cacheKey)
    if (cached) return cached
    const off = document.createElement('canvas')
    off.width = im.width
    off.height = im.height
    const octx = off.getContext('2d')
    octx.filter = filter
    octx.drawImage(im, 0, 0)
    tintCache.set(cacheKey, off)
    return off
  }

  function drawTinted(c, key, dx, dy, dw, dh, filter, flip = false, alpha = 1) {
    const src = getTinted(key, filter)
    if (!src) return false
    c.save()
    c.globalAlpha = alpha
    if (flip) {
      c.translate(dx + dw / 2, dy)
      c.scale(-1, 1)
      c.drawImage(src, -dw / 2, 0, dw, dh)
    } else {
      c.drawImage(src, dx, dy, dw, dh)
    }
    c.restore()
    return true
  }

  function glow(c, x, y, r, color, power = 0.5) {
    const g = c.createRadialGradient(x, y, 0, x, y, r)
    g.addColorStop(0, color)
    g.addColorStop(0.38, color + '70')
    g.addColorStop(1, color + '00')
    c.save()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = Math.min(1, power)
    c.fillStyle = g
    c.fillRect(x - r, y - r, r * 2, r * 2)
    c.restore()
  }

  function box(c, x, y, w, h, color) {
    c.fillStyle = color
    c.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h))
  }

  function oval(c, x, y, rx, ry, color) {
    c.beginPath()
    c.ellipse(x, y, rx, ry, 0, 0, TAU)
    c.fillStyle = color
    c.fill()
  }

  function drawCobbles(c, left, top, w, h, base, stoneA, stoneB, edge) {
    const key = [base, stoneA, stoneB, edge].join('|')
    let pat = cobbleCache.get(key)
    if (!pat) {
      const tile = document.createElement('canvas')
      tile.width = 176
      tile.height = 112
      const tc = tile.getContext('2d')
      tc.fillStyle = base
      tc.fillRect(0, 0, tile.width, tile.height)
      for (let y = 0; y < tile.height; y += 14) {
        const shift = ((y / 14) & 1) * 11
        for (let x = -22; x < tile.width + 22; x += 22) {
          const r = hash(x + 101, y + 37)
          if (r < 0.22) continue
          const px = x + shift + (r > 0.6 ? 1 : 0)
          const py = y + (r < 0.4 ? 1 : 0)
          tc.fillStyle = r > 0.5 ? stoneA : stoneB
          tc.fillRect(px, py, 16 + Math.floor(r * 4), 10)
          if (edge && r > 0.58) {
            tc.fillStyle = edge
            tc.fillRect(px + 1, py, 10, 1)
          }
        }
      }
      pat = c.createPattern(tile, 'repeat')
      cobbleCache.set(key, pat)
    }
    c.fillStyle = pat
    c.fillRect(Math.round(left - 24), Math.round(top - 24), Math.round(w + 48), Math.round(h + 48))
  }

  // Paint cobbles only inside a rectangle (world coordinates). Used to fill the viewport round a backdrop PNG.
  function cobbleRect(c, x0, y0, x1, y1, base, stoneA, stoneB, edge) {
    if (x1 <= x0 || y1 <= y0) return
    c.save()
    c.beginPath()
    c.rect(x0, y0, x1 - x0, y1 - y0)
    c.clip()
    drawCobbles(c, x0, y0, x1 - x0, y1 - y0, base, stoneA, stoneB, edge)
    c.restore()
  }

  // Bake cart.png once with its apple mound masked out above the wooden rim so
  // only our burlap cloth + exact loaf count (or empty bed at dawn) renders.
  let cleanCart = null
  function getCleanCart(filter) {
    if (!imgs.cart) return null
    if (!cleanCart) {
      const im = imgs.cart
      const off = document.createElement('canvas')
      off.width = im.width
      off.height = im.height
      const octx = off.getContext('2d')
      octx.drawImage(im, 0, 0)
      const imgData = octx.getImageData(0, 0, off.width, off.height)
      const d = imgData.data
      for (let y = 0; y < off.height; y++) {
        for (let x = 0; x < off.width; x++) {
          // Only strip apples inside the upper bed area (keep handles, wheel, front/side boards)
          const inUpperBed = x >= 40 && x <= 132 && y <= 40 - Math.max(0, (x - 88) * 0.45)
          if (!inUpperBed) continue
          const i = (y * off.width + x) * 4
          if (d[i + 3] === 0) continue
          const r = d[i], g = d[i + 1], b = d[i + 2]
          // Apples in cart.png are bright saturated red/orange/olive-green
          const isApple = (r > 135 && r > g * 1.15 && b < 95) || (g > 110 && r > 110 && b < 60)
          if (isApple || (y < 24 && x > 42 && x < 126)) d[i + 3] = 0
        }
      }
      octx.putImageData(imgData, 0, 0)
      cleanCart = off
    }
    const key = 'cleanCart|' + (filter || '')
    let cached = tintCache.get(key)
    if (cached) return cached
    const out = document.createElement('canvas')
    out.width = cleanCart.width
    out.height = cleanCart.height
    const octx = out.getContext('2d')
    if (filter) octx.filter = filter
    octx.drawImage(cleanCart, 0, 0)
    tintCache.set(key, out)
    return out
  }

  function drawLoavesOnCart(c, cx, cy, count) {
    // Draped burlap blanket covering the cart bed (or empty plank floor at dawn)
    if (count > 0) {
      c.save()
      c.beginPath()
      c.moveTo(cx - 20, cy - 34)
      c.lineTo(cx + 8, cy - 46)
      c.lineTo(cx + 35, cy - 34)
      c.lineTo(cx + 8, cy - 22)
      c.closePath()
      c.fillStyle = '#5c412d'
      c.fill()
      c.strokeStyle = '#2d1e17'
      c.lineWidth = 1.5
      c.stroke()
      c.beginPath()
      c.moveTo(cx - 14, cy - 34)
      c.lineTo(cx + 8, cy - 43)
      c.lineTo(cx + 28, cy - 34)
      c.lineTo(cx + 8, cy - 25)
      c.closePath()
      c.fillStyle = '#75563c'
      c.fill()
      c.fillStyle = '#92705088'
      c.fillRect(cx - 4, cy - 36, 20, 2)
      c.fillRect(cx + 2, cy - 30, 14, 2)
      c.restore()
    } else {
      c.save()
      c.beginPath()
      c.moveTo(cx - 18, cy - 34)
      c.lineTo(cx + 8, cy - 45)
      c.lineTo(cx + 34, cy - 34)
      c.lineTo(cx + 8, cy - 23)
      c.closePath()
      c.fillStyle = '#2d201a'
      c.fill()
      c.strokeStyle = '#1b1312'
      c.lineWidth = 1.5
      c.stroke()
      c.strokeStyle = '#402e24'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(cx - 8, cy - 31)
      c.lineTo(cx + 18, cy - 41)
      c.moveTo(cx + 1, cy - 27)
      c.lineTo(cx + 26, cy - 37)
      c.stroke()
      c.restore()
    }
    const slots = [
      [-6, -34],
      [7, -38],
      [19, -34],
      [1, -41],
      [13, -41],
      [7, -47],
    ]
    for (let i = 0; i < Math.min(6, count); i++) {
      const [ox, oy] = slots[i]
      box(c, cx + ox - 7, cy + oy - 3, 14, 7, '#6b3a1e')
      box(c, cx + ox - 6, cy + oy - 4, 12, 6, '#b87638')
      box(c, cx + ox - 4, cy + oy - 4, 8, 3, '#e2a65c')
      box(c, cx + ox - 2, cy + oy - 3, 2, 2, '#6b3a1e')
      box(c, cx + ox + 2, cy + oy - 3, 2, 2, '#6b3a1e')
    }
  }

  function drawOdileAndCart(c, game, time) {
    const p = game.player
    const x = Math.round(p.x)
    const y = Math.round(p.y)
    const dir = p.fx < -0.1 ? -1 : 1
    const bob = p.moving ? Math.sin(time * 10) * 1.8 : 0
    const crouchY = p.crouching ? 12 : 0
    const hidden = game.hidden

    const cartX = x + dir * 32
    const cartY = y + 2

    // Soft ground shadow
    oval(c, x, y + 1, 20, 7, '#0d0917aa')
    oval(c, cartX, cartY + 2, 34, 11, '#0d0917aa')

    // Optional dedicated Odile+cart sprite from Kiro
    const comboKey = imgs.interlude_cart ? 'interlude_cart' : imgs.odile_cart ? 'odile_cart' : null
    if (comboKey) {
      // Holding Space: the dedicated crouch sheet (two breathing frames per loaf row) when it is loaded.
      const crouchSheet = p.crouching && imgs.interlude_cart_hide ? imgs.interlude_cart_hide : null
      const im = crouchSheet ?? imgs[comboKey]
      const rows = Math.max(1, Math.round(im.height / 144))
      const row = Math.min(rows - 1, game.loaves)
      c.save()
      c.translate(x + dir * 14, y + (crouchSheet ? 0 : crouchY * 0.5))
      c.scale(dir, 1)
      if (hidden) c.globalAlpha = 0.58
      if (crouchSheet) {
        const frames = Math.max(1, Math.floor(im.width / 144))
        c.drawImage(im, (Math.floor(time * 1.4) % frames) * 144, row * 144, 144, 144, -72, -110, 144, 144)
      } else if (im.width >= 288 && im.height >= 144) {
        const frame = p.moving ? Math.floor(time * 8) % Math.max(1, Math.floor(im.width / 144)) : 0
        c.drawImage(im, frame * 144, row * 144, 144, 144, -72, -110, 144, 144)
      } else {
        c.drawImage(im, -im.width / 2, -im.height + 8)
      }
      c.restore()
      return
    }

    // Fallback: night-tinted Mira sprite as Odile + Emberfall cart with exact loaf count
    c.save()
    if (hidden) c.globalAlpha = 0.55
    const odileFilter = hidden
      ? 'brightness(0.45) saturate(0.55) hue-rotate(-14deg)'
      : game.segment === 'gate'
        ? 'brightness(0.76) saturate(0.72) contrast(1.06)'
        : 'brightness(0.72) saturate(0.82)'

    // Draw cart behind or beside depending on facing
    const cartFirst = p.fy > 0.15
    const drawCart = () => {
      const cleaned = getCleanCart(odileFilter)
      if (cleaned) {
        c.save()
        if (dir < 0) {
          c.translate(cartX, cartY - 54)
          c.scale(-1, 1)
          c.drawImage(cleaned, -42, 0, 84, 58)
        } else {
          c.drawImage(cleaned, cartX - 42, cartY - 54, 84, 58)
        }
        c.restore()
      } else {
        box(c, cartX - 28, cartY - 26, 56, 20, '#4f3326')
      }
      drawLoavesOnCart(c, cartX, cartY + (p.moving ? Math.sin(time * 10 + 1) * 0.7 : 0), game.loaves)
    }

    const drawOdile = () => {
      if (imgs.interlude_odile) {
        drawTinted(c, 'interlude_odile', x - 36, y - 92 + crouchY, 72, 92 - crouchY * 0.4, odileFilter, dir < 0)
      } else if (imgs.mira) {
        const frame = Math.floor(time * (p.moving ? 9 : 4)) % 8
        c.save()
        c.translate(x, y + bob)
        c.scale(dir, p.crouching ? 0.78 : 1)
        c.drawImage(getTinted('mira', odileFilter), frame * 144, 0, 144, 144, -72, -110, 144, 144)
        // Subtle apron shawl cue distinguishing Odile from Mira
        box(c, -8, -42, 16, 18, '#b8a082aa')
        box(c, -7, -26, 14, 4, '#6e4e38cc')
        c.restore()
      } else {
        box(c, x - 10, y - 42 + crouchY, 20, 42 - crouchY, '#7b6352')
      }
    }

    if (cartFirst) {
      drawCart()
      drawOdile()
    } else {
      drawOdile()
      drawCart()
    }
    if (hidden) {
      // Quiet cool rim so player immediately recognizes Odile is tucked safely in shadow
      c.strokeStyle = '#7ea3d488'
      c.lineWidth = 1.5
      c.beginPath()
      c.ellipse(x + dir * 12, y - 16 + crouchY * 0.5, 42, 24, 0, 0, TAU)
      c.stroke()
    }
    c.restore()
  }

  // Where the lamp glass sits on each row of interlude_patrol.png, in pixels from the feet (facing right).
  const PATROL_GLASS = [
    [19, -21],
    [18, -40],
    [16, -20],
  ]

  function drawPatrol(c, pat, time, target) {
    const x = Math.round(pat.x)
    const y = Math.round(pat.y)
    const dir = pat.fx < -0.1 ? -1 : 1
    const angle = Math.atan2(pat.fy * 1.55, pat.fx)
    const toOdile = target ? Math.hypot(target.x - pat.x, target.y - pat.y) : Infinity

    // Lantern light cone on the ground
    if (!pat.tookLoaf) {
      if (imgs.interlude_cone) {
        // Stepped, dithered cone from the art. Row 0 while patrolling, row 1 (wider, hotter) while a patrol comes over.
        const cone = imgs.interlude_cone
        c.save()
        c.translate(x + dir * 14, y - 4)
        if (Math.abs(pat.fy) < 0.18) c.scale(dir, 1)
        else c.rotate(Math.atan2(pat.fy, pat.fx))
        c.drawImage(cone, 0, pat.state === 'approach' ? 96 : 0, 192, 96, -6, -48, 192, 96)
        c.restore()
      } else {
        const coneLen = pat.range
        const spread = pat.halfAngle
        c.save()
        c.translate(x + dir * 10, y - 6)
        const grad = c.createRadialGradient(0, 0, 8, 0, 0, coneLen)
        if (pat.state === 'approach') {
          grad.addColorStop(0, '#ffcb6ba8')
          grad.addColorStop(0.55, '#ff8e3855')
          grad.addColorStop(1, '#ff772200')
        } else {
          grad.addColorStop(0, '#ffd98588')
          grad.addColorStop(0.55, '#e89d4240')
          grad.addColorStop(1, '#c8772a00')
        }
        c.fillStyle = grad
        c.beginPath()
        c.moveTo(0, 0)
        c.arc(0, 0, coneLen, angle - spread, angle + spread)
        c.closePath()
        c.scale(1, 0.72)
        c.fill()
        c.restore()
      }
    }

    oval(c, x, y + 1, 18, 6, '#0b0814b0')

    const custom = imgs.interlude_patrol ? 'interlude_patrol' : imgs.patrol_lantern ? 'patrol_lantern' : null
    if (custom) {
      const im = imgs[custom]
      const rows = Math.max(1, Math.round(im.height / 144))
      // Rows: 0 walk, 1 look (lantern raised at the end of a beat), 2 ask (shutter open, hand out).
      const asking = (pat.state === 'approach' && toOdile <= 70) || (pat.state === 'done' && !pat.moving)
      const atEnd = pat.state === 'patrol' && (pat.x - pat.minX < 10 || pat.maxX - pat.x < 10)
      const row = rows >= 3 ? (asking ? 2 : atEnd ? 1 : 0) : 0
      const frames = Math.max(1, Math.floor(im.width / 144))
      const frame = Math.floor(time * (row === 0 ? 8 : 5)) % frames
      c.save()
      c.translate(x, y)
      c.scale(dir, 1)
      c.drawImage(im, frame * 144, row * 144, 144, 144, -72, -110, 144, 144)
      c.restore()
      const [gx, gy] = PATROL_GLASS[Math.min(row, PATROL_GLASS.length - 1)]
      glow(c, x + dir * gx, y + gy, 34, pat.state === 'approach' ? '#ffaa44' : '#ffbe55', 0.28 + 0.05 * Math.sin(time * 7 + pat.id))
    } else if (imgs.guard) {
      const frame = Math.floor(time * (pat.moving ? 9 : 4)) % 8
      const row = pat.moving ? 1 : 0
      c.save()
      c.translate(x, y)
      c.scale(dir, 1)
      c.drawImage(
        getTinted('guard', 'brightness(0.58) saturate(0.75) hue-rotate(-8deg)'),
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
      // Lantern prop held out front
      const lx = x + dir * 22
      const ly = y - 34
      box(c, lx - 3, ly - 5, 6, 9, '#3a2b20')
      box(c, lx - 2, ly - 3, 4, 5, pat.state === 'approach' ? '#fff2b0' : '#ffcf6b')
      glow(c, lx, ly, 42, pat.state === 'approach' ? '#ffaa44' : '#ffbe55', 0.55 + 0.08 * Math.sin(time * 7 + pat.id))
    } else {
      box(c, x - 9, y - 44, 18, 44, '#363b52')
    }
  }

  function drawKitchen(c, game, left, top, w, h, time) {
    if (imgs.interlude_kitchen) {
      // The picture is a room, not a screen: the building's dark fills everything round it.
      box(c, left - 24, top - 24, w + 48, h + 48, '#0c0910')
      c.drawImage(imgs.interlude_kitchen, 0, -140, 420, 260)
    } else {
      // Dark enclosed stone exterior around the cozy candlelit company kitchen
      box(c, left - 24, top - 24, w + 48, h + 48, '#0c0910')
      // Interior cobbled stone floor strictly inside the kitchen room
      c.save()
      c.beginPath()
      c.rect(-2, -48, 378, 126)
      c.clip()
      drawCobbles(c, -2, -48, 378, 126, '#2b1e1a', '#3f2c24', '#34241f', '#634535')
      c.restore()
      // Room floor border trim
      box(c, -6, 74, 386, 8, '#171115')
      box(c, -8, -196, 8, 278, '#171115')
      box(c, 374, -196, 8, 278, '#171115')
      // Kitchen back plaster & timber wall
      box(c, -2, -186, 378, 142, '#2d201c')
      box(c, -2, -186, 378, 8, '#1a1213')
      box(c, -2, -52, 378, 10, '#4f3529')
      box(c, -2, -52, 378, 2, '#6e4c3a')
      // Timber beams & hanging shelf
      for (let bx = 18; bx < 368; bx += 108) {
        box(c, bx, -186, 12, 134, '#3e271c')
        box(c, bx + 2, -186, 3, 134, '#593927')
      }
      // Shelf with bread loaves and clay jars
      box(c, 150, -118, 92, 6, '#523424')
      box(c, 152, -118, 88, 2, '#734b34')
      for (const [lx, ly] of [
        [162, -124],
        [182, -124],
      ]) {
        box(c, lx, ly, 14, 6, '#7a4522')
        box(c, lx + 2, ly - 1, 10, 4, '#c4813e')
      }
      box(c, 212, -130, 10, 12, '#6a4c3e')
      box(c, 226, -128, 8, 10, '#4c3a35')
      // Stone arch hearth on left back wall
      box(c, 48, -118, 82, 74, '#3a3030')
      box(c, 52, -114, 74, 70, '#4a3d3b')
      box(c, 60, -102, 58, 58, '#1c1313')
      box(c, 68, -90, 42, 46, '#271915')
      const flick = Math.sin(time * 9) * 2
      box(c, 74, -56, 30, 8, '#a63e1c')
      box(c, 76, -64 + flick * 0.4, 26, 12, '#e86e25')
      box(c, 81, -72 - flick * 0.5, 16, 14, '#ffb946')
      box(c, 85, -70, 8, 8, '#fff2ad')
      glow(c, 89, -70, 138, '#ff8e38', 0.6 + 0.08 * Math.sin(time * 6))
      // Prep table & barrels & flour sacks
      drawTinted(c, 'barrel', 164, -76, 40, 50, 'brightness(0.72) saturate(0.82)')
      drawTinted(c, 'crate', 210, -78, 46, 50, 'brightness(0.68) saturate(0.78)')
      drawTinted(c, 'barrel', 14, -26, 38, 46, 'brightness(0.62) saturate(0.72)')
      // Stacked flour sacks
      oval(c, 262, -32, 12, 10, '#786655')
      oval(c, 262, -34, 10, 7, '#a89278')
      oval(c, 278, -28, 11, 9, '#6e5c4c')
      oval(c, 278, -30, 9, 6, '#99836a')
      // Recessed timber doorway leading east to the night street
      box(c, 308, -118, 48, 76, '#4a3225')
      box(c, 314, -112, 36, 70, '#121828')
      box(c, 318, -108, 28, 66, '#0d1220')
      box(c, 344, -76, 3, 5, '#c99b56')
      glow(c, 332, -46, 78, '#5e88ba', 0.36)
      // Flickering candles
      for (const [cx, cy] of [
        [156, -118],
        [240, -118],
        [294, -52],
      ]) {
        box(c, cx - 2, cy - 10, 4, 10, '#f0dec0')
        box(c, cx - 1, cy - 13, 2, 4, '#fff2aa')
        glow(c, cx, cy - 12, 56, '#ffae44', 0.48 + 0.09 * Math.sin(time * 7 + cx))
      }
    }

    drawOdileAndCart(c, game, time)

    // Subtle candlelit vignette wash
    const wash = c.createLinearGradient(left, top, left + w, top + h)
    wash.addColorStop(0, '#ffae4b1e')
    wash.addColorStop(0.55, '#19122410')
    wash.addColorStop(1, '#0c0d1f70')
    c.fillStyle = wash
    c.fillRect(left, top, w, h)
  }

  function drawStreets(c, game, left, top, w, h, time) {
    drawCobbles(c, left, top, w, h, '#141826', '#23293c', '#1c2132', '#3a4460')

    // Distinct extension building layouts per alley using existing night-regraded houses.
    // Keep the unique chalk-stroked bakehouse out of Alley 2 and 3 wings so it stays distinctive.
    const alleyWings = [
      [
        ['interlude_night_cottage', 980, -252, 210, 224, false],
        ['interlude_night_bakehouse', 1200, -238, 198, 218, false],
        ['interlude_night_tavern', 1430, -286, 232, 260, true],
      ],
      [
        ['interlude_night_tavern', 980, -286, 232, 260, false],
        ['interlude_night_cottage', 1215, -252, 210, 224, true],
        ['interlude_night_cottage', 1440, -248, 204, 220, false],
      ],
      [
        ['interlude_night_cottage', 985, -250, 206, 222, true],
        ['interlude_night_tavern', 1200, -286, 232, 260, true],
        ['interlude_night_cottage', 1438, -252, 210, 224, false],
      ],
    ]

    // Anchor the west edge of Alley 1 so the player does not start beside bare cobbles.
    drawTinted(c, 'interlude_night_cottage', -65, -252, 210, 224, '', false)
    drawTinted(c, 'lamp', 82, -108, 24, 96, 'brightness(0.66) saturate(0.75)')
    glow(c, 94, -88, 72, '#ffae48', 0.32 + 0.04 * Math.sin(time * 5 + 94))

    for (let i = 0; i < ALLEYS.length; i++) {
      const alley = ALLEYS[i]
      const ax = alley.startX
      if (ax + 1720 < left - 120 || ax > left + w + 120) continue

      // Alley 1 keeps the chalked bakehouse; alleys 2 and 3 have their own fronts.
      const strip = imgs[STREET_STRIPS[i]] ?? imgs.interlude_street
      if (strip) {
        c.drawImage(strip, ax, -220, 1020, 320)
      } else {
        const houses = [
          ['cottage', 65, -242, 180, 214, false],
          ['tavern', 278, -280, 200, 250, true],
          ['bakehouse', 485, -242, 182, 214, false],
          ['cottage', 690, -240, 180, 212, true],
          ['tavern', 875, -280, 200, 250, false],
        ]
        for (const [key, hx, hy, hw, hh, flip] of houses) {
          const useKey = imgs[key] ? key : 'cottage'
          drawTinted(
            c,
            useKey,
            ax + hx - hw / 2,
            hy,
            hw,
            hh,
            'brightness(0.42) saturate(0.55) hue-rotate(-16deg)',
            flip,
          )
        }
      }

      // Extension frontage joining each alley seamlessly into the next lane
      for (const [key, lx, ly, lw, lh, flip] of alleyWings[i]) {
        const fallback = key.replace('interlude_night_', '')
        const useKey = imgs[key] ? key : imgs[fallback] ? fallback : 'cottage'
        const filter = imgs[key]
          ? ''
          : 'brightness(0.42) saturate(0.55) hue-rotate(-16deg)'
        drawTinted(c, useKey, ax + lx, ly, lw, lh, filter, flip)
      }

      // Warm lamps marking the extension & lane turns
      for (const lx of [1065, 1345, 1615]) {
        drawTinted(c, 'lamp', ax + lx - 12, -108, 24, 96, 'brightness(0.66) saturate(0.75)')
        glow(c, ax + lx, -88, 76, '#ffae48', 0.34 + 0.04 * Math.sin(time * 5 + ax + lx))
      }

      // Night-tinted watch tower framing the turn into Alley 2 and Alley 3
      if (i > 0) {
        drawTinted(
          c,
          'tower',
          ax - 68,
          -256,
          144,
          224,
          'brightness(0.42) saturate(0.5) hue-rotate(-16deg)',
          false,
        )
        glow(c, ax + 4, -84, 70, '#ffae48', 0.28 + 0.03 * Math.sin(time * 4 + ax))
      }
    }

    // Soft eaves shadow alcoves where Space hides Odile & the cart (no harsh rectangular edges)
    for (const z of SHADOW_ZONES) {
      if (z.x + z.w < left - 60 || z.x > left + w + 60) continue
      const cx = z.x + z.w / 2
      const cy = z.y + z.h * 0.56
      c.save()
      c.translate(cx, cy)
      c.scale(1, 0.58)
      const grad = c.createRadialGradient(0, 0, 10, 0, 0, z.w * 0.68)
      grad.addColorStop(0, '#04060ed9')
      grad.addColorStop(0.62, '#0609169c')
      grad.addColorStop(1, '#06091600')
      c.fillStyle = grad
      c.beginPath()
      c.arc(0, 0, z.w * 0.68, 0, TAU)
      c.fill()
      c.restore()
      if (imgs.interlude_shadow) {
        c.save()
        c.globalAlpha = 0.72
        c.drawImage(imgs.interlude_shadow, z.x, z.y, z.w, z.h)
        c.restore()
      }
    }

    // Depth-sorted actors (Odile+cart and patrols)
    const actors = [
      { y: game.player.y, draw: () => drawOdileAndCart(c, game, time) },
      ...game.patrols.map((pat) => ({ y: pat.y, draw: () => drawPatrol(c, pat, time, game.player) })),
    ]
    actors.sort((a, b) => a.y - b.y)
    for (const a of actors) a.draw()

    // South foreground silhouettes for alley framing
    for (const alley of ALLEYS) {
      const ax = alley.startX
      for (const [key, sx, sw, sh, flip] of [
        ['barrel', 150, 34, 42, false],
        ['crate', 410, 42, 46, true],
        ['barrel', 630, 34, 42, false],
        ['crate', 840, 42, 46, false],
        ['barrel', 1120, 34, 42, true],
        ['crate', 1420, 42, 46, false],
      ]) {
        const px = ax + sx
        if (px + sw < left - 20 || px > left + w + 20) continue
        drawTinted(c, key, px, 58, sw, sh, 'brightness(0.32) saturate(0.5)', flip, 0.92)
      }
    }

    // Cool night atmosphere wash
    const night = c.createLinearGradient(left, top, left, top + h)
    night.addColorStop(0, '#090e2666')
    night.addColorStop(0.55, '#0b102424')
    night.addColorStop(1, '#0608146e')
    c.fillStyle = night
    c.fillRect(left, top, w, h)
  }

  function drawMarket(c, game, left, top, w, h, time) {
    if (imgs.interlude_market) {
      // Night cobbles under the whole viewport, and unlit masses of the same houses beyond the picture's sides.
      drawCobbles(c, left, top, w, h, '#141826', '#23293c', '#1c2132', '#3a4460')
      const wallLine = -52
      // Night masonry round the picture, darker than the street cobbles so the lit houses stay the focus.
      const mason = ['#08080f', '#0f1019', '#0b0c15', '#171a27']
      cobbleRect(c, left - 24, top - 24, left + w + 24, -240, ...mason)
      cobbleRect(c, left - 24, -240, -40, wallLine, ...mason)
      cobbleRect(c, 580, -240, left + w + 24, wallLine, ...mason)
      c.drawImage(imgs.interlude_market, -40, -240, 620, 420)
    } else {
      drawCobbles(c, left, top, w, h, '#171b2a', '#282f44', '#1f2538', '#444e6c')
      // Cross street running north-south (where the watch marches west/away)
      box(c, MARKET_CROSSING_X - 58, top - 24, 116, h + 48, '#202638')
      for (let y = top - 20; y < top + h + 20; y += 16) {
        box(c, MARKET_CROSSING_X - 58, y, 4, 10, '#3a425a')
        box(c, MARKET_CROSSING_X + 54, y, 4, 10, '#3a425a')
      }
      // Corner Emberfall buildings framing the market square
      drawTinted(c, 'tavern', 20, -292, 182, 232, 'brightness(0.45) saturate(0.6) hue-rotate(-14deg)')
      drawTinted(c, 'tower', 345, -280, 145, 224, 'brightness(0.42) saturate(0.55) hue-rotate(-16deg)')
      drawTinted(c, 'cottage', 370, -220, 165, 194, 'brightness(0.38) saturate(0.5) hue-rotate(-18deg)', true)
      drawTinted(c, 'lamp', 194, -102, 24, 96, 'brightness(0.68) saturate(0.75)')
      drawTinted(c, 'lamp', 346, -102, 24, 96, 'brightness(0.68) saturate(0.75)')
      glow(c, 206, -84, 80, '#ffae48', 0.36)
      glow(c, 358, -84, 80, '#ffae48', 0.36)
      drawTinted(c, 'crate', 110, -52, 42, 46, 'brightness(0.5) saturate(0.65)')
      drawTinted(c, 'barrel', 152, -46, 34, 42, 'brightness(0.5) saturate(0.65)')
    }

    // Shadow alcove west of the crossing where Odile can wait while the column marches past
    const mz = MARKET_SHADOW_ZONE
    c.save()
    c.translate(mz.x + mz.w / 2, mz.y + mz.h * 0.56)
    c.scale(1, 0.58)
    const mgrad = c.createRadialGradient(0, 0, 10, 0, 0, mz.w * 0.68)
    mgrad.addColorStop(0, '#04060ed9')
    mgrad.addColorStop(0.62, '#0609169c')
    mgrad.addColorStop(1, '#06091600')
    c.fillStyle = mgrad
    c.beginPath()
    c.arc(0, 0, mz.w * 0.68, 0, TAU)
    c.fill()
    c.restore()
    if (imgs.interlude_shadow) {
      c.save()
      c.globalAlpha = 0.72
      c.drawImage(imgs.interlude_shadow, mz.x, mz.y, mz.w, mz.h)
      c.restore()
    }

    // Watch column + Kael (ALWAYS back frames only, NEVER show Kael's face!)
    const actors = [{ y: game.player.y, draw: () => drawOdileAndCart(c, game, time) }]
    if (game.marketState === 'crowd') {
      const cy = game.crowdY
      for (let row = 0; row < 6; row++) {
        for (const ox of [-26, 22]) {
          const gx = MARKET_CROSSING_X + ox
          const gy = cy + row * 48
          if (gy < top - 80 || gy > top + h + 120) continue
          actors.push({
            y: gy,
            draw() {
              oval(c, gx, gy + 1, 17, 6, '#090714a8')
              const frame = Math.floor(time * 9 + gx * 0.05 + row) % 8
              if (imgs.interlude_watch || imgs.guard) {
                c.save()
                c.translate(Math.round(gx), Math.round(gy))
                c.drawImage(
                  imgs.interlude_watch
                    ? getTinted('interlude_watch', 'brightness(0.9)')
                    : getTinted('guard', 'brightness(0.56) saturate(0.75)'),
                  frame * 144,
                  4 * 144,
                  144,
                  144,
                  -72,
                  -110,
                  144,
                  144,
                )
                c.restore()
              }
            },
          })
        }
      }
    } else if (game.marketState === 'passing' || game.marketState === 'open') {
      const cy = game.columnY
      // Lead guards marching away (back walk row 4)
      const formations = [
        [MARKET_CROSSING_X - 24, cy - 68, false],
        [MARKET_CROSSING_X + 24, cy - 68, false],
        [MARKET_CROSSING_X - 28, cy - 22, false],
        [MARKET_CROSSING_X + 28, cy - 22, false],
        // Kael in red cloak & blue sword light, leading from behind
        [MARKET_CROSSING_X, cy + 28, true],
        [MARKET_CROSSING_X - 24, cy + 82, false],
        [MARKET_CROSSING_X + 24, cy + 82, false],
      ]
      for (const [gx, gy, isKael] of formations) {
        if (gy < top - 80 || gy > top + h + 120) continue
        actors.push({
          y: gy,
          draw() {
            oval(c, gx, gy + 1, isKael ? 22 : 17, 6, '#090714a8')
            const frame = Math.floor(time * 9 + gx * 0.05) % 8
            if (isKael) {
              // Red cloak & cyan-blue sword glow, strictly back-walk row 4 (never face!)
              glow(c, gx + 14, gy - 44, 58, '#4bbaff', 0.44 + 0.1 * Math.sin(time * 7))
              if (imgs.kael) {
                c.save()
                c.translate(Math.round(gx), Math.round(gy))
                // Row 4 (sy = 576) is strictly the back-walking animation of kael.png
                c.drawImage(
                  getTinted('kael', 'brightness(0.86) contrast(1.06)'),
                  frame * 144,
                  4 * 144,
                  144,
                  144,
                  -72,
                  -110,
                  144,
                  144,
                )
                c.restore()
              } else {
                box(c, gx - 12, gy - 46, 24, 46, '#8e2a30')
              }
              // Blue blade edge glimmer over right shoulder
              glow(c, gx + 20, gy - 54, 24, '#8aeaff', 0.52)
            } else if (imgs.interlude_watch || imgs.guard) {
              c.save()
              c.translate(Math.round(gx), Math.round(gy))
              // Row 4 = back-walking soldier. The town watch has its own sheet; Royal Guard colours are the fallback.
              c.drawImage(
                imgs.interlude_watch ? getTinted('interlude_watch', 'brightness(0.92)') : getTinted('guard', 'brightness(0.56) saturate(0.75)'),
                frame * 144,
                4 * 144,
                144,
                144,
                -72,
                -110,
                144,
                144,
              )
              c.restore()
            }
          },
        })
      }
    }

    actors.sort((a, b) => a.y - b.y)
    for (const a of actors) a.draw()

    // Midnight bell ripple wave
    if (game.bellPulse > 0) {
      const k = 1 - game.bellPulse
      c.save()
      c.globalAlpha = game.bellPulse * 0.72
      c.strokeStyle = '#c8e4ff'
      c.lineWidth = 3.5
      c.beginPath()
      c.ellipse(MARKET_CROSSING_X + 60, -110, 40 + k * 420, (40 + k * 420) * 0.62, 0, 0, TAU)
      c.stroke()
      c.restore()
    }

    const wash = c.createLinearGradient(left, top, left, top + h)
    wash.addColorStop(0, '#0a102658')
    wash.addColorStop(1, '#0709176e')
    c.fillStyle = wash
    c.fillRect(left, top, w, h)
  }

  function drawRiver(c, game, left, top, w, h, time) {
    if (imgs.interlude_river) {
      // Beyond the picture: the wall above, the slate quay to the west, black water to the east.
      const wallLine = -60
      const lip = 338
      cobbleRect(c, left - 24, top - 24, left + w + 24, wallLine, '#080b11', '#121923', '#1a2230', '#242e40')
      cobbleRect(c, left - 24, wallLine, lip, top + h + 24, '#0c1119', '#141c2a', '#1b2536', '#2d3b52')
      box(c, lip, wallLine, left + w + 24 - lip, top + h + 24 - wallLine, '#0b1826')
      for (let i = 0; i < 18; i++) {
        const wy = wallLine + 20 + ((i * 29 + time * 9) % (top + h + 24 - wallLine - 20))
        const wx = lip + 24 + ((i * 47) % 360)
        box(c, wx, wy, 20 + Math.sin(time * 2 + i) * 6, 2, '#2f637866')
      }
      c.drawImage(imgs.interlude_river, -30, -210, 560, 380)
    } else {
      drawCobbles(c, left, top, w, h, '#141a29', '#232c40', '#1c2436', '#3d4c68')
      // Dark river water east of the stone quay
      const waterX = 338
      box(c, waterX, top - 24, left + w - waterX + 40, h + 48, '#0c2030')
      for (let i = 0; i < 18; i++) {
        const wy = top + ((i * 29 + time * 11) % (h + 40)) - 20
        const wx = waterX + 18 + ((i * 47) % 140)
        box(c, wx, wy, 20 + Math.sin(time * 2 + i) * 8, 2, '#3a668066')
      }
      // Stone quay lip
      box(c, waterX - 8, top - 24, 10, h + 48, '#3f495e')
      box(c, waterX - 2, top - 24, 3, h + 48, '#667591')

      // Waiting wooden boat (slice ONE frame from the 4-frame ironhold_boat sheet)
      const boatX = 414
      const boatY = 20 + Math.sin(time * 2.1) * 2
      if (imgs.ironhold_boat) {
        const boatSheet = getTinted('ironhold_boat', 'brightness(0.68) saturate(0.75)')
        const fw = Math.floor(boatSheet.width / 4)
        const fi = Math.floor(time * 2) % 4
        c.drawImage(boatSheet, fi * fw, 0, fw, boatSheet.height, boatX - 72, boatY - 46, 144, 90)
      } else {
        oval(c, boatX, boatY, 54, 19, '#2a1d1a')
        oval(c, boatX, boatY - 3, 46, 14, '#432e26')
      }
      // Hooded silhouettes seated low inside the boat
      for (const [fx, fy] of [
        [-22, -4],
        [-2, 3],
        [16, 10],
      ]) {
        oval(c, boatX + fx, boatY + fy, 7, 10, '#131726')
        oval(c, boatX + fx, boatY + fy - 11, 5, 5, '#1b2033')
      }

      // River gate masonry backdrop
      drawTinted(c, 'gate', 228, -220, 152, 182, 'brightness(0.4) saturate(0.55) hue-rotate(-14deg)')
      drawTinted(c, 'barrel', 150, -56, 36, 44, 'brightness(0.55) saturate(0.65)')
      drawTinted(c, 'lamp', 318, -94, 22, 88, 'brightness(0.65) saturate(0.75)')
      glow(c, 329, -76, 86, '#ffbe58', 0.44 + 0.06 * Math.sin(time * 5))
    }

    // Varric standing by the boat
    const vx = VARRIC_SPOT.x
    const vy = VARRIC_SPOT.y
    oval(c, vx, vy + 1, 20, 7, '#090714b0')
    if (imgs.varric) {
      const frame = Math.floor(time * 5) % 8
      c.save()
      c.translate(vx, vy)
      c.scale(-1, 1) // face Odile approaching from the west
      c.drawImage(
        getTinted('varric', 'brightness(0.66) saturate(0.78)'),
        frame * 144,
        0,
        144,
        144,
        -72,
        -110,
        144,
        144,
      )
      c.restore()
    } else {
      box(c, vx - 10, vy - 46, 20, 46, '#39455c')
    }

    drawOdileAndCart(c, game, time)

    const wash = c.createLinearGradient(left, top, left + w, top + h)
    wash.addColorStop(0, '#0a102460')
    wash.addColorStop(1, '#0915297a')
    c.fillStyle = wash
    c.fillRect(left, top, w, h)
  }

  function drawGate(c, game, left, top, w, h, time) {
    const customGate = imgs.interlude_gate ? 'interlude_gate' : imgs.capital_gate ? 'capital_gate' : null
    if (customGate) {
      // Dawn stone beyond the picture: the wall above the line, the paving below it.
      const wallLine = -52
      cobbleRect(c, left - 24, top - 24, left + w + 24, wallLine, '#2c2a3e', '#3a3650', '#4a4662', '#5d5877')
      cobbleRect(c, left - 24, wallLine, left + w + 24, top + h + 24, '#2c2a3e', '#353249', '#403c56', '#746d86')
      c.drawImage(imgs[customGate], -40, -230, 540, 380)
    } else {
      drawCobbles(c, left, top, w, h, '#2c3547', '#3f4a5e', '#354054', '#63718a')
      // Cold dawn West Gate archway in the mist
      drawTinted(c, 'gate', 190, -242, 232, 240, 'brightness(0.55) saturate(0.45) contrast(0.95)')
      drawTinted(c, 'tower', -25, -240, 150, 220, 'brightness(0.48) saturate(0.42)', false, 0.78)
    }

    // Folded angular cloak helper so fallen cloaks never read like round puddles (zero blood)
    function drawFoldedCloak(cx, cy, scale, fill, hi, trim) {
      c.save()
      c.translate(cx, cy)
      c.scale(scale, scale)
      c.beginPath()
      c.moveTo(-22, 4)
      c.lineTo(-16, -9)
      c.lineTo(4, -12)
      c.lineTo(22, -4)
      c.lineTo(18, 7)
      c.lineTo(2, 9)
      c.lineTo(-10, 6)
      c.closePath()
      c.fillStyle = fill
      c.fill()
      c.strokeStyle = '#1b2030'
      c.lineWidth = 1.5
      c.stroke()
      // Draped cloth folds & gold/slate clasp
      c.fillStyle = hi
      c.beginPath()
      c.moveTo(-14, -5)
      c.lineTo(4, -8)
      c.lineTo(14, -2)
      c.lineTo(-2, 2)
      c.closePath()
      c.fill()
      c.strokeStyle = '#1f233088'
      c.beginPath()
      c.moveTo(-8, 4)
      c.lineTo(9, -3)
      c.stroke()
      box(c, -13, -7, 4, 3, trim)
      c.restore()
    }

    function drawFallenShield(cx, cy, scale, body, rim) {
      if (imgs.interlude_shield) {
        // The drawn shield (36x22, native pixels), with the same soft shadow the oval one had.
        oval(c, Math.round(cx), Math.round(cy) + 4, 15, 6, '#111624aa')
        c.drawImage(imgs.interlude_shield, Math.round(cx) - 18, Math.round(cy) - 11)
        return
      }
      c.save()
      c.translate(cx, cy)
      c.scale(scale, scale)
      oval(c, 0, 3, 15, 7, '#111624aa')
      oval(c, 0, 0, 14, 7, rim)
      oval(c, 0, -1, 11, 5.5, body)
      oval(c, 0, -1, 3.5, 2, '#9eb0ca')
      c.strokeStyle = '#1b2232'
      c.lineWidth = 1
      c.beginPath()
      c.moveTo(-8, -2)
      c.lineTo(8, 1)
      c.stroke()
      c.restore()
    }

    // Scattered shields and folded cloaks (NO BLOOD anywhere)
    const debris = [
      [146, -24, 'cloak', '#344157', '#4b5c78'],
      [172, 34, 'shield', '#4b556b', '#8d9cb5'],
      [218, -32, 'shield', '#56627a', '#96a6bf'],
      [246, 38, 'cloak', '#2c384d', '#435470'],
      [338, -26, 'cloak', '#3b2e3d', '#58445c'],
      [352, 28, 'shield', '#465166', '#8393ad'],
    ]
    for (const [dx, dy, kind, color, hi] of debris) {
      if (kind === 'cloak' && imgs.interlude_cloak) {
        c.drawImage(imgs.interlude_cloak, dx - 22, dy - 12, 44, 24)
      } else if (kind === 'cloak') {
        drawFoldedCloak(dx, dy, 0.9, color, hi, '#b69c6d')
      } else {
        drawFallenShield(dx, dy, 0.95, color, hi)
      }
    }

    // Heap of shields & cloaks hiding a gauntlet with a blue spark (never show Kael's face!)
    const hx = GATE_HEAP.x
    const hy = GATE_HEAP.y
    const pull = game.pullProgress

    oval(c, hx, hy + 2, 34, 13, '#111624aa')
    // Gauntlet revealed underneath as cloaks pull back
    const customGauntlet = imgs.interlude_gauntlet
      ? 'interlude_gauntlet'
      : imgs.kael_gauntlet
        ? 'kael_gauntlet'
        : null
    if (pull > 0.25 || game.gauntletRevealed) {
      const revealAlpha = game.gauntletRevealed ? 1 : (pull - 0.25) / 0.75
      c.save()
      c.globalAlpha = Math.max(0, Math.min(1, revealAlpha))
      // The spark strip (4 frames of 56x40) once the gauntlet is bare, the still frame while it is being uncovered.
      const strip = imgs.interlude_gauntlet_spark
      const sparkFrame = strip && game.gauntletRevealed ? Math.floor(game.sparkTimer * 8) % 4 : 0
      if (strip) {
        c.drawImage(strip, sparkFrame * 56, 0, 56, 40, hx - 28, hy - 28, 56, 40)
      } else if (customGauntlet) {
        c.drawImage(imgs[customGauntlet], hx - 28, hy - 28, 56, 40)
      } else {
        // Steel gauntlet resting on stone with blue electric spark
        box(c, hx - 16, hy - 7, 26, 9, '#2b3344')
        box(c, hx - 14, hy - 6, 20, 6, '#7a8ea8')
        box(c, hx - 12, hy - 6, 10, 2, '#bfd0e6')
        for (let f = 0; f < 4; f++) box(c, hx + 6 + f * 3, hy - 7 + (f % 2), 3, 5, '#8ea3be')
      }
      const pulse = 0.55 + 0.35 * Math.sin(time * 9)
      // With the strip the glow sits on the knuckles where the spark is drawn; without it, where the old box was.
      glow(c, strip ? hx + 10 : hx + 8, strip ? hy - 15 : hy - 4, 44, '#4bbaff', strip ? pulse * 0.7 : pulse)
      if (!strip) box(c, hx + 6, hy - 6, 3, 3, '#e6fcff')
      if (game.gauntletRevealed && !strip) {
        // Small flickering blue arc across the gauntlet
        c.strokeStyle = '#9cf0ff'
        c.lineWidth = 1.5
        c.beginPath()
        c.moveTo(hx - 4, hy - 5)
        c.lineTo(hx + 4 + Math.sin(time * 24) * 3, hy - 11)
        c.lineTo(hx + 12, hy - 3)
        c.stroke()
      }
      c.restore()
    }

    // Top folded cloak + iron-rimmed shield slide aside with pull progress
    const shiftX = pull * 34
    const shiftY = -pull * 10
    drawFoldedCloak(hx - 2 + shiftX, hy - 5 + shiftY, 1.32, '#4c2c38', '#6e4050', '#d0a868')
    drawFallenShield(hx + 12 + shiftX, hy - 10 + shiftY, 1.12, '#53617a', '#98a8c2')

    // Subtle world-space circular hold indicator while pulling (no HUD meter)
    if (game.gateState === 'approach' && pull > 0 && pull < 1) {
      c.save()
      c.strokeStyle = '#d8e8ff55'
      c.lineWidth = 3
      c.beginPath()
      c.arc(hx, hy - 38, 14, 0, TAU)
      c.stroke()
      c.strokeStyle = '#8aeaff'
      c.beginPath()
      c.arc(hx, hy - 38, 14, -Math.PI / 2, -Math.PI / 2 + TAU * pull)
      c.stroke()
      c.restore()
    }

    drawOdileAndCart(c, game, time)

    // Drifting dawn fog bands
    c.save()
    for (let i = 0; i < 10; i++) {
      const fx = ((i * 110 + time * 14) % (w + 260)) + left - 130
      const fy = top + 40 + ((i * 53) % Math.max(80, h - 80))
      const fog = c.createRadialGradient(fx, fy, 0, fx, fy, 130)
      fog.addColorStop(0, '#c6d4e626')
      fog.addColorStop(1, '#c6d4e600')
      c.fillStyle = fog
      c.fillRect(fx - 130, fy - 52, 260, 104)
    }
    c.restore()

    // Cool slate-blue dawn wash with faint peach horizon
    const dawn = c.createLinearGradient(left, top, left, top + h)
    dawn.addColorStop(0, '#8ba3be44')
    dawn.addColorStop(0.38, '#d4b4a226')
    dawn.addColorStop(1, '#1d273858')
    c.fillStyle = dawn
    c.fillRect(left, top, w, h)
  }

  return function drawInterlude(c, game, dt, instant = false) {
    t += dt
    const w = c.canvas.width
    const h = c.canvas.height
    const b = SEGMENT_BOUNDS[game.segment]
    const targetX =
      game.segment === 'streets'
        ? Math.max(b.minX + 120, Math.min(b.maxX - 120, game.player.x + 80))
        : (b.minX + b.maxX) / 2
    const targetY = -12
    const k = instant ? 1 : 1 - Math.exp(-dt * 7)
    view.x += (targetX - view.x) * k
    view.y += (targetY - view.y) * k

    const left = Math.round(view.x - w / 2)
    const top = Math.round(view.y - h / 2)

    c.setTransform(1, 0, 0, 1, -left, -top)
    c.imageSmoothingEnabled = false

    switch (game.segment) {
      case 'kitchen':
        drawKitchen(c, game, left, top, w, h, t)
        break
      case 'streets':
        drawStreets(c, game, left, top, w, h, t)
        break
      case 'market':
        drawMarket(c, game, left, top, w, h, t)
        break
      case 'river':
        drawRiver(c, game, left, top, w, h, t)
        break
      case 'gate':
        drawGate(c, game, left, top, w, h, t)
        break
    }

    // Black fade for segment dips and final return to the present
    const fadeAlpha = Math.max(game.fade, game.endingFade)
    c.setTransform(1, 0, 0, 1, 0, 0)
    if (fadeAlpha > 0.005) {
      c.save()
      c.globalAlpha = Math.min(1, fadeAlpha)
      c.fillStyle = '#07080e'
      c.fillRect(0, 0, w, h)
      c.restore()
    }
    return { left, top }
  }
}
