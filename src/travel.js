// A single travel clock drives both sides of an area crossing. The game commits
// the new map only at full coverage, so saves never contain an in-between pose.
const smooth = (x) => {
  x = Math.min(1, Math.max(0, x))
  return x * x * (3 - 2 * x)
}
const mix = (a, b, k) => a + (b - a) * k

// Registry of connected areas and transition anchors.
// Portal transitions use the cyan lightning vortex; road transitions fade through coastal mist.
export const AREAS = {
  village: { id: 'village', gate: { x: 1344, y: -24 }, mode: 'portal' },
  woods: { id: 'woods', gate: { x: -717, y: -36 }, mode: 'portal' },
  coast: { id: 'coast', gate: { x: 1080, y: -390 }, mode: 'road' },
  ironhold: { id: 'ironhold', gate: { x: -1150, y: 0 }, mode: 'road' },
}

export function registerArea(id, config) {
  AREAS[id] = { id, ...config }
  return AREAS[id]
}

export function areaOf(game, mode = 'portal') {
  if (game?.ironhold) return 'ironhold'
  if (game?.woods) return 'woods'
  return mode === 'road' ? 'coast' : 'village'
}

export function crossing(from, to, reduce, options = {}) {
  const mode = options.mode ?? (from?.ironhold || to?.ironhold ? 'road' : 'portal')
  const duration = reduce ? 0.32 : mode === 'road' ? 1.2 : 1.85
  const ready = options.ready ?? (() => true)
  let age = 0, arrived = false
  return function advance(dt) {
    const nextAge = Math.min(duration, age + dt)
    // Stop exactly at full coverage. Do not change map or checkpoint until
    // destination geometry is complete. The veil itself keeps animating.
    const waiting = !arrived && nextAge >= duration / 2 && !ready()
    age = waiting ? duration / 2 : nextAge
    const progress = age / duration
    const arriving = !waiting && progress >= 0.5
    arrived ||= arriving
    const game = arriving ? to : from
    const areaId = areaOf(game, mode)
    const gate = AREAS[areaId]?.gate ?? AREAS.village.gate
    const phase = 2 * (arriving ? 1 - progress : progress)
    const power = smooth(phase)
    const pull = reduce || mode === 'road' ? 0 : smooth((phase - 0.07) / 0.7)
    const actor = {
      ...game.player,
      x: mix(game.player.x, gate.x, pull),
      y: mix(game.player.y, gate.y + (mode === 'road' ? 0 : 8), pull),
      moving: !reduce,
      attack: 0,
      dash: 0,
      fx: to?.woods ? 1 : to?.ironhold ? 1 : -1,
      fy: 0,
    }
    return {
      game,
      gate,
      mode,
      actor,
      power,
      phase,
      progress,
      waiting,
      done: !waiting && age >= duration,
      opacity: reduce || mode === 'road' ? 1 : 1 - smooth((phase - 0.46) / 0.29),
      reduce,
    }
  }
}

export function drawPassage(c, travel, t) {
  const { power, phase, gate, reduce, mode } = travel
  const w = c.canvas.width,
    h = c.canvas.height
  c.save()
  // Coast road travel: slate-blue mist fade (no lightning portal vortex).
  if (mode === 'road' || reduce) {
    c.resetTransform()
    c.globalAlpha = power
    c.fillStyle = mode === 'road' ? '#0f1c2b' : '#15243b'
    c.fillRect(0, 0, w, h)
    if (mode === 'road' && !reduce) {
      c.globalAlpha = power * 0.22
      c.strokeStyle = '#9db7cb'
      c.lineWidth = 1
      for (let i = 0; i < 42; i++) {
        const y = ((i * 37 + t * 18) % h)
        const x = ((i * 193 - t * 90) % (w + 180) + w + 180) % (w + 180) - 90
        c.beginPath()
        c.moveTo(x, y)
        c.lineTo(x + 58, y + 6)
        c.stroke()
      }
    }
    c.restore()
    return
  }
  const veil = smooth((phase - 0.58) / 0.39)
  c.translate(gate.x, gate.y - 59)
  const r = Math.hypot(w, h) * 0.87
  const radius = 51 + veil * r
  if (veil > 0) {
    c.save()
    c.beginPath()
    for (let i = 0; i <= 96; i++) {
      const a = (i * Math.PI) / 48
      const d = radius * (1 + 0.038 * Math.sin(7 * a + t * 8) + 0.022 * Math.cos(19 * a - t * 16))
      c.lineTo(d * Math.cos(a), d * Math.sin(a))
    }
    c.closePath()
    c.clip()
    c.globalAlpha = Math.min(1, veil * 4)
    const texture = tunnel()
    const scale = radius * 2.19
    c.save()
    c.rotate(t * 1.6)
    c.drawImage(texture, -scale / 2, -scale / 2, scale, scale)
    c.restore()
    c.globalCompositeOperation = 'lighter'
    c.globalAlpha = 0.53 * Math.min(1, veil * 4)
    c.save()
    c.rotate(-t * 0.73)
    c.drawImage(texture, -scale * 0.58, -scale * 0.58, scale * 1.16, scale * 1.16)
    c.restore()
    c.restore()
    c.globalAlpha = power
    c.lineWidth = 3
    c.strokeStyle = '#b7ffff'
    c.stroke()
  }
  c.globalAlpha = power
  for (let i = 0; i < 132; i++) {
    const k = (i * 0.618 + t * 0.93) % 1
    const a = i * 2.137 + t * 1.3
    const l = 12 + k * k * r,
      b = l * (1.03 + 0.16 * power)
    c.beginPath()
    c.moveTo(l * Math.cos(a), l * Math.sin(a))
    c.lineTo(b * Math.cos(a - 0.045), b * Math.sin(a - 0.045))
    c.strokeStyle = i % 3 ? '#84fafa' : '#fafdfd'
    c.lineWidth = i % 3 ? 1 : 2
    c.stroke()
  }
  for (let i = 0; i < 6; i++) {
    const a = (i * Math.PI) / 3 + t * 1.55
    c.beginPath()
    for (let j = 0; j <= 27; j++) {
      const angle = a + j * 0.042 + 0.06 * Math.sin(j * 14.1 + Math.floor(t * 16))
      const d = (j / 27) * (radius * 1.12 + 28)
      c.lineTo(d * Math.cos(angle), d * Math.sin(angle))
    }
    c.strokeStyle = '#28d7ff70'
    c.lineWidth = 6
    c.stroke()
    c.strokeStyle = '#c7ffff'
    c.lineWidth = 1.4
    c.stroke()
  }
  const core = 34 + veil * 120
  const glow = c.createRadialGradient(0, 0, 1, 0, 0, core)
  glow.addColorStop(0, '#efffff')
  glow.addColorStop(0.22, '#b6ffff')
  glow.addColorStop(0.6, '#3fbdf78c')
  glow.addColorStop(1, '#1b39ff00')
  c.fillStyle = glow
  c.fillRect(-core, -core, 2 * core, 2 * core)
  c.restore()
}

// Paint the vortex once at game resolution. Two moving layers make the
// current twist toward a bright vanishing point as the arch fills the screen.
let texture
function tunnel() {
  if (texture) return texture
  texture = document.createElement('canvas')
  texture.width = texture.height = 384
  const ctx = texture.getContext('2d')
  const layer = ctx.createImageData(384, 384)
  for (let y = -192; y < 192; y++)
    for (let x = -192; x < 192; x++) {
      const r = Math.hypot(x, y) / 192
      const a = Math.atan2(y, x) + 2.8 * Math.sqrt(r)
      const ripple =
        Math.sin(6 * a + r * 11) + 0.5 * Math.cos(21 * a - r * 27) + 0.23 * Math.sin(32 * a + 49 * r)
      const filament = Math.pow(Math.max(0, Math.cos(10 * a + ripple * 1.6)), 9)
      const light = 0.36 + 0.17 * ripple + 0.56 * filament + 0.18 * Math.cos(5 * a + 8 * r)
      const index = ((y + 192) * 384 + x + 192) * 4
      layer.data[index] = 6 + 45 * light ** 3
      layer.data[index + 1] = 17 + 145 * light
      layer.data[index + 2] = 48 + 135 * light
      layer.data[index + 3] = 255
    }
  ctx.putImageData(layer, 0, 0)
  return texture
}
