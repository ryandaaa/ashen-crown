// Ironhold's broken causeway: a salt court above the tide, and a drydock below it.
// Geometry drives both collision and tiles. The timber bridge is not ground until lowered.
export const SALT_ENTRY = { x: -1155, y: -168 }
export const CART_START = { x: -1148, y: -321 }
export const CART_STOP = { x: -1040, y: -321 }
export const SALT_GATE = { x: -995, y0: -420, y1: -145, opening: -243 }
export const SALT_EXIT = { x: -887, y: -243 }
export const PUMP_ENTRY = { x: -795, y: 168 }
export const BRIDGE_LEVER = { x: -767, y: 315 }
export const DOCK_BRIDGE = { x0: -735, x1: -575, y0: 264, y1: 346 }
export const DOCK_EXIT = { x: -496, y: 305 }
export const CUSTOMS_CHECKPOINTS = [
  { x: -1188, y: -42 },
  { x: -910, y: -243 },
  { x: -805, y: 10 },
  { x: -780, y: 285 },
  { x: -495, y: 235 },
]
const between = (v, a, b) => v >= a && v <= b
const box = (x, y, x0, y0, x1, y1, m = 0) =>
  between(x, x0 - m, x1 + m) && between(y, y0 - m, y1 + m)
export function customsLand(x, y, bridge = false, m = 0) {
  if (!between(x, -1205 - m, -330 + m)) return false
  if (
    box(
      x,
      y,
      DOCK_BRIDGE.x0,
      DOCK_BRIDGE.y0,
      DOCK_BRIDGE.x1,
      DOCK_BRIDGE.y1,
      m,
    ) &&
    bridge
  )
    return true
  // The gaps go through the former straight causeway; their water cannot be dashed through.
  if (between(x, -735 + m, -575 - m)) return false
  if (between(x, -1050 + m, -925 - m) && y >= -145 + m) return false
  return (
    box(x, y, -1205, -112, -330, 112, m) ||
    box(x, y, -1205, -420, -805, -75, m) ||
    box(x, y, -865, 75, -735, 415, m) ||
    box(x, y, -575, 75, -405, 415, m)
  )
}
export function readCustomsTasks(raw, complete = false) {
  const phase = complete
    ? 4
    : Number.isInteger(raw?.customsPhase)
      ? Math.max(0, Math.min(4, raw.customsPhase))
      : 0
  const cartX =
    phase > 0
      ? CART_STOP.x
      : Number.isFinite(raw?.customsCartX)
        ? Math.max(CART_START.x, Math.min(CART_STOP.x, raw.customsCartX))
        : CART_START.x
  return {
    phase,
    cartX,
    bridge:
      complete || phase === 4 || (phase >= 3 && raw?.customsBridge === true),
  }
}
export function customsBlocks(x, y, tasks = {}) {
  const phase = tasks.customsPhase ?? 0
  if (
    Math.abs(x - SALT_GATE.x) < 12 &&
    between(y, SALT_GATE.y0, SALT_GATE.y1) &&
    (phase === 0 || Math.abs(y - SALT_GATE.opening) > 54)
  )
    return true
  const cx = tasks.customsCartX ?? CART_START.x
  return Math.abs(x - cx) < 24 && Math.abs(y - CART_START.y) < 20
}
export function pushSaltCart(x, p, input, dt) {
  if (
    p.x < x - 15 &&
    p.x > x - 60 &&
    Math.abs(p.y - CART_START.y) < 25 &&
    (input?.x || 0) > 0.25 &&
    input?.guard &&
    !p.dash
  )
    return Math.min(CART_STOP.x, x + 112 * dt)
  return x
}
export function customsGoal(g) {
  const p = g.player,
    phase = g.customsPhase
  const foe = g.enemies.find((e) => e.customsGroup === phase + 1 && e.hp > 0)
  if (phase === 0) {
    if (p.x < -1205 || p.y > -148) return ['Enter the salt court', SALT_ENTRY]
    if (foe) return ['Clear the salt court', foe]
    if (g.customsCartX < CART_STOP.x) {
      const behind = { x: g.customsCartX - 38, y: CART_START.y }
      return ['Hold Guard and push the salt trolley onto its plate', behind]
    }
    return ['Clear the salt court', SALT_ENTRY]
  }
  if (phase === 1) {
    if (p.x < SALT_GATE.x + 16)
      return [
        'Cross the lifted customs gate',
        { x: SALT_GATE.x + 22, y: SALT_GATE.opening },
      ]
    return ['Clear the far salt court', foe || SALT_EXIT]
  }
  if (phase === 2) {
    if (p.y < 130) return ['Follow the lower dock steps', PUMP_ENTRY]
    return ['Clear the drydock guards', foe || BRIDGE_LEVER]
  }
  if (phase === 3) {
    if (!g.customsBridge) return ['Release the dock bridge', BRIDGE_LEVER]
    if (p.x < DOCK_BRIDGE.x0 - 8 && Math.abs(p.y - 305) > 25)
      return ['Cross the lowered timber bridge', { x: -770, y: 305 }]
    if (p.x < DOCK_BRIDGE.x1 + 14)
      return ['Cross the lowered timber bridge', DOCK_EXIT]
    return ['Clear the landing patrol', foe || DOCK_EXIT]
  }
  return ['Cross the causeway to Ironhold', { x: -340, y: 0 }]
}
export function drawCustomsBridge(c, open) {
  const b = DOCK_BRIDGE
  c.save()
  if (open) {
    c.fillStyle = '#1c2330'
    c.fillRect(b.x0 - 10, b.y0 - 4, b.x1 - b.x0 + 20, b.y1 - b.y0 + 17)
    const tones = ['#8c6b47', '#9e7a50', '#79583d', '#886846', '#a17b51']
    for (let x = b.x0 - 8, i = 0; x < b.x1 + 8; x += 9, i++) {
      const w = Math.min(8, b.x1 + 8 - x)
      c.fillStyle = tones[(i * 7) % tones.length]
      c.fillRect(x, b.y0, w, b.y1 - b.y0)
      c.fillStyle = '#c0a071'
      c.fillRect(x, b.y0, 1, b.y1 - b.y0)
      c.fillStyle = '#513b34'
      c.fillRect(x + w - 1, b.y0, 1, b.y1 - b.y0)
      for (let j = 0; j < 5; j++) {
        const yy = b.y0 + 7 + ((i * 31 + j * 17) % 65),
          xx = x + 2 + ((i + j) % 3)
        c.fillStyle = j % 2 ? '#ba9561' : '#69513b'
        c.fillRect(xx, yy, 1, 5 + ((i + j) % 11))
      }
      c.fillStyle = '#d2ae78'
      c.fillRect(x + 2, b.y0 + 7, 2, 1)
      c.fillRect(x + 2, b.y1 - 8, 2, 1)
    }
    for (const y of [b.y0 - 4, b.y1 - 2]) {
      c.fillStyle = '#352e31'
      c.fillRect(b.x0 - 8, y, b.x1 - b.x0 + 16, 8)
      c.fillStyle = '#76573f'
      c.fillRect(b.x0 - 8, y, b.x1 - b.x0 + 16, 3)
      for (let x = b.x0; x <= b.x1; x += 40) {
        c.fillStyle = '#252632'
        c.fillRect(x - 3, y - 4, 7, 13)
        c.fillStyle = '#98734e'
        c.fillRect(x - 2, y - 4, 4, 9)
        c.fillStyle = '#b6a078'
        c.fillRect(x - 2, y - 4, 4, 2)
      }
    }
  } else {
    // Raised planks at the west hinge are drawn as a steep, foreshortened stack.
    c.fillStyle = '#322e35'
    c.fillRect(b.x0 - 9, b.y0 - 48, 16, b.y1 - b.y0 + 48)
    for (let y = b.y0 - 45; y < b.y1; y += 9) {
      c.fillStyle = '#7b6049'
      c.fillRect(b.x0 - 7, y, 11, 7)
    }
  }
  c.restore()
}
export function collectCustoms(game, list) {
  const cartX = game.customsCartX,
    cy = CART_START.y,
    gate = SALT_GATE
  const released = game.customsPhase > 0
  const poly = (c, color, pts) => {
    c.fillStyle = color
    c.beginPath()
    pts.forEach(([x, y], i) =>
      i
        ? c.lineTo(Math.round(x), Math.round(y))
        : c.moveTo(Math.round(x), Math.round(y)),
    )
    c.closePath()
    c.fill()
  }
  list.push({
    y: CART_STOP.y - 25,
    draw(c) {
      const x = CART_STOP.x,
        y = cy
      poly(c, '#201f2e', [
        [x - 33, y],
        [x, y - 22],
        [x + 33, y],
        [x, y + 22],
      ])
      poly(c, '#6d6257', [
        [x - 29, y],
        [x, y - 19],
        [x + 29, y],
        [x, y + 19],
      ])
      poly(c, released ? '#799577' : '#b29361', [
        [x - 23, y],
        [x, y - 14],
        [x + 23, y],
        [x, y + 14],
      ])
      poly(c, '#51493f', [
        [x - 13, y],
        [x, y - 8],
        [x + 13, y],
        [x, y + 8],
      ])
    },
  })
  list.push({
    y: cy,
    draw(c) {
      const x = Math.round(cartX),
        y = cy
      c.fillStyle = '#191c2a88'
      c.fillRect(x - 26, y - 3, 52, 13)
      // The salt sacks sit in the same angled crate geometry as the harbour props.
      poly(c, '#332732', [
        [x - 27, y - 21],
        [x + 5, y - 37],
        [x + 29, y - 23],
        [x - 3, y - 6],
      ])
      poly(c, '#79573e', [
        [x - 27, y - 21],
        [x - 3, y - 6],
        [x - 3, y + 6],
        [x - 27, y - 8],
      ])
      poly(c, '#ad7a46', [
        [x - 3, y - 6],
        [x + 29, y - 23],
        [x + 29, y - 10],
        [x - 3, y + 6],
      ])
      for (let i = 0; i < 3; i++) {
        poly(c, '#47333a', [
          [x - 3, y - 4 + i * 4],
          [x + 29, y - 21 + i * 4],
          [x + 29, y - 20 + i * 4],
          [x - 3, y - 3 + i * 4],
        ])
      }
      // rough bag silhouettes: shaded coarse cloth, not a perfect stack of rectangles
      for (const [dx, dy] of [
        [-15, -30],
        [-3, -36],
        [9, -32],
        [19, -27],
        [-10, -24],
        [3, -25],
      ]) {
        const bx = x + dx,
          by = y + dy
        poly(c, '#847e66', [
          [bx - 7, by + 4],
          [bx - 9, by - 5],
          [bx - 4, by - 10],
          [bx + 4, by - 11],
          [bx + 8, by - 6],
          [bx + 9, by + 3],
          [bx + 3, by + 7],
        ])
        poly(c, '#d2c49c', [
          [bx - 7, by + 1],
          [bx - 7, by - 5],
          [bx - 3, by - 9],
          [bx + 3, by - 9],
          [bx + 6, by - 4],
          [bx + 2, by + 3],
        ])
        c.fillStyle = '#e5dab6'
        c.fillRect(bx - 2, by - 9, 5, 2)
        c.fillStyle = '#92836c'
        c.fillRect(bx - 3, by + 1, 5, 1)
      }
      for (const [wx, wy] of [
        [x - 14, y - 2],
        [x + 18, y - 13],
      ]) {
        poly(c, '#211d28', [
          [wx - 7, wy - 3],
          [wx - 4, wy - 8],
          [wx + 4, wy - 8],
          [wx + 8, wy - 3],
          [wx + 8, wy + 5],
          [wx + 3, wy + 10],
          [wx - 4, wy + 10],
          [wx - 7, wy + 5],
        ])
        c.fillStyle = '#956c48'
        c.fillRect(wx - 2, wy - 6, 4, 14)
        c.fillRect(wx - 5, wy, 10, 3)
        c.fillStyle = '#b8996e'
        c.fillRect(wx - 1, wy, 3, 3)
      }
    },
  })
  for (let y = gate.y0; y < gate.y1; y += 13) {
    const openPart = Math.abs(y - gate.opening) < 54
    if (released && openPart) continue
    list.push({
      y,
      draw(c) {
        const x = gate.x
        c.fillStyle = '#201f2d99'
        c.fillRect(x - 12, y - 2, 27, 15)
        c.fillStyle = '#372c31'
        c.fillRect(x - 7, y - 37, 13, 43)
        c.fillStyle = '#815d43'
        c.fillRect(x - 6, y - 36, 4, 39)
        c.fillStyle = '#5f4740'
        c.fillRect(x - 2, y - 36, 7, 39)
        c.fillStyle = '#a98b61'
        c.fillRect(x - 7, y - 37, 13, 3)
        c.fillStyle = '#282937'
        c.fillRect(x - 8, y - 12, 15, 4)
        c.fillStyle = '#918a78'
        c.fillRect(x - 3, y - 11, 3, 2)
      },
    })
  }
  list.push({
    y: BRIDGE_LEVER.y,
    draw(c) {
      const { x, y } = BRIDGE_LEVER
      c.fillStyle = '#292733'
      c.fillRect(x - 13, y - 22, 26, 29)
      c.fillStyle = '#a59a83'
      c.fillRect(x - 2, y - 22, 4, 21)
      c.strokeStyle = '#c4ac7a'
      c.lineWidth = 4
      c.beginPath()
      c.moveTo(x, y - 17)
      c.lineTo(x + (game.customsBridge ? 13 : -13), y - 36)
      c.stroke()
    },
  })
}
