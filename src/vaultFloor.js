// An intact spine takes a guarded crossing. Swing the wider trestle into place instead.
export const VAULT_FLOOR = Object.freeze([
  { x: 652, side: -1, name: 'Cross the first gold chute' },
  { x: 854, side: 1, name: 'Cross the second gold chute' },
])
export const VAULT_LIP = 17

export function spanGeometry(span, center, swung) {
  return {
    y: center + span.side * (swung ? -41 : 51),
    halfWidth: swung ? 27 : 15,
    lever: { x: span.x - 34, y: center - span.side * 69 },
  }
}

export function crossSpan(span, geometry, player, before, guarding, swung) {
  const west = span.x - VAULT_LIP, east = span.x + VAULT_LIP
  if (player.x <= west || before.x >= east) return 'near'
  // Check the entire slice on the bridge, even when a dash jumps both lips.
  const dx = player.x - before.x
  const yAt = (x) => dx > 0
    ? before.y + (player.y - before.y) * Math.max(0, Math.min(1, (x - before.x) / dx))
    : player.y
  if ((!guarding && !swung) ||
      Math.abs(yAt(west) - geometry.y) > geometry.halfWidth ||
      Math.abs(yAt(east) - geometry.y) > geometry.halfWidth) {
    player.x = west
    return 'blocked'
  }
  return player.x >= east ? 'across' : 'on'
}
