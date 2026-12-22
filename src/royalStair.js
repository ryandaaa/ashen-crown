// One counterweight runs both spans. The far prop frees the pair for public use.
export const ROYAL_STAIR_BEAT = 11
export const ROYAL_SPANS = Object.freeze([
  { left: 2421, right: 2486, offset: -69, halfWidth: 31 },
  { left: 2643, right: 2710, offset: 68, halfWidth: 32 },
])
export const ROYAL_STOPS = Object.freeze([
  { x: 2359, offset: -45, use: true, name: 'Lower the chapel span' },
  { x: 2519, offset: -69, span: 0, name: 'Cross to the middle landing' },
  { x: 2586, offset: 65, use: true, name: 'Transfer the weight to the stair span' },
  { x: 2743, offset: 68, span: 1, name: 'Cross to the royal stair' },
  { x: 2822, offset: -25, use: true, name: 'Prop both spans open for the city' },
  { x: 2904, offset: 0, name: 'Leave the public stair open' },
])
export const ROYAL_ACTION_NOTES = Object.freeze({
  0: 'The chapel span settles. The far span stays up.',
  2: 'The stair span lowers. The chapel span rises behind you.',
  4: 'Both spans hold. The city can follow.',
})
export const royalPoint = (p, yAt) => ({ ...p, y: yAt(p.x) + p.offset })
export const readRoyalStair = (n) => Number.isInteger(n) && n > 0 && n < ROYAL_STOPS.length ? n : 0
export function royalSpanDown(id, phase) {
  return phase >= 5 || (id === 0 ? phase === 1 || phase === 2 : phase === 3 || phase === 4)
}
export function royalStairBlocked(x, offset, phase) {
  return ROYAL_SPANS.some((s,i) => x > s.left && x < s.right &&
    (!royalSpanDown(i,phase) || Math.abs(offset - s.offset) > s.halfWidth))
}
export function royalTarget(phase, player, yAt) {
  const stop = ROYAL_STOPS[phase]
  const s = ROYAL_SPANS[stop.span]
  if (s && player.x <= s.left && Math.abs(player.y - yAt(player.x) - s.offset) > 22)
    return { ...royalPoint({ x:s.left-24, offset:s.offset },yAt), name:stop.name, align:true }
  return royalPoint(stop,yAt)
}
