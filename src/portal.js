// Local portal plane. The gate's sill slopes down one pixel for every two across.
const tau = Math.PI * 2
const field = []
const tones = [
  '#080e30',
  '#101946',
  '#132763',
  '#12407c',
  '#095c95',
  '#097daa',
  '#0aaabf',
  '#21d6d1',
  '#67fbee',
  '#bbffff',
  '#f6ffff',
]
for (let v = -60; v <= 60; v += 2) {
  for (let u = -46; u <= 46; u += 2) {
    const r = Math.hypot(u / 46, v / 60)
    if (r > 1) continue
    const angle = Math.atan2(v / 60, u / 46)
    field.push({
      x: u - 1,
      y: v + u / 2 - 1,
      r,
      phase: 3 * angle + 10 * r + 0.4 * Math.sin(6 * angle + 14 * r),
      ripple: 5 * angle + 19 * r,
      rim: Math.max(0, 1 - 14 * Math.abs(r - 0.93)),
      core: Math.max(0, 1 - r * 4),
    })
  }
}

// Each sheared 2×2 cell occupies four distinct integer pixels. The portal
// currently uses scale 1 in both areas; render its field as one small bitmap,
// keeping the original clip, opacity, sparks and lightning on the scene canvas.
const fieldLeft = -47, fieldTop = -84, fieldWidth = 94, fieldHeight = 168
const littleEndian = new Uint8Array(new Uint32Array([1]).buffer)[0] === 1
const packedTones = tones.map(color => {
  const rgb = Number.parseInt(color.slice(1), 16), r = rgb >> 16, g = rgb >> 8 & 255, b = rgb & 255
  return littleEndian ? (255 << 24) | (b << 16) | (g << 8) | r : (r << 24) | (g << 16) | (b << 8) | 255
})
for (const cell of field) cell.offset = (cell.y - fieldTop) * fieldWidth + cell.x - fieldLeft
let fieldBitmap
function toneFor(cell, time, p) {
  const wave = Math.sin(cell.phase + time * 1.65 + 4 * p)
  const ripple = Math.sin(cell.ripple + time * 3.2 + 7 * p)
  const band = Math.max(0, wave + 0.32 * ripple)
  const light =
    1 +
    1.3 * cell.r +
    band * band * (2.8 + p * 1.2) +
    cell.rim * (4 + p) +
    cell.core * (2 + 10 * p) +
    1.5 * p
  return Math.min(10, Math.floor(light))
}
function bitmapFor(time, p) {
  if (!fieldBitmap) {
    const canvas = document.createElement('canvas')
    canvas.width = fieldWidth
    canvas.height = fieldHeight
    const context = canvas.getContext('2d')
    const image = context.createImageData(fieldWidth, fieldHeight)
    fieldBitmap = { canvas, context, image, pixels: new Uint32Array(image.data.buffer) }
  }
  const { canvas, context, image, pixels } = fieldBitmap
  if (fieldBitmap.time === time && fieldBitmap.power === p) return canvas
  for (const cell of field) {
    const i = cell.offset, color = packedTones[toneFor(cell, time, p)]
    pixels[i] = pixels[i + 1] = pixels[i + fieldWidth] = pixels[i + fieldWidth + 1] = color
  }
  context.putImageData(image, 0, 0)
  fieldBitmap.time = time
  fieldBitmap.power = p
  return canvas
}

export function drawPortal(c, x, y, t, power = 0, reduce = false, scale = 1) {
  c.save()
  c.translate(x, y)
  c.scale(scale, scale)
  c.translate(-1, -62)
  const opacity = c.globalAlpha
  const time = reduce ? 0 : t
  const p = reduce ? 0.25 * power : power
  // Clip in sprite coordinates so neither the energy nor sparks touch the stone.
  c.beginPath()
  c.moveTo(-49, -54)
  for (const [a, b] of [
    [-31, -63],
    [-17, -84],
    [14, -45],
    [30, -16],
    [35, 5],
    [52, 13],
    [52, 76],
    [38, 81],
    [-35, 43],
    [-35, 14],
    [-49, 2],
  ])
    c.lineTo(a, b)
  c.closePath()
  c.clip()

  c.globalAlpha = opacity * (0.78 + 0.22 * p)
  if (scale === 1) {
    c.drawImage(bitmapFor(time, p), fieldLeft, fieldTop)
  } else {
    // Preserve subpixel rasterization for any future non-unit gate scale.
    for (const cell of field) {
      c.fillStyle = tones[toneFor(cell, time, p)]
      c.fillRect(cell.x, cell.y, 2, 2)
    }
  }
  c.transform(1, 0.5, 0, 1, 0, 0)
  for (let i = 0; i < 52; i++) {
    const u = (i * 0.618 + time * (0.16 + (i % 5) * 0.02) + 0.55 * p) % 1
    const angle = i * 1.743 + 3 * u + time * 0.35
    const a = Math.round(47 * (1 - u) * Math.cos(angle))
    const b = Math.round(61 * (1 - u) * Math.sin(angle))
    c.globalAlpha = opacity * Math.sin(u * Math.PI) * (i < 22 ? 1 : p)
    c.fillStyle = '#d5ffff'
    c.fillRect(a, b, 2, 2)
    if (i % 7 === 0) {
      c.fillRect(a - 2, b, 6, 1)
      c.fillRect(a, b - 3, 1, 8)
    }
  }
  if (p > 0 && !reduce) {
    for (let i = 0; i < 3; i++) {
      c.beginPath()
      c.moveTo(0, 0)
      for (let j = 1; j <= 12; j++) {
        const r = j / 12
        const jitter = 0.22 * Math.sin(41 * j + 7 * i + Math.floor(time * 12))
        const a = (i * tau) / 3 - time * 2 - r + jitter
        c.lineTo(45 * r * Math.cos(a), 59 * r * Math.sin(a))
      }
      c.globalAlpha = opacity * p * (0.65 + 0.3 * Math.sin(13 * time + i * 2))
      c.lineWidth = 5
      c.strokeStyle = '#51fcff60'
      c.stroke()
      c.lineWidth = 1.5
      c.strokeStyle = '#efffff'
      c.stroke()
    }
  }
  c.restore()
}
