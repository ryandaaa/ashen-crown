// Rules for the two after-the-raid layers of Chapter 1 (art/narrative.md): the sword at the
// bakehouse door and the cottage shutter that closes. Pure functions, no canvas, so the
// conditions can be tested on their own. scene.js draws what these decide.

export const SHUTTER_RANGE = 120
// Seconds spent on frames 0, 1 and 2. Frame 3 (shut) is final.
export const SHUTTER_HOLD = [0.5, 0.2, 0.2]
export const SHUTTER_FADE = 0.25
export const SHUTTER_TOTAL = SHUTTER_HOLD.reduce((a, b) => a + b, 0)
export const SHUTTER_SHUT = { frame: 3, alpha: 1 }
// Window centre on the 230x275 cottage canvas.
const WINDOW = [164, 201]

// The bakehouse door and window layers, drawn in this order over narrative_house.
// With the sword left at the door the house stays shut: no door or window overlay, sword on top.
// The sword needs a finished Chapter 1, so a replay of the chapter keeps its story doors.
export function houseOverlays(game) {
  if (game.woods) return []
  if (game.swordLeft && game.finished) return ['narrative_sword_door']
  switch (game.road) {
    case 'bell':
      return ['narrative_house_gap']
    case 'defend':
      return ['narrative_house_gap', 'narrative_window_peek']
    case 'bridge':
    case 'eastwatch-watch':
    case 'eastwatch-cart':
    case 'eastwatch-enter':
    case 'captain':
    case 'orders':
      return ['narrative_house_open', 'narrative_window_open']
    default:
      return []
  }
}

// World position of the window centre of a measured, placed cottage (same mapping as the chalk).
export function shutterWindow({ x, y, scale: k, ax, ay, flip }) {
  return [x + (flip ? -1 : 1) * (WINDOW[0] * k - ax), y + WINDOW[1] * k - ay]
}

export function shutterNear(player, win) {
  return Math.hypot(player.x - win[0], player.y - win[1]) <= SHUTTER_RANGE
}

export const createShutter = () => ({ t: -1 })

// Advances the shutter by dt seconds. Returns null when no layer is drawn, otherwise
// { frame, alpha }. Sets game.shutterClosed once the shut frame is reached.
export function stepShutter(state, game, near, dt, reduce = false) {
  if (game.woods || game.ironhold) return null
  if (!game.finished) {
    state.t = -1
    return null
  }
  if (game.shutterClosed) {
    state.t = SHUTTER_TOTAL
    return SHUTTER_SHUT
  }
  if (state.t < 0) {
    if (!near) return null
    state.t = reduce ? SHUTTER_TOTAL : 0
  } else state.t += dt
  if (state.t >= SHUTTER_TOTAL) {
    game.shutterClosed = true
    return SHUTTER_SHUT
  }
  let frame = 0,
    end = SHUTTER_HOLD[0]
  while (frame < 2 && state.t >= end) end += SHUTTER_HOLD[++frame]
  return { frame, alpha: frame === 0 ? Math.min(1, state.t / SHUTTER_FADE) : 1 }
}

// Share of the cottage window light that is left: full while open, half once shut.
export const shutterLight = (layer) => (layer ? 1 - layer.frame / 6 : 1)
