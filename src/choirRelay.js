// The choir stair relay is an authored optical path: light stops at the first mis-aimed mirror.
export const CHOIR_LAMP = { x: 45, y: -85 }
export const CHOIR_MIRRORS = [
  { x: 122, y: -10, name: 'Turn the west mirror' },
  { x: 211, y: 68, name: 'Turn the east mirror' },
]
export const CHOIR_LATCH = { x: 291, y: 19, name: 'Open the revealed latch' }
export const DIAL_DESTINATIONS = [
  [{ x: 194, y: -39 }, { x: 133, y: 59 }, CHOIR_MIRRORS[1]],
  [{ x: 289, y: 92 }, CHOIR_LATCH, { x: 204, y: -3 }],
]
const WEST = 2
const EAST = 1

export function relayDials(relay) {
  return [relay % 3, Math.floor(relay / 3)]
}

export function relayTarget(relay) {
  const [west, east] = relayDials(relay)
  return west !== WEST
    ? CHOIR_MIRRORS[0]
    : east !== EAST
      ? CHOIR_MIRRORS[1]
      : CHOIR_LATCH
}

export function relayTurn(relay) {
  const [west, east] = relayDials(relay)
  if (west !== WEST) return east * 3 + ((west + 1) % 3)
  if (east !== EAST) return ((east + 1) % 3) * 3 + west
  return relay
}

export function relayBeams(relay) {
  const [west, east] = relayDials(relay)
  const beam = [CHOIR_LAMP, CHOIR_MIRRORS[0], DIAL_DESTINATIONS[0][west]]
  if (west === WEST) beam.push(DIAL_DESTINATIONS[1][east])
  return beam
}
