import { nextWaypoint } from './guidance.js'
// The old drill yard's broken rank markers leave the centre open and give
// the duellists two real refuges near opposite edges.
export const MUSTER_PIERS = [
  { x: 1392, offset: 94, w: 48, h: 28 },
  { x: 1667, offset: -94, w: 56, h: 30 },
]
export function musterBlocked(x,y,yAt) {
  return MUSTER_PIERS.some(p=>Math.abs(x-p.x)<=p.w/2 && Math.abs(y-yAt(p.x)-p.offset)<=p.h/2)
}
// Aled's second and third stances commit to the lane he actually traverses.
// The tell, collision, hit and recovery all belong to the same enemy update.
export function mirrorPhase(boss) {
  return boss.hp > 13 ? 1 : boss.hp > 6 ? 2 : 3
}
export function slashMeasure(p, sweep) {
  const x = p.x - sweep.x, y = p.y - sweep.y
  return { along: x * sweep.dx + y * sweep.dy, across: -x * sweep.dy + y * sweep.dx }
}
export function withinSweep(p, sweep) {
  const { along, across } = slashMeasure(p, sweep)
  return along >= -10 && along <= sweep.range && Math.abs(across) <= sweep.width
}
const BODY = 11
// Sample the same body footprint as actual movement; the painted lane never
// extends through the wall or outside the walkable muster yard.
export function mirrorReach(game, boss, dx, dy, max) {
  let reach = 0
  for (let d = 3; d <= max; d += 3) {
    if (!game.canStand(boss.x + dx * d, boss.y + dy * d, BODY)) break
    reach = d
  }
  return reach
}
function recover(game, boss, duel, seconds, events, notice) {
  game.mirrorSweep = null
  duel.recovery = seconds
  boss.windup = 0
  boss.attack = 0
  boss.moving = false
  boss.highGuard = false
  boss.mirrorExposed = true
  if (notice) events.push({ type: 'notice', text: notice })
}
// Returns true when the bespoke stance owns this actor's update. Phase one
// still uses the familiar Sergeant swordplay, before Aled commits to a lane.
export function stepWestGateDuel(game, dt, events, boss = game.enemies.find(e => e.campaignBoss && e.hp > 0)) {
  if (!boss || boss.hp <= 0) {
    game.mirrorSweep = null
    return false
  }
  const player = game.player, phase = mirrorPhase(boss), meta = game._meta(boss)
  if (!game.mirrorDuel) game.mirrorDuel = { phase: 1, cool: 0.6, recovery: 0 }
  const duel = game.mirrorDuel
  if (phase !== duel.phase) {
    duel.phase = phase
    // The already announced attack remains committed even if lightning crosses
    // a phase threshold. Its actual displacement may still break the stance.
    duel.cool = Math.min(0.5, duel.cool)
    game.flare = 0.7
    events.push({
      type: 'notice',
      text: phase === 2 ? 'Aled lowers his stance.' : 'Aled abandons the high guard.',
    })
    if (!game.mirrorSweep) {
      boss.attack = 0
      boss.windup = 0
    }
  }
  if (phase === 1) return false
  boss.hit = Math.max(0, boss.hit - dt)
  boss.moving = false
  if (game.mirrorSweep) {
    const sweep = game.mirrorSweep
    // A hit may physically knock him away from the announced trajectory.
    if (Math.hypot(boss.x - sweep.x - sweep.dx * sweep.travel, boss.y - sweep.y - sweep.dy * sweep.travel) > 0.5) {
      recover(game, boss, duel, 0.72, events, 'Aled loses his footing.')
      return true
    }
    boss.fx = sweep.dx
    boss.fy = sweep.dy
    boss.highGuard = false
    if (sweep.left > 0) {
      sweep.left = Math.max(0, sweep.left - dt)
      boss.windup = sweep.left
      if (sweep.left > 0) return true
      boss.attack = 0.34
      return true
    }
    const before = sweep.travel
    const step = Math.min(sweep.range - before, dt * sweep.speed)
    // No axis slide: an interrupted lane terminates rather than bending.
    const next = before + Math.max(0, step)
    if (game.canStand(sweep.x + sweep.dx * next, sweep.y + sweep.dy * next, BODY)) {
      game.moveBody(boss, sweep.dx * step, sweep.dy * step, BODY)
      sweep.travel = Math.max(before, slashMeasure(boss, sweep).along)
      boss.moving = sweep.travel > before
    }
    boss.attack = Math.max(0.05, boss.attack - dt)
    const at = slashMeasure(player, sweep)
    // Contact is evaluated over the newly traversed sword lane only, not over
    // its remote endpoint at the end of the tell. Walls still stop the blade.
    const contact = !sweep.struck && at.along >= before - 10 &&
      at.along <= sweep.travel + 16 && at.along <= sweep.range &&
      Math.abs(at.across) <= sweep.width &&
      !game.crossbowCover?.(boss, player.x, player.y)?.covered
    if (contact) {
      sweep.struck = true
      if (player.invuln <= 0) {
        if (player.guard && game._s.parryTimer > 0) {
          game._s.parryTimer = 0
          player.mana = Math.min(100, player.mana + 10)
          boss.hp -= 2
          if (boss.hp <= 0) game._kill(boss, events)
          else boss.hit = 0.15
          events.push({ type: 'parry', x: boss.x, y: boss.y })
          recover(game, boss, duel, 1.05, events)
          return true
        }
        if (player.guard) {
          events.push({ type: 'block', x: player.x, y: player.y })
          recover(game, boss, duel, 0.58, events)
          return true
        }
        game._hurtPlayer(sweep.damage, events)
      }
    }
    if (sweep.travel >= sweep.range - 0.01 || sweep.travel <= before + 0.001) {
      recover(game, boss, duel, 0.82, events)
    }
    return true
  }
  if ((duel.recovery || 0) > 0) {
    duel.recovery = Math.max(0, duel.recovery - dt)
    boss.highGuard = false
    boss.mirrorExposed = true
    return true
  }
  if (duel.planted) {
    if (boss.attack > 0 || boss.windup > 0 || Math.hypot(player.x-boss.x,player.y-boss.y)<44 && meta.cool>0) return false
    duel.planted = false
  }
  boss.mirrorExposed = false
  boss.highGuard = phase === 2
  duel.cool = Math.max(0, duel.cool - dt)
  meta.stagger = Math.max(0, meta.stagger - dt)
  const dx = player.x - boss.x, dy = player.y - boss.y, dist = Math.hypot(dx, dy)
  const direction = dist > 0.01 ? { x: dx / dist, y: dy / dist } : { x: boss.fx || 1, y: boss.fy || 0 }
  const max = phase === 3 ? 132 : 153
  const covered=game.crossbowCover?.(boss,player.x,player.y)?.covered
  if (duel.cool > 0 || dist > max - 10 || meta.stagger > 0 || covered) {
    if ((dist > 52 || covered) && meta.stagger <= 0) {
      // Only route around cover when the straight sightline is blocked.
      if(covered){
        const q=nextWaypoint(boss,player,(x,y)=>!game.canStand(x,y,BODY))
        const d=Math.hypot(q.x-boss.x,q.y-boss.y)||1
        direction.x=(q.x-boss.x)/d;direction.y=(q.y-boss.y)/d
      }
      boss.moving = game.moveBody(boss, direction.x * 95 * dt, direction.y * 95 * dt, BODY) > 0.001
    }
    boss.fx = direction.x
    boss.fy = direction.y
    return true
  }
  const len = Math.hypot(direction.x, direction.y) || 1
  const vx = direction.x / len, vy = direction.y / len
  const range = mirrorReach(game, boss, vx, vy, max)
  if (range < 12) {
    // At the edge, use an ordinary sword strike rather than telegraph a
    // nonexistent charge. The caller runs the normal enemy update.
    duel.cool = 0.18
    duel.planted = true
    return false
  }
  const windup = phase === 3 ? 0.55 : 0.8
  boss.fx = vx
  boss.fy = vy
  boss.highGuard = false
  boss.windup = windup
  boss.attack = 0
  game.mirrorSweep = {
    x: boss.x, y: boss.y, dx: vx, dy: vy,
    range, width: phase === 3 ? 34 : 24,
    left: windup, windup, travel: 0,
    speed: phase === 3 ? 470 : 410,
    damage: phase === 3 ? 16 : 12, struck: false,
  }
  return true
}
