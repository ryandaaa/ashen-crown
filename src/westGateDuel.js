const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
export function mirrorPhase(boss) {
  return boss.hp > 13 ? 1 : boss.hp > 6 ? 2 : 3
}
export function slashMeasure(p, sweep) {
  const x = p.x - sweep.x,
    y = p.y - sweep.y
  return { along: x * sweep.dx + y * sweep.dy, across: -x * sweep.dy + y * sweep.dx }
}
export function withinSweep(p, sweep) {
  const { along, across } = slashMeasure(p, sweep)
  return along >= -10 && along <= sweep.range && Math.abs(across) <= sweep.width
}
export function stepWestGateDuel(game, dt, events) {
  const boss = game.enemies.find((e) => e.campaignBoss && e.hp > 0)
  if (!boss) {
    game.mirrorSweep = null
    return
  }
  const player = game.player
  const phase = mirrorPhase(boss)
  if (!game.mirrorDuel) game.mirrorDuel = { phase: 1, windup: 0, cool: 1.8 }
  const duel = game.mirrorDuel
  if (phase !== duel.phase) {
    duel.phase = phase
    duel.cool = Math.min(0.75, duel.cool)
    game.flare = 0.7
    events.push({
      type: 'notice',
      text: phase === 2 ? 'Aled lowers his stance.' : 'Aled discards the coat.',
    })
  }
  if (game.mirrorSweep) {
    const sweep = game.mirrorSweep
    sweep.left -= dt
    if (sweep.left > 0) return
    game.mirrorSweep = null
    duel.cool = phase === 3 ? 1.9 : 2.8
    if (!withinSweep(player, sweep) || player.invuln > 0) return
    if (player.guard && game._s.parryTimer > 0) {
      game._meta(boss).stagger = 0.85
      boss.hp = clamp(boss.hp - 2, 1, boss.maxHp)
      events.push({ type: 'parry', x: player.x, y: player.y })
      return
    }
    if (player.guard) {
      events.push({ type: 'block', x: player.x, y: player.y })
      return
    }
    player.hp = Math.max(0, player.hp - (phase === 3 ? 16 : 12))
    player.invuln = 0.48
    game._s.sinceHurt = 0
    events.push({ type: 'hurt', x: player.x, y: player.y })
    game.moveBody(boss, sweep.dx * 56, sweep.dy * 56, 11)
    return
  }
  duel.cool -= dt
  const dx = player.x - boss.x,
    dy = player.y - boss.y,
    dist = Math.hypot(dx, dy)
  if (phase === 1 || duel.cool > 0 || dist < 12 || dist > 184) return
  game.mirrorSweep = {
    x: boss.x,
    y: boss.y,
    dx: dx / dist,
    dy: dy / dist,
    range: phase === 3 ? 186 : 153,
    width: phase === 3 ? 34 : 24,
    left: phase === 3 ? 0.55 : 0.8,
  }
}
