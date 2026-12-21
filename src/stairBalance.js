export const STAIR_LOAD = 5
export const STAIR_WEIGHTS = Object.freeze([
  { x: -410, offset: -49, load: 2 },
  { x: -376, offset: 55, load: 3 },
  { x: -421, offset: 12, load: 4 },
])
export const STAIR_PAN = Object.freeze({ x: -275, offset: 28 })
export const STAIR_FIGHT = Object.freeze({ x: -460, offset: 2 })
export const STAIR_GATE = Object.freeze({ x: -143, half: 12, offset: -16, opening: 31 })
export const STAIR_EXIT = Object.freeze({ x: -107, offset: STAIR_GATE.offset })
export const stairPoint = (p, yAt) => ({ ...p, y: yAt(p.x) + p.offset })

export function stairWeight(mask) {
  return STAIR_WEIGHTS.reduce((sum, w, i) => sum + (mask & (1 << i) ? w.load : 0), 0)
}

export function readStairBalance(raw) {
  if (raw?.phase !== 1 && raw?.phase !== 2) return { phase: 0, mask: 0, carry: -1 }
  const mask = Number.isInteger(raw.mask) && raw.mask >= 0 && raw.mask < 8 ? raw.mask : 0
  const carry = Number.isInteger(raw.carry) && raw.carry >= 0 && raw.carry < STAIR_WEIGHTS.length &&
    !(mask & (1 << raw.carry)) ? raw.carry : -1
  return stairWeight(mask) === STAIR_LOAD
    ? { phase: 2, mask, carry: -1 }
    : { phase: 1, mask, carry }
}

export function stairBlocked(x, offset, open) {
  return Math.abs(x - STAIR_GATE.x) <= STAIR_GATE.half &&
    (!open || Math.abs(offset - STAIR_GATE.offset) >= STAIR_GATE.opening)
}

export function stairInteraction(state, player, yAt) {
  if (state.phase !== 1) return null
  const close = (p) => Math.hypot(player.x - p.x, player.y - (yAt(p.x) + p.offset)) < 22
  if (close(STAIR_PAN)) {
    if (state.carry >= 0) return { kind: 'place', id: state.carry, name: 'Set weight on the pan' }
    for (let id = STAIR_WEIGHTS.length - 1; id >= 0; id--)
      if (state.mask & (1 << id)) return { kind: 'lift', id, name: 'Lift the top weight off the pan' }
  }
  for (const [id, w] of STAIR_WEIGHTS.entries()) {
    if (!close(w)) continue
    if (state.carry === id) return { kind: 'return', id, name: 'Return the weight to its socket' }
    if (state.carry < 0 && !(state.mask & (1 << id)))
      return { kind: 'take', id, name: 'Take the ' + w.load + '-mark weight' }
  }
  return null
}

export function useStairBalance(state, action) {
  const bit = 1 << action.id
  if (action.kind === 'place') {
    state.mask |= bit
    state.carry = -1
    if (stairWeight(state.mask) === STAIR_LOAD) state.phase = 2
  } else if (action.kind === 'lift') {
    state.mask &= ~bit
    state.carry = action.id
  } else if (action.kind === 'take') state.carry = action.id
  else if (action.kind === 'return') state.carry = -1
}
