import { QUAY_CRANK, QUAY_APPROACH } from '../src/quayStore.js'
import { SALT_ENTRY,CART_START,CART_STOP,SALT_EXIT,PUMP_ENTRY,BRIDGE_LEVER,DOCK_EXIT } from '../src/customsReach.js'
import { WAREHOUSE_LATCHES, WAREHOUSE_STAIR_EXIT } from '../src/warehouseSluice.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import {
  IronholdGame,
  IRONHOLD_STAGES,
  CHECKPOINTS,
  WALL_NAMES,
  CHAIN_SITES,
  CRANE_BASE,
  CRANE_METAL,
  CRANE_WINCHES,
  CRANE_PERCH,
  TOLL_WINCHES,
  TOLL_PERCH,
  WAREHOUSE_SLUICE,
  WAREHOUSE_LOFT,
  WAREHOUSE_YARD_WATER,
  GANGPLANK_WINCH,
  SHIP_DECK,
  ILSE_SPOT,
  NOTICE_BOARD,
  CANDLE_SELLER,
  FERRY_STEPS,
  BOAT_SPOT,
  LOCK_DOOR,
  LOCK_CENTER,
  LOCK_WINCH,
  TITLE_CARD,
  ironholdBlocked,
  ironholdInteraction,
  ironholdObjective,
  inBasinApproach,
  BASIN_DOOR,
  basinPoint,
} from '../src/ironhold.js'

const DT = 1 / 60
const ISO = 1.55
const isoDist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * ISO)

// Grid BFS bounds covering the enlarged Ironhold map west -> east.
const GRID_STEP = 14
const GRID_MIN_X = -2110
const GRID_MAX_X = 2940
const GRID_MIN_Y = -585
const GRID_MAX_Y = 585
const GRID_COLS = Math.ceil((GRID_MAX_X - GRID_MIN_X) / GRID_STEP) + 1
const GRID_ROWS = Math.ceil((GRID_MAX_Y - GRID_MIN_Y) / GRID_STEP) + 1

const toCell = (x, y) => [
  Math.max(0, Math.min(GRID_COLS - 1, Math.round((x - GRID_MIN_X) / GRID_STEP))),
  Math.max(0, Math.min(GRID_ROWS - 1, Math.round((y - GRID_MIN_Y) / GRID_STEP))),
]
const toWorld = (cx, cy) => ({
  x: GRID_MIN_X + cx * GRID_STEP,
  y: GRID_MIN_Y + cy * GRID_STEP,
})

function cellWalkable(x, y, gateOpen, tasks, r = 6) {
  if (ironholdBlocked(x, y, gateOpen, tasks)) return false
  return !(
    ironholdBlocked(x + r, y, gateOpen, tasks) ||
    ironholdBlocked(x - r, y, gateOpen, tasks) ||
    ironholdBlocked(x, y + r, gateOpen, tasks) ||
    ironholdBlocked(x, y - r, gateOpen, tasks)
  )
}

const navCache = new Map()
function getNavGrid(gateOpen, tasks = {}) {
  const key = `${gateOpen ? 1 : 0}:${tasks.tollBarrierOpen ? 1 : 0}:${tasks.gangplankDown ? 1 : 0}:${tasks.customsPhase??0}:${tasks.customsBridge?1:0}:${Math.round((tasks.customsCartX??0)/12)}`
  if (navCache.has(key)) return navCache.get(key)
  const grid = new Uint8Array(GRID_COLS * GRID_ROWS)
  for (let cy = 0; cy < GRID_ROWS; cy++) {
    for (let cx = 0; cx < GRID_COLS; cx++) {
      const w = toWorld(cx, cy)
      grid[cy * GRID_COLS + cx] = cellWalkable(w.x, w.y, gateOpen, tasks, 6) ? 1 : 0
    }
  }
  navCache.set(key, grid)
  return grid
}

function nearestWalkableCell(grid, target, maxRadiusCells = 12) {
  const [tcx, tcy] = toCell(target.x, target.y)
  if (grid[tcy * GRID_COLS + tcx]) return [tcx, tcy]
  let best = null
  let bestD = Infinity
  for (let r = 1; r <= maxRadiusCells; r++) {
    for (let dy = -r; dy <= r; dy++) {
      for (let dx = -r; dx <= r; dx++) {
        if (Math.abs(dx) !== r && Math.abs(dy) !== r) continue
        const cx = tcx + dx
        const cy = tcy + dy
        if (cx < 0 || cx >= GRID_COLS || cy < 0 || cy >= GRID_ROWS) continue
        if (!grid[cy * GRID_COLS + cx]) continue
        const d = dx * dx + dy * dy
        if (d < bestD) {
          bestD = d
          best = [cx, cy]
        }
      }
    }
    if (best) return best
  }
  return null
}

function findPath(start, goal, gateOpen, tasks = {}, goalMaxRadiusCells = 12) {
  const grid = getNavGrid(gateOpen, tasks)
  const s = nearestWalkableCell(grid, start, 6)
  const t = nearestWalkableCell(grid, goal, goalMaxRadiusCells)
  if (!s || !t) return null

  const startIdx = s[1] * GRID_COLS + s[0]
  const goalIdx = t[1] * GRID_COLS + t[0]
  if (startIdx === goalIdx) return [toWorld(t[0], t[1])]

  const prev = new Int32Array(GRID_COLS * GRID_ROWS)
  prev.fill(-1)
  prev[startIdx] = startIdx
  const queue = [startIdx]
  let head = 0
  const dirs = [
    [1, 0],
    [-1, 0],
    [0, 1],
    [0, -1],
    [1, 1],
    [1, -1],
    [-1, 1],
    [-1, -1],
  ]

  let found = false
  while (head < queue.length) {
    const cur = queue[head++]
    if (cur === goalIdx) {
      found = true
      break
    }
    const cx = cur % GRID_COLS
    const cy = (cur - cx) / GRID_COLS
    for (const [dx, dy] of dirs) {
      const nx = cx + dx
      const ny = cy + dy
      if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) continue
      const ni = ny * GRID_COLS + nx
      if (!grid[ni] || prev[ni] !== -1) continue
      if (dx !== 0 && dy !== 0) {
        if (!grid[cy * GRID_COLS + nx] || !grid[ny * GRID_COLS + cx]) continue
      }
      prev[ni] = cur
      queue.push(ni)
    }
  }

  if (!found) return null
  const path = []
  let cur = goalIdx
  while (cur !== startIdx) {
    const cx = cur % GRID_COLS
    const cy = (cur - cx) / GRID_COLS
    path.push(toWorld(cx, cy))
    cur = prev[cur]
  }
  path.reverse()
  return path
}

function canReachDryGround(g, start) {
  if (!g.tide || !g.tide.inWater(start.x, start.y)) return true
  const grid = getNavGrid(g.gateOpen, g.taskState)
  const s = nearestWalkableCell(grid, start, 4)
  if (!s) return false
  const visited = new Uint8Array(GRID_COLS * GRID_ROWS)
  const queue = [s[1] * GRID_COLS + s[0]]
  visited[queue[0]] = 1
  let head = 0
  while (head < queue.length) {
    const cur = queue[head++]
    const cx = cur % GRID_COLS
    const cy = (cur - cx) / GRID_COLS
    const w = toWorld(cx, cy)
    if (!g.tide.inWater(w.x, w.y) && !ironholdBlocked(w.x, w.y, g.gateOpen, g.taskState)) {
      return true
    }
    for (const [dx, dy] of [
      [1, 0],
      [-1, 0],
      [0, 1],
      [0, -1],
    ]) {
      const nx = cx + dx
      const ny = cy + dy
      if (nx < 0 || nx >= GRID_COLS || ny < 0 || ny >= GRID_ROWS) continue
      const ni = ny * GRID_COLS + nx
      if (!grid[ni] || visited[ni]) continue
      visited[ni] = 1
      queue.push(ni)
    }
  }
  return false
}

const ALL_ORDERS = [
  ['warehouse', 'crane', 'east'],
  ['warehouse', 'east', 'crane'],
  ['crane', 'warehouse', 'east'],
  ['crane', 'east', 'warehouse'],
  ['east', 'warehouse', 'crane'],
  ['east', 'crane', 'warehouse'],
]

const DOC_TARGETS_S = {
  A: 2 * 60,
  B: 0.5 * 60,
  C: 0.5 * 60,
  D1: 2 * 60,
  D2: 2.5 * 60,
  D3: 2 * 60,
  E: 4 * 60,
  F: 2 * 60,
  G: 0,
}

function createBotDriver(g) {
  const seenStages = [g.stage]
  const segmentTimes = { A: 0, B: 0, C: 0, D1: 0, D2: 0, D3: 0, E: 0, F: 0, G: 0 }
  let activeSeg = 'A'
  let totalTime = 0
  let recoverTeleports = 0
  let respawns = 0
  const bossPhases = new Set()
  let platformsDropped = 0
  let craneMetalUsed = false
  let sergeantParried = false
  let conductNoticed = false
  const wallNamesRead = new Set()
  const badEnemySpawns = []
  const trappedPlayerFrames = []
  const seenEnemies = new WeakSet()
  const stuckReports = []

  let currentPath = null
  let pathGoalKey = ''
  let pathAge = 0
  let lastProgressPos = { x: g.player.x, y: g.player.y }
  let stallTimer = 0
  let attackToggle = false
  let qCooldownTry = 0
  let eCooldownTry = 0
  let rCooldownTry = 0

  function recordStage() {
    if (seenStages.at(-1) !== g.stage) seenStages.push(g.stage)
  }

  function inspectEnemies() {
    for (const e of g.enemies) {
      if (!seenEnemies.has(e)) {
        seenEnemies.add(e)
        const role = e.lockkeeper
          ? 'lockkeeper'
          : e.sergeant
            ? 'sergeant'
            : e.tarshield
              ? 'tarshield'
              : e.rodbearer
                ? 'rodbearer'
                : e.crossbowman
                  ? 'crossbowman'
                  : e.hookman
                    ? 'hookman'
                    : e.netter
                      ? 'netter'
                      : 'loyalist'
        const blocked = ironholdBlocked(e.x, e.y, g.gateOpen, g.taskState)
        const standable = g.canStand(e.x, e.y, 6)
        if (blocked || !standable) {
          badEnemySpawns.push({
            stage: g.stage,
            tide: g.tideLevel,
            role,
            x: e.x,
            y: e.y,
            blocked,
            standable,
          })
        }
      }
      if (e.lockkeeper) bossPhases.add(e.phase)
    }
  }

  function steerToward(goal, stopDist = 20) {
    const d = isoDist(g.player, goal)
    if (d <= stopDist) return { x: 0, y: 0, arrived: true }

    const t = g.taskState
    const gk = `${Math.round(goal.x / 18)},${Math.round(goal.y / 18)},${g.gateOpen ? 1 : 0},${t.tollBarrierOpen ? 1 : 0},${t.gangplankDown ? 1 : 0},${t.customsPhase},${t.customsBridge},${Math.round((t.customsCartX??0)/12)}`
    if (!currentPath || pathGoalKey !== gk || pathAge > 0.75) {
      currentPath = findPath(g.player, goal, g.gateOpen, t)
      pathGoalKey = gk
      pathAge = 0
    }
    if (!currentPath || currentPath.length === 0) {
      const dx = goal.x - g.player.x
      const dy = goal.y - g.player.y
      const len = Math.hypot(dx, dy) || 1
      return { x: dx / len, y: dy / len, arrived: false }
    }
    while (currentPath.length > 1 && Math.hypot(currentPath[0].x - g.player.x, currentPath[0].y - g.player.y) < 18) {
      currentPath.shift()
    }
    const wp = currentPath[0]
    const dx = wp.x - g.player.x
    const dy = wp.y - g.player.y
    const len = Math.hypot(dx, dy) || 1
    return { x: dx / len, y: dy / len, arrived: false }
  }

  function recoverIfStalled(goal, dt, label) {
    const moved = Math.hypot(g.player.x - lastProgressPos.x, g.player.y - lastProgressPos.y)
    if (moved > 8) {
      lastProgressPos = { x: g.player.x, y: g.player.y }
      stallTimer = 0
      return
    }
    stallTimer += dt
    if (stallTimer >= 2.5) {
      recoverTeleports++
      stuckReports.push({
        label,
        stage: g.stage,
        from: { x: Math.round(g.player.x), y: Math.round(g.player.y) },
        goal: { x: Math.round(goal.x), y: Math.round(goal.y) },
      })
      const grid = getNavGrid(g.gateOpen, g.taskState)
      const cell = nearestWalkableCell(grid, goal, 10)
      if (cell) {
        const w = toWorld(cell[0], cell[1])
        g.player.x = w.x
        g.player.y = w.y
      }
      currentPath = null
      lastProgressPos = { x: g.player.x, y: g.player.y }
      stallTimer = 0
    }
  }

  function stepFrame(input, label = activeSeg) {
    pathAge += DT
    qCooldownTry = Math.max(0, qCooldownTry - DT)
    eCooldownTry = Math.max(0, eCooldownTry - DT)
    rCooldownTry = Math.max(0, rCooldownTry - DT)

    const events = g.step(DT, input)
    totalTime += DT
    segmentTimes[activeSeg] = (segmentTimes[activeSeg] ?? 0) + DT
    recordStage()
    inspectEnemies()

    for (const ev of events) {
      if (ev.type === 'respawn') respawns++
      if (ev.type === 'platformDrop') platformsDropped++
      if (ev.type === 'metal' && ev.id === CRANE_METAL.id) craneMetalUsed = true
      if (ev.type === 'sergeantParry') sergeantParried = true
      if (ev.type === 'notice' && ev.text === 'Water carries the lightning.') conductNoticed = true
    }

    if (g.stage !== 'boat' && ironholdBlocked(g.player.x, g.player.y, g.gateOpen, g.taskState, g.player.perch)) {
      trappedPlayerFrames.push({
        stage: g.stage,
        label,
        x: Math.round(g.player.x),
        y: Math.round(g.player.y),
        tide: g.tideLevel,
      })
    }
    return events
  }

  function moveTo(goal, { stopDist = 24, maxSeconds = 60, label = activeSeg, engageEnemies = true } = {}) {
    let t = 0
    stallTimer = 0
    lastProgressPos = { x: g.player.x, y: g.player.y }
    currentPath = null
    while (t < maxSeconds) {
      if (engageEnemies && g.enemies.length > 0 && g.stage !== 'run') {
        assert.ok(clearEnemies({ maxSeconds: 220, label }), `Combat timeout in ${label} at (${Math.round(g.player.x)},${Math.round(g.player.y)})`)
        currentPath = null
        lastProgressPos = { x: g.player.x, y: g.player.y }
        stallTimer = 0
        continue
      }
      t += DT
      let st=steerToward(goal,stopDist)
      // When combat has scattered the player off the grid center, use a checked
      // continuous route along the quay rather than re-snapping into alternating cells.
      if(label.startsWith('D3-')&&!st.arrived){
        const dx=goal.x-g.player.x,dy=goal.y-g.player.y,len=Math.hypot(dx,dy)
        const n=Math.max(1,Math.ceil(len/7))
        let clear=true
        for(let i=1;i<=n;i++)if(!g.canStand(g.player.x+dx*i/n,g.player.y+dy*i/n,5)){clear=false;break}
        if(clear)st={x:dx/len,y:dy/len,arrived:false}
      }
      if (st.arrived) return true
      const inp = { x: st.x, y: st.y }
      if (g.player.netted > 0 && g.cooldowns.space <= 0) inp.space = true
      if (g.stage === 'run' && g.enemies.length > 0) {
        const nearE = g.enemies.find((e) => isoDist(g.player, e) < 220)
        if (nearE) {
          if (g.cooldowns.e <= 0 && g.player.mana >= 25 && eCooldownTry <= 0) {
            inp.e = true
            eCooldownTry = 0.25
          } else if (g.cooldowns.q <= 0 && g.player.mana >= 20 && isoDist(g.player, nearE) < 165) {
            inp.q = true
            inp.aimX = nearE.x
            inp.aimY = nearE.y
          }
          if (isoDist(g.player, nearE) < 75) {
            inp.attack = true
            inp.aimX = nearE.x
            inp.aimY = nearE.y
          }
        }
      }
      stepFrame(inp, label)
      recoverIfStalled(goal, DT, label)
    }
    if (t >= maxSeconds) {
      console.log(`TIMEOUT ${label}: player=(${Math.round(g.player.x)},${Math.round(g.player.y)}, perch=${g.player.perch}, hp=${Math.round(g.player.hp)}, mana=${Math.round(g.player.mana)}) rods=${g.rods.length} enemies=${JSON.stringify(g.enemies.map(e => ({x:Math.round(e.x),y:Math.round(e.y),hp:e.hp,perch:e.perch,role:e.lockkeeper?'lock':e.tarshield?'tar':e.rodbearer?'rod':e.crossbowman?'xbow':e.sergeant?'sgt':e.hookman?'hook':e.netter?'net':'loy'})))}`)
    }
    return false
  }

  const PERCH_EXITS = {
    'toll-roof': { x: -1290, y: -96 },
    'warehouse-loft': { x: 660, y: -468 },
    'crane-gantry': { x: 845, y: 265 },
    'east-ship': { x: 1696, y: 200 },
    'basin-rim': { x: 2472, y: 0 },
  }

  function pickEnemyTarget(candidates) {
    // 1. Lockkeeper perched on a platform in phase 2
    const perchedBoss = candidates.find((e) => e.lockkeeper && e.phase === 2 && e.onPlatform)
    if (perchedBoss) return perchedBoss
    // 2. Rodbearer first so lightning stops getting absorbed
    const rods = candidates.filter((e) => e.rodbearer)
    if (rods.length > 0) {
      return rods.reduce((a, b) => (isoDist(g.player, a) < isoDist(g.player, b) ? a : b))
    }
    // 3. Nearest enemy
    return candidates.reduce((a, b) => (isoDist(g.player, a) < isoDist(g.player, b) ? a : b))
  }

  function clearEnemies({ maxSeconds = 75, label = activeSeg, targetPredicate = null } = {}) {
    let t = 0
    stallTimer = 0
    lastProgressPos = { x: g.player.x, y: g.player.y }
    while (t < maxSeconds) {
      t += DT
      const candidates = targetPredicate ? g.enemies.filter(targetPredicate) : g.enemies
      if (candidates.length === 0) return true

      const target = pickEnemyTarget(candidates)
      const dist = isoDist(g.player, target)
      const inp = { aimX: target.x, aimY: target.y }
      const activeRods = g.rods.filter((r) => r.active)

      if (g.player.netted > 0 && g.cooldowns.space <= 0) inp.space = true

      // Lockkeeper phase 2: drop platform with Q/E
      if (target.lockkeeper && target.phase === 2 && target.onPlatform) {
        const plat = g.lockPlatforms.find((p) => p.id === target.onPlatform && !p.dropped)
        const aimPt = plat ? { x: plat.chainX, y: plat.chainY } : { x: target.x, y: target.y }
        const pd = isoDist(g.player, aimPt)
        if (pd > 145) {
          const st = steerToward(aimPt, 120)
          inp.x = st.x
          inp.y = st.y
        }
        inp.aimX = aimPt.x
        inp.aimY = aimPt.y
        if (pd <= 230 && g.cooldowns.e <= 0 && g.player.mana >= 25) inp.e = true
        else if (pd <= 165 && g.cooldowns.q <= 0 && g.player.mana >= 20) inp.q = true
        stepFrame(inp, `${label}:platform`)
        continue
      }

      // If Kael is on a perch while targeting a ground enemy, climb down to the ground first
      if (g.player.perch && (!target.perch || target.perch !== g.player.perch) && !target.crossbowman) {
        const curPerch = g.perches.find((pr) => pr.id === g.player.perch)
        const stair = curPerch?.stairs?.[0]
        const exitPt = PERCH_EXITS[g.player.perch] ?? target
        const goalPt = stair && isoDist(g.player, stair) > stair.radius - 10 ? stair : exitPt
        const st = steerToward(goalPt, 12)
        inp.x = st.x
        inp.y = st.y
        stepFrame(inp, `${label}:perch-exit`)
        continue
      }

      // If there are orphaned rods (no living Rodbearer) and a Tarshield/Crossbowman needs lightning, smash the nearest rod first
      const rodsAlive = candidates.some((e) => e.rodbearer)
      if (activeRods.length > 0 && !rodsAlive && (target.tarshield || target.crossbowman)) {
        const rod = activeRods.reduce((a, b) => (isoDist(g.player, a) < isoDist(g.player, b) ? a : b))
        const rd = isoDist(g.player, rod)
        if (rd > 48) {
          const st = steerToward(rod, 32)
          inp.x = st.x
          inp.y = st.y
        } else {
          inp.aimX = rod.x
          inp.aimY = rod.y
          attackToggle = !attackToggle
          inp.attack = attackToggle
        }
        stepFrame(inp, `${label}:rod-break`)
        if (rd > 60) recoverIfStalled(rod, DT, label)
        continue
      }

      // Crossbowman on a perch: shoot with E if no active rod nearby, else climb stair to melee
      if (target.crossbowman && target.perch && g.player.perch !== target.perch) {
        if (activeRods.length === 0 && dist <= 250 && g.cooldowns.e <= 0 && g.player.mana >= 25) {
          inp.e = true
          eCooldownTry = 0.2
          stepFrame(inp, `${label}:xbow-e`)
          continue
        }
        const perchObj = g.perches.find((pr) => pr.id === target.perch)
        const stair = perchObj?.stairs?.[0]
        const goalPt = stair ? { x: stair.x, y: stair.y } : target
        const sd = stair ? isoDist(g.player, stair) : Infinity
        if (stair && sd <= stair.radius + 14) {
          const st = steerToward(target, 28)
          inp.x = st.x
          inp.y = st.y
          lastProgressPos = { x: g.player.x, y: g.player.y }
          stallTimer = 0
          if (dist <= 62) {
            attackToggle = !attackToggle
            inp.attack = attackToggle
          }
        } else {
          const st = steerToward(goalPt, 14)
          inp.x = st.x
          inp.y = st.y
        }
        stepFrame(inp, `${label}:xbow-climb`)
        recoverIfStalled(goalPt, DT, label)
        continue
      }

      // Rodbearer: kill strictly with melee sword so rods don't drink lightning
      if (target.rodbearer) {
        if (dist > 54) {
          const st = steerToward(target, 38)
          inp.x = st.x
          inp.y = st.y
        } else {
          attackToggle = !attackToggle
          inp.attack = attackToggle
        }
        stepFrame(inp, `${label}:rodbearer`)
        if (dist > 64) recoverIfStalled(target, DT, label)
        continue
      }

      // Tarshield: use Q to knock shield aside, then finish with melee/E
      if (target.tarshield) {
        if (target.shieldUp && dist <= 165 && g.cooldowns.q <= 0 && g.player.mana >= 20 && activeRods.length === 0) {
          inp.q = true
          qCooldownTry = 0.25
        } else if (!target.shieldUp) {
          if (dist <= 240 && g.cooldowns.e <= 0 && g.player.mana >= 25 && activeRods.length === 0) {
            inp.e = true
            eCooldownTry = 0.2
          }
          if (dist <= 58) {
            attackToggle = !attackToggle
            inp.attack = attackToggle
          }
        } else {
          // Strafe behind tarshield while Q cools down
          const dx = target.x - g.player.x
          const dy = target.y - g.player.y
          const len = Math.hypot(dx, dy) || 1
          if (dist > 56) {
            const st = steerToward(target, 42)
            inp.x = st.x
            inp.y = st.y
          } else {
            inp.x = -dy / len
            inp.y = dx / len
            attackToggle = !attackToggle
            inp.attack = attackToggle
          }
        }
        stepFrame(inp, `${label}:tarshield`)
        if (dist > 70) recoverIfStalled(target, DT, label)
        continue
      }

      // Parry hookman windup
      if (target.windup > 0 && target.windup < 0.25 && dist < 130 && !target.sergeant) {
        inp.guard = true
      }

      // Lightning if no rod is active
      if (activeRods.length === 0) {
        const canUseQ = g.cooldowns.q <= 0 && g.player.mana >= 20 && dist <= 165 && qCooldownTry <= 0
        const canUseE = g.cooldowns.e <= 0 && g.player.mana >= 25 && dist <= 250 && eCooldownTry <= 0
        const canUseR = g.cooldowns.r <= 0 && g.player.mana >= 35 && dist <= 250 && rCooldownTry <= 0
        if (canUseR && (target.lockkeeper || target.sergeant || candidates.length >= 3)) {
          inp.r = true
          rCooldownTry = 0.2
        } else if (canUseE) {
          inp.e = true
          eCooldownTry = 0.2
        } else if (canUseQ) {
          inp.q = true
          qCooldownTry = 0.2
        }
      }

      if (dist > 56) {
        const st = steerToward(target, 42)
        inp.x = st.x
        inp.y = st.y
      } else if (target.sergeant && target.highGuard) {
        const dx = target.x - g.player.x
        const dy = target.y - g.player.y
        const len = Math.hypot(dx, dy) || 1
        inp.x = -dy / len
        inp.y = dx / len
        attackToggle = !attackToggle
        if (attackToggle && g._s.combo < 2) inp.attack = true
      } else {
        attackToggle = !attackToggle
        inp.attack = attackToggle
      }
      // Against Sergeant / Tarshield near crates, allow lightning Q/E/R even while holding melee
      if ((target.sergeant || target.tarshield) && activeRods.length === 0) {
        if (g.cooldowns.r <= 0 && g.player.mana >= 35 && dist <= 250 && rCooldownTry <= 0) {
          inp.r = true
          rCooldownTry = 0.2
        } else if (g.cooldowns.e <= 0 && g.player.mana >= 25 && dist <= 250 && eCooldownTry <= 0) {
          inp.e = true
          eCooldownTry = 0.2
        } else if (g.cooldowns.q <= 0 && g.player.mana >= 20 && dist <= 165 && qCooldownTry <= 0) {
          inp.q = true
          qCooldownTry = 0.2
        }
      }

      if (g.player.hp < 35 && g.cooldowns.space <= 0) {
        inp.space = true
        const dx = g.player.x - target.x
        const dy = g.player.y - target.y
        const len = Math.hypot(dx, dy) || 1
        inp.x = dx / len
        inp.y = dy / len
      }

      stepFrame(inp, label)
      if (dist > 70) recoverIfStalled(target, DT, label)
    }
    if (t >= maxSeconds) {
      console.log(`TIMEOUT ${label}: player=(${Math.round(g.player.x)},${Math.round(g.player.y)}, perch=${g.player.perch}, hp=${Math.round(g.player.hp)}, mana=${Math.round(g.player.mana)}) rods=${g.rods.length} enemies=${JSON.stringify(g.enemies.map(e => ({x:Math.round(e.x),y:Math.round(e.y),hp:e.hp,perch:e.perch,role:e.lockkeeper?'lock':e.tarshield?'tar':e.rodbearer?'rod':e.crossbowman?'xbow':e.sergeant?'sgt':e.hookman?'hook':e.netter?'net':'loy'})))}`)
    }
    return false
  }

  function windWinch(winch) {
    if(winch.kind==='crane'){
      const end={x:winch.x,y:winch.endY}
      for(let attempt=0;attempt<4&&!g._isWinchDone(winch.id);attempt++){
        assert.ok(moveTo(winch,{stopDist:12,maxSeconds:45,label:'D2-grip-'+winch.id}))
        if(g.enemies.length)assert.ok(clearEnemies({maxSeconds:220,label:'D2-line-defense'}))
        assert.ok(moveTo(winch,{stopDist:12,maxSeconds:45,label:'D2-return-'+winch.id}))
        g.takeAction('gripCrane',{id:winch.id})
        assert.equal(g.cranePull?.id,winch.id,JSON.stringify({phase:g.cranePhase,p:{x:g.player.x,y:g.player.y,perch:g.player.perch},foes:g.enemies.map(e=>e.craneWave),done:g.craneWinchesDone}))
        for(let i=0;i<600&&g.cranePull;i++){
          const dx=end.x-g.player.x,dy=end.y-g.player.y
          const scale=Math.max(20,Math.hypot(dx,dy))
          stepFrame({x:dx/scale,y:dy/scale,guard:true},'D2-haul-'+winch.id)
        }
      }
      assert.ok(g._isWinchDone(winch.id),'Failed to haul '+winch.id)
      return
    }
    assert.ok(moveTo(winch, { stopDist: 48, maxSeconds: 45, label: `${activeSeg}-to-${winch.id}` }), `Cannot reach ${winch.id}`)
    let t = 0
    while (!g._isWinchDone(winch.id) && t < 45) {
      t += DT
      if (g.enemies.length > 0) {
        clearEnemies({ maxSeconds: 220, label: `${activeSeg}-${winch.id}-fight` })
        continue
      }
      if (isoDist(g.player, winch) > 68) {
        const st = steerToward(winch, 42)
        stepFrame({ x: st.x, y: st.y }, `${activeSeg}-reapproach-${winch.id}`)
        continue
      }
      stepFrame({ f: true }, `${activeSeg}-wind-${winch.id}`)
    }
    assert.ok(g._isWinchDone(winch.id), `Failed to finish winch ${winch.id}`)
  }

  function cutWarehouseKeys() {
    const [inlet,loft]=WAREHOUSE_LATCHES
    function strike(latch) {
      for(let i=0;i<120&&!g.warehouseLatches.includes(latch.id);i++){
        if(g.enemies.length) assert.ok(clearEnemies({maxSeconds:90,label:'D1-key-defense'}))
        const st=steerToward(latch,28)
        stepFrame({x:st.x,y:st.y,attack:i%2===0,aimX:latch.x,aimY:latch.y},'D1-cut-'+latch.id)
      }
      assert.ok(g.warehouseLatches.includes(latch.id),'Failed to cut '+latch.id)
    }
    assert.ok(moveTo(inlet,{stopDist:30,maxSeconds:45,label:'D1-inlet'}))
    strike(inlet)
    assert.ok(moveTo(WAREHOUSE_LOFT.stairs[0],{stopDist:10,maxSeconds:45,label:'D1-stair'}))
    assert.ok(moveTo(WAREHOUSE_LOFT.stairs[0].to,{stopDist:18,maxSeconds:45,label:'D1-climb'}))
    assert.equal(g.player.perch,WAREHOUSE_LOFT.id)
    assert.ok(moveTo(loft,{stopDist:25,maxSeconds:45,label:'D1-loft-key'}))
    strike(loft)
    assert.ok(g.warehouseSluiceDone)
    assert.ok(moveTo(WAREHOUSE_LOFT.stairs[0],{stopDist:15,maxSeconds:45,label:'D1-descend'}))
    assert.ok(moveTo(WAREHOUSE_STAIR_EXIT,{stopDist:15,maxSeconds:45,label:'D1-step-down'}))
    assert.equal(g.player.perch,null)
    // The last patrol is only activated after the water flows and Kael descends.
    assert.ok(moveTo(WAREHOUSE_SLUICE,{stopDist:50,maxSeconds:45,label:'D1-flooded-yard'}))
    assert.ok(clearEnemies({maxSeconds:90,label:'D1-final-sentries'}))
    assert.equal(g.warehousePhase,3)
  }

  function cutChainWithAttacks(site) {
    let t = 0
    while (!g.chainsCut.includes(site.id) && t < 30) {
      t += DT
      if (g.enemies.length > 0) {
        clearEnemies({ maxSeconds: 45, label: activeSeg })
        continue
      }
      const dist = isoDist(g.player, site)
      if (dist > 60) {
        const st = steerToward(site, 44)
        stepFrame({ x: st.x, y: st.y }, activeSeg)
        recoverIfStalled(site, DT, activeSeg)
        continue
      }
      const inp = { aimX: site.x, aimY: site.y }
      if (g.cooldowns.q <= 0 && g.player.mana >= 20) inp.q = true
      else {
        attackToggle = !attackToggle
        inp.attack = attackToggle
      }
      stepFrame(inp, activeSeg)
    }
    return g.chainsCut.includes(site.id)
  }

  function runFullPlaythrough(order) {
    // ------------------------------------------------------------------
    // A. Doubled Causeway + Toll Post (2 winches hold F 3 s each)
    // ------------------------------------------------------------------
    activeSeg = 'A'
    assert.equal(g.stage, 'causeway')
    // Trigger Patrol 1
    assert.ok(moveTo({ x: -1790, y: 0 }, { stopDist: 25, maxSeconds: 30, label: 'A-patrol1' }))
    assert.ok(clearEnemies({ maxSeconds: 30, label: 'A-patrol1-clear' }))
    // Trigger Patrol 2 (Tarshield intro)
    assert.ok(moveTo({ x: -1480, y: 0 }, { stopDist: 25, maxSeconds: 30, label: 'A-patrol2' }))
    assert.ok(clearEnemies({ maxSeconds: 45, label: 'A-patrol2-clear' }))
    // Trigger Toll Post (3 loyalists + 2 Crossbowmen) and wind both winches
    assert.ok(moveTo({ x: -1330, y: 0 }, { stopDist: 25, maxSeconds: 30, label: 'A-toll' }))
    assert.ok(clearEnemies({ maxSeconds: 60, label: 'A-toll-clear' }))
    for (const w of TOLL_WINCHES) windWinch(w)
    assert.equal(g.tollBarrierOpen, true, 'Toll barrier should open after both winches')
    assert.ok(moveTo(SALT_ENTRY,{stopDist:12,label:'A-salt-entry'}))
    assert.ok(clearEnemies({maxSeconds:60,label:'A-salt-court'}))
    assert.ok(moveTo({x:CART_START.x-40,y:CART_START.y},{stopDist:8,label:'A-cart-approach'}))
    for(let i=0;i<300&&g.customsPhase===0;i++) stepFrame({x:1,guard:true},'A-cart-push')
    assert.equal(g.customsPhase,1)
    assert.ok(moveTo(SALT_EXIT,{stopDist:18,label:'A-far-court'}))
    assert.ok(clearEnemies({maxSeconds:90,label:'A-far-court-fight'}))
    assert.equal(g.customsPhase,2)
    assert.ok(moveTo(PUMP_ENTRY,{stopDist:12,label:'A-pump-entry'}))
    assert.ok(clearEnemies({maxSeconds:90,label:'A-drydock-fight'}))
    assert.equal(g.customsPhase,3)
    assert.ok(moveTo(BRIDGE_LEVER,{stopDist:20,label:'A-bridge-lever'}))
    assert.equal(ironholdInteraction(g)?.action,'releaseDockBridge')
    g.takeAction('releaseDockBridge')
    assert.equal(g.customsBridge,true)
    assert.ok(moveTo(DOCK_EXIT,{stopDist:20,label:'A-dock-crossing'}))
    assert.ok(clearEnemies({maxSeconds:90,label:'A-landing-fight'}))
    assert.equal(g.customsPhase,4)
    // Cross rest of causeway into harbour square
    assert.ok(moveTo({ x: -315, y: 0 }, { stopDist: 20, maxSeconds: 60, label: 'A-causeway-exit' }))
    assert.ok(clearEnemies({ maxSeconds: 30, label: 'A-cleanup' }))
    assert.equal(g.stage, 'wall', `Expected stage 'wall', got '${g.stage}'`)

    // ------------------------------------------------------------------
    // B. Memorial wall (read all 13 names) + Notice board
    // ------------------------------------------------------------------
    activeSeg = 'B'
    for (const plaque of WALL_NAMES) {
      const target = { x: plaque.x, y: plaque.y + 8 }
      assert.ok(moveTo(target, { stopDist: 22, maxSeconds: 20, label: `B-wall-${plaque.id}` }))
      const act = ironholdInteraction(g)
      assert.ok(act && act.action === 'readWallName' && act.data?.id === plaque.id)
      g.takeAction(act.action, act.data)
      wallNamesRead.add(plaque.id)
    }
    assert.equal(wallNamesRead.size, 13)
    assert.ok(moveTo(NOTICE_BOARD, { stopDist: 45, maxSeconds: 15, label: 'B-notice' }))
    assert.equal(ironholdInteraction(g)?.name, 'Read the notice')
    assert.ok(moveTo({ x: ILSE_SPOT.x - 10, y: ILSE_SPOT.y + 30 }, { stopDist: 30, maxSeconds: 25, label: 'B-to-ferry' }))
    assert.equal(g.stage, 'ferry')

    // ------------------------------------------------------------------
    // C. Ferry House (Ilse)
    // ------------------------------------------------------------------
    activeSeg = 'C'
    const part1 = ironholdInteraction(g)
    assert.equal(part1?.action, 'ferryIntro')
    g.takeAction(part1.action)
    const part2 = ironholdInteraction(g)
    assert.equal(part2?.action, 'startChains')
    g.takeAction(part2.action)
    assert.equal(g.stage, 'chains')
    assert.equal(g.tideLevel, 0)

    // ------------------------------------------------------------------
    // D1 / D2 / D3. Three chain sites in specified order
    // ------------------------------------------------------------------
    order.forEach((siteId, idx) => {
      const site = CHAIN_SITES.find((c) => c.id === siteId)
      activeSeg = siteId === 'warehouse' ? 'D1' : siteId === 'crane' ? 'D2' : 'D3'

      if (siteId === 'warehouse') {
        assert.ok(moveTo({ x: 820, y: -305 }, { stopDist: 30, maxSeconds: 45, label: 'D1-enter' }))
        assert.ok(g.warehouseWave >= 1)
        cutWarehouseKeys()
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D1-clear-all' }))
        assert.ok(g.warehouseSluiceDone)
        assert.ok(g.tide.inWater(WAREHOUSE_SLUICE.x, WAREHOUSE_SLUICE.y))
        // Shock the flooded yard to cut the warehouse chain
        assert.ok(cutChainWithAttacks(site), 'Failed to shock warehouse anchor')
      } else if (siteId === 'crane') {
        assert.ok(moveTo({ x: 820, y: 360 }, { stopDist: 30, maxSeconds: 45, label: 'D2-enter' }))
        assert.ok(g.craneSpawned||g.cranePhase>=1)
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D2-wave1' }))
        // Both travelling lines must be secured; the gantry defenders lie between pulls.
        for (const w of CRANE_WINCHES) windWinch(w)
        assert.ok(g.craneHookReady)
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D2-wave3' }))
        // Climb east stair onto gantry and strike the crane chain (single-use metal shock)
        assert.ok(moveTo(CRANE_PERCH.stairs[1].to, { stopDist: 32, maxSeconds: 30, label: 'D2-climb-gantry' }))
        assert.ok(moveTo({ x: CRANE_METAL.x - 40, y: CRANE_METAL.y }, { stopDist: 48, maxSeconds: 30, label: 'D2-metal' }))
        let metalTries = 0
        while (!g.craneMetal.used && metalTries < 300) {
          metalTries++
          const inp = { aimX: CRANE_METAL.x, aimY: CRANE_METAL.y }
          if (g.cooldowns.q <= 0 && g.player.mana >= 20) inp.q = true
          else if (g.cooldowns.e <= 0 && g.player.mana >= 25) inp.e = true
          stepFrame(inp, 'D2-metal-strike')
        }
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D2-followup' }))
        assert.ok(cutChainWithAttacks(site), 'Failed to cut crane chain')
      // Trigger wave 1 cleanly if not done, then make sure all waves are cleared
      } else if (siteId === 'east') {
        assert.ok(moveTo({ x: 1520, y: 20 }, { stopDist: 30, maxSeconds: 45, label: 'D3-enter' }))
        assert.ok(g.eastSpawned||g.eastPhase>=1)
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D3-wave1' }))
        assert.ok(g.sergeantDefeatDone)
        // Walk through the loading court, defeat its pickets, and bring
        // the missing crank back to the quay. No stationary timer opens it.
        if(!g.eastCrankTaken){
          assert.ok(moveTo(QUAY_APPROACH,{stopDist:20,maxSeconds:45,label:'D3-store-approach'}))
          assert.ok(moveTo(QUAY_CRANK,{stopDist:32,maxSeconds:45,label:'D3-store-enter'}))
          assert.ok(clearEnemies({maxSeconds:220,label:'D3-store-pickets'}))
          assert.ok(moveTo(QUAY_CRANK,{stopDist:28,maxSeconds:45,label:'D3-crank'}))
          assert.ok(g.eastStoreCleared)
          g.takeAction('takeQuayCrank')
          assert.ok(g.eastCrankTaken)
        }
        assert.ok(moveTo({x:1520,y:20},{stopDist:24,maxSeconds:45,label:'D3-carry-to-shore'}))
        assert.ok(moveTo(GANGPLANK_WINCH,{stopDist:32,maxSeconds:45,label:'D3-fit-crank'}))
        g.takeAction('lowerGangplank')
        assert.equal(g.gangplankDown, true)
        assert.ok(clearEnemies({ maxSeconds: 220, label: 'D3-wave2' }))
        // Board moored ship deck and cut chain
        // Rejoin the actual quay and plank approach after combat can scatter Kael inland.
        if(g.player.perch!==SHIP_DECK.id){
          assert.ok(moveTo({x:1520,y:20},{stopDist:24,maxSeconds:45,label:'D3-return-to-quay'}))
          assert.ok(moveTo(GANGPLANK_WINCH,{stopDist:20,maxSeconds:45,label:'D3-approach-plank'}))
          assert.ok(moveTo(SHIP_DECK.stairs[0],{stopDist:12,maxSeconds:45,label:'D3-plank-foot'}))
        }
        assert.ok(moveTo(SHIP_DECK.stairs[0].to, { stopDist: 20, maxSeconds: 45, label: 'D3-board' }))
        assert.ok(cutChainWithAttacks(site), 'Failed to cut east quay ship chain')
      }

      assert.equal(g.chainsCut.length, idx + 1)
      assert.equal(g.tideLevel, idx + 1)
    })

    assert.equal(g.gateOpen, true)

    // ------------------------------------------------------------------
    // E. Sea-lock chamber & The Lockkeeper (+ Rodbearer & rim Crossbowmen)
    // ------------------------------------------------------------------
    activeSeg = 'E'
    assert.ok(moveTo(LOCK_DOOR, { stopDist: 40, maxSeconds: 60, label: 'E-enter-basin' }))
    if (g.stage !== 'lock') {
      assert.ok(moveTo(LOCK_CENTER, { stopDist: 60, maxSeconds: 30, label: 'E-center' }))
    }
    assert.equal(g.stage, 'lock')
    assert.ok(g.lockkeeperSpawned)
    assert.ok(clearEnemies({ maxSeconds: 180, label: 'E-lockkeeper' }))
    assert.ok(g.lockkeeperDefeated)
    assert.ok(bossPhases.has(1) && bossPhases.has(2) && bossPhases.has(3))
    assert.ok(platformsDropped >= 1)

    assert.ok(moveTo(LOCK_WINCH, { stopDist: 65, maxSeconds: 25, label: 'E-winch' }))
    const winchAct = ironholdInteraction(g)
    assert.equal(winchAct?.action, 'windLock')
    g.takeAction(winchAct.action)
    assert.equal(g.stage, 'run')
    assert.equal(g.tideLevel, 3)

    // ------------------------------------------------------------------
    // F. Flooded return run through the warehouse (three groups and backwash)
    // ------------------------------------------------------------------
    activeSeg = 'F'
    assert.ok(moveTo(WAREHOUSE_SLUICE, { stopDist: 60, maxSeconds: 60, label: 'F-through-warehouse', engageEnemies: false }))
    assert.ok(moveTo(FERRY_STEPS, { stopDist: 80, maxSeconds: 60, label: 'F-return-run', engageEnemies: false }))
    const boardAct = ironholdInteraction(g)
    assert.equal(boardAct?.action, 'boardBoat')
    g.takeAction(boardAct.action)
    assert.equal(g.stage, 'boat')
    recordStage()

    // ------------------------------------------------------------------
    // G. Boat -> Complete
    // ------------------------------------------------------------------
    activeSeg = 'G'
    const finishAct = ironholdInteraction(g)
    assert.equal(finishAct?.action, 'finishBoat')
    assert.equal(finishAct.titleCard, TITLE_CARD)
    g.takeAction(finishAct.action)
    assert.equal(g.stage, 'complete')
    recordStage()

    return {
      seenStages,
      segmentTimes,
      totalTime,
      recoverTeleports,
      respawns,
      bossPhases: [...bossPhases].sort(),
      platformsDropped,
      craneMetalUsed,
      sergeantParried,
      conductNoticed,
      wallNamesRead: wallNamesRead.size,
      badEnemySpawns,
      trappedPlayerFrames,
      stuckReports,
    }
  }

  return { runFullPlaythrough }
}

// ---------------------------------------------------------------------------
// 1. Static reachability audit across all tide levels (0..3)
// ---------------------------------------------------------------------------

test('reachability: player can reach every landmark and objective at every tide level (0..3)', () => {
  for (let tide = 0; tide <= 3; tide++) {
    const gateOpen = tide === 3
    const openTasks = { tollBarrierOpen: true, gangplankDown: true, customsPhase:4, customsBridge:true }
    const start = { x: CHECKPOINTS.causeway[0], y: CHECKPOINTS.causeway[1] }

    const requiredTargets = [
      ['tollWinchN', TOLL_WINCHES[0]],
      ['tollWinchS', TOLL_WINCHES[1]],
      ['tollStair', TOLL_PERCH.stairs[0]],
      ['checkpoint:wall', { x: CHECKPOINTS.wall[0], y: CHECKPOINTS.wall[1] }],
      ['checkpoint:ferry', { x: CHECKPOINTS.ferry[0], y: CHECKPOINTS.ferry[1] }],
      ['checkpoint:chains', { x: CHECKPOINTS.chains[0], y: CHECKPOINTS.chains[1] }],
      ['ilse', ILSE_SPOT],
      ['notice', NOTICE_BOARD],
      ['candleSeller', CANDLE_SELLER],
      ['ferrySteps', FERRY_STEPS],
      ['warehouseSluice', WAREHOUSE_SLUICE],
      ['warehouseLoftStair', WAREHOUSE_LOFT.stairs[0]],
      ['warehouseLoft', { x: 806, y: -499 }],
      ['craneWinchW', CRANE_WINCHES[0]],
      ['craneWinchE', CRANE_WINCHES[1]],
      ['craneStairW', CRANE_PERCH.stairs[0]],
      ['craneStairE', CRANE_PERCH.stairs[1]],
      ['gangplankWinch', GANGPLANK_WINCH],
      ['shipDeck', { x: 1829, y: 332 }],
      ...WALL_NAMES.map((w) => [`wall:${w.id}`, { x: w.x, y: w.y }]),
      ...CHAIN_SITES.map((c) => [`chain:${c.id}`, { x: c.x, y: c.y }]),
      ['craneBase', CRANE_BASE],
      ['lockDoor', LOCK_DOOR],
    ]
    if (gateOpen) {
      requiredTargets.push(
        ['checkpoint:lock', { x: CHECKPOINTS.lock[0], y: CHECKPOINTS.lock[1] }],
        ['checkpoint:run', { x: CHECKPOINTS.run[0], y: CHECKPOINTS.run[1] }],
        ['lockCenter', LOCK_CENTER],
        ['lockWinch', LOCK_WINCH],
      )
    }

    for (const [name, target] of requiredTargets) {
      const path = findPath(start, target, gateOpen, openTasks, 6)
      assert.ok(path, `Unreachable '${name}' (${target.x},${target.y}) at tide=${tide}`)
    }

    // Closed toll barrier blocks crossing east from causeway start
    const blockedPath = findPath(start, { x: -1000, y: 0 }, gateOpen, { tollBarrierOpen: false, gangplankDown: false }, 4)
    assert.equal(blockedPath, null, 'Toll barrier should block crossing before winches are wound')

    // Raised gangplank blocks boarding moored ship
    const shipBlocked = findPath(
      { x: 1696, y: 168 },
      CHAIN_SITES[2],
      gateOpen,
      { tollBarrierOpen: true, gangplankDown: false },
      4,
    )
    assert.equal(shipBlocked, null, 'East ship chain should be unreachable while gangplank is up')

    for (const [stage, [cx, cy]] of Object.entries(CHECKPOINTS)) {
      if ((stage === 'lock' || stage === 'run') && !gateOpen) continue
      assert.equal(ironholdBlocked(cx, cy, gateOpen, openTasks), false, `Checkpoint '${stage}' blocked`)
    }
  }
})

// ---------------------------------------------------------------------------
// 2. Full end-to-end playthroughs for ALL SIX chain orders
// ---------------------------------------------------------------------------

for (const order of ALL_ORDERS) {
  test(`Chapter 3 full playthrough (${order.join(' -> ')}) reaches complete with zero soft-locks`, () => {
    const g = new IronholdGame('causeway')
    const bot = createBotDriver(g)
    const res = bot.runFullPlaythrough(order)

    assert.deepEqual(res.seenStages, IRONHOLD_STAGES)
    assert.equal(res.recoverTeleports, 0, `Bot needed recovery teleports: ${JSON.stringify(res.stuckReports)}`)
    assert.equal(
      res.badEnemySpawns.length,
      0,
      `Bad enemy spawns: ${JSON.stringify(res.badEnemySpawns)}`,
    )
    assert.equal(
      res.trappedPlayerFrames.length,
      0,
      `Kael entered blocked terrain: ${JSON.stringify(res.trappedPlayerFrames.slice(0, 5))}`,
    )

    if (order[0] === 'warehouse' && order[1] === 'crane') {
      console.log('\n=== Chapter 3 Simulated Pure-Play Timing (warehouse -> crane -> east) ===')
      console.log('Seg | Sim (s) | Sim (min) | Doc Target (s) | Doc Target (min)')
      console.log('----|---------|-----------|----------------|------------------')
      let sumSim = 0
      let sumDoc = 0
      for (const seg of ['A', 'B', 'C', 'D1', 'D2', 'D3', 'E', 'F', 'G']) {
        const sim = res.segmentTimes[seg]
        const doc = DOC_TARGETS_S[seg]
        sumSim += sim
        sumDoc += doc
        console.log(
          `${seg.padEnd(3)} | ${sim.toFixed(1).padStart(7)} | ${(sim / 60).toFixed(2).padStart(9)} | ${String(doc).padStart(14)} | ${(doc / 60).toFixed(2).padStart(16)}`,
        )
      }
      console.log(
        `TOT | ${sumSim.toFixed(1).padStart(7)} | ${(sumSim / 60).toFixed(2).padStart(9)} | ${String(sumDoc).padStart(14)} | ${(sumDoc / 60).toFixed(2).padStart(16)}`,
      )
      console.log(
        `extras: respawns=${res.respawns} craneMetal=${res.craneMetalUsed} platDrops=${res.platformsDropped} conductNoticed=${res.conductNoticed} waves=(wh:${g.warehouseWave}, cr:${g.cranePhase}, ea:${g.eastPhase})\n`,
      )
    } else {
      console.log(
        `[ch3 ${order.join('->')}] total=${res.totalTime.toFixed(1)}s respawns=${res.respawns} teleports=${res.recoverTeleports} platDrops=${res.platformsDropped}`,
      )
    }
  })
}

// ---------------------------------------------------------------------------
// 3. Save / restore at every checkpoint resumes cleanly
// ---------------------------------------------------------------------------

test('checkpoint save/restore resumes cleanly at every stage, task set, and chain subset', () => {
  const cases = [
    { stage: 'causeway', chains: [], tasks: { tollWinches: ['toll-north'] } },
    { stage: 'causeway', chains: [], tasks: { tollWinches: ['toll-north', 'toll-south'] } },
    { stage: 'wall', chains: [], tasks: {} },
    { stage: 'ferry', chains: [], tasks: {} },
    { stage: 'chains', chains: [], tasks: { warehouseSluice: true } },
    { stage: 'chains', chains: ['warehouse'], tasks: { craneWinches: ['crane-west'] } },
    { stage: 'chains', chains: ['crane'], tasks: { gangplankDown: true } },
    { stage: 'chains', chains: ['east'], tasks: {} },
    { stage: 'chains', chains: ['warehouse', 'crane'], tasks: {} },
    { stage: 'chains', chains: ['warehouse', 'crane', 'east'], tasks: {} },
    { stage: 'lock', chains: ['warehouse', 'crane', 'east'], tasks: {} },
    { stage: 'run', chains: ['warehouse', 'crane', 'east'], tasks: {} },
    { stage: 'boat', chains: ['warehouse', 'crane', 'east'], tasks: {} },
    { stage: 'complete', chains: ['warehouse', 'crane', 'east'], tasks: {} },
  ]

  for (const c of cases) {
    const src = new IronholdGame(c.stage, c.chains, { tasks: c.tasks })
    const payload = JSON.parse(
      JSON.stringify({
        area: 'ironhold',
        ironholdStage: src.savedStage,
        chainsCut: [...src.chainsCut],
        ironholdTasks: src.savedTasks,
        x: src.player.x,
        y: src.player.y,
        woodsStage: 'complete',
        encounter: !!src.enemies.length,
      }),
    )
    const dst = new IronholdGame(payload.ironholdStage, payload.chainsCut, {
      woodsStage: payload.woodsStage,
      tasks: payload.ironholdTasks,
    })
    assert.equal(dst.stage, c.stage)
    assert.deepEqual(dst.chainsCut, c.chains)
    assert.equal(dst.tideLevel, c.chains.length)
    assert.deepEqual(dst.savedTasks, src.savedTasks)
    if (c.stage !== 'boat') {
      assert.equal(ironholdBlocked(dst.player.x, dst.player.y, dst.gateOpen, dst.taskState), false)
    }
    const [label, target] = ironholdObjective(dst)
    assert.ok(typeof label === 'string' && label.length > 0)
    if (target && c.stage !== 'boat' && c.stage !== 'complete') {
      assert.ok(findPath(dst.player, target, dst.gateOpen, dst.taskState, 6))
    }
  }
})

// ---------------------------------------------------------------------------
// 4. Mid-run respawn & regression checks
// ---------------------------------------------------------------------------

test('dying during Lockkeeper phase 2 restores lock checkpoint and allows clean rematch', () => {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  g.player.x = 2262
  g.player.y = 0
  g.step(DT, {})
  assert.equal(g.lockkeeperSpawned, true)
  const boss = g.enemies.find((e) => e.lockkeeper)
  assert.ok(boss)
  assert.ok(g.enemies.some((e) => e.rodbearer), 'Phase 1 includes Rodbearer on walkway')

  g._hitEnemy(boss, 6, 0, { x: 1, y: 0 }, [], { lightning: true })
  assert.equal(boss.phase, 2)
  assert.equal(g.chamberFlooded, true)
  assert.equal(g.enemies.filter((e) => e.crossbowman).length, 2, 'Phase 2 adds 2 Crossbowmen on basin rim')

  g.player.hp = 1
  g._hurtPlayer(50, [])
  g.step(DT, {})
  assert.equal(g.stage, 'lock')
  assert.equal(g.lockkeeperSpawned, false)
  assert.equal(g.chamberFlooded, false)
  assert.equal(g.tide.inWater(LOCK_CENTER.x, LOCK_CENTER.y), false)
  assert.equal(g.lockPlatforms.every((p) => !p.dropped), true)
})

test('tide level 3 flooded return run spawns three groups including Tarshield, loft Crossbowmen, and Hookman', () => {
  const g = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  assert.equal(g.tideLevel, 3)
  assert.equal(g.enemies.length, 14)
  assert.equal(g.enemies.filter((e) => e.tarshield).length, 1)
  assert.equal(g.enemies.filter((e) => e.crossbowman).length, 2)
  assert.equal(g.enemies.filter((e) => e.hookman).length, 1)
  for (const e of g.enemies) {
    assert.equal(ironholdBlocked(e.x, e.y, g.gateOpen, g.taskState), false, `Run enemy blocked at (${e.x},${e.y})`)
    assert.equal(canReachDryGround(g, e), true)
  }
})

test('LOCK_DOOR objective sits near BASIN_DOOR entrance center', () => {
  const doorMid = basinPoint(0, (BASIN_DOOR.v0 + BASIN_DOOR.v1) / 2)
  assert.ok(isoDist(LOCK_DOOR, doorMid) < 32)
  assert.equal(inBasinApproach(LOCK_DOOR.x, LOCK_DOOR.y, true), true)
})

test('chains cannot be cut before speaking to Ilse in ferry stage', () => {
  const g = new IronholdGame('ferry')
  for (const c of CHAIN_SITES) {
    g.player.x = c.x
    g.player.y = c.y
    g.step(DT, { q: true, aimX: c.x, aimY: c.y })
    g.step(DT, {})
    g.cooldowns.q = 0
    g.player.mana = 100
  }
  assert.equal(g.chainsCut.length, 0)
})

function collectAllHarborWaves() {
  const out = []
  const record = (site, waveLabel, game) => {
    for (const e of game.enemies) {
      out.push({
        site,
        wave: waveLabel,
        x: e.x,
        y: e.y,
        perch: e.perch ?? null,
        role: e.lockkeeper
          ? 'lockkeeper'
          : e.sergeant
            ? 'sergeant'
            : e.tarshield
              ? 'tarshield'
              : e.rodbearer
                ? 'rodbearer'
                : e.crossbowman
                  ? 'crossbowman'
                  : e.hookman
                    ? 'hookman'
                    : e.netter
                      ? 'netter'
                      : 'loyalist',
        game,
      })
    }
  }

  // Warehouse: three distinct authored groups.
  {
    const g=new IronholdGame('chains',[])
    Object.assign(g.player,{x:820,y:-305})
    g.step(DT,{})
    record('warehouse','inlet',g)
    g.enemies.length=0
    g.warehouseLatches=['inlet']
    Object.assign(g.player,{x:745,y:-390})
    g.step(DT,{})
    assert.equal(g.warehouseWave,2)
    record('warehouse','loft',g)
    g.enemies.length=0
    g.warehouseLatches=['inlet','loft']
    g.warehouseSluiceDone=true
    Object.assign(g.player,{x:820,y:-305,perch:null})
    g.step(DT,{})
    assert.equal(g.warehouseWave,3)
    record('warehouse','yard',g)
  }

  // Crane: three authored groups; the two hauling actions gate the latter two.
  {
    const g=new IronholdGame('chains',[])
    Object.assign(g.player,{x:820,y:360})
    g.step(DT,{})
    record('crane','approach',g)
    g.enemies.length=0
    g.step(DT,{})
    assert.equal(g.cranePhase,1)
    assert.equal(g.enemies.length,0)
    g.craneWinchesDone=['crane-west']
    g.step(DT,{})
    record('crane','gantry',g)
    g.enemies.length=0
    g.step(DT,{})
    assert.equal(g.cranePhase,2)
    assert.equal(g.enemies.length,0)
    g.craneWinchesDone=['crane-west','crane-east']
    g.step(DT,{})
    record('crane','hook',g)
    g.enemies.length=0
    g.step(DT,{})
    assert.equal(g.cranePhase,3)
    assert.equal(g.enemies.length,0)
  }

  // East quay: three fixed groups with persisted clearance.
  {
    const g=new IronholdGame('chains',[])
    Object.assign(g.player,{x:1520,y:20})
    g.step(DT,{})
    record('east','shore',g)
    g.enemies.length=0
    g.step(DT,{})
    assert.equal(g.eastPhase,1)
    g.gangplankDown=true
    g.step(DT,{})
    record('east','deck',g)
    g.enemies.length=0
    g.step(DT,{})
    record('east','landing',g)
    g.enemies.length=0
    g.step(DT,{})
    assert.equal(g.eastPhase,3)
    assert.equal(g.enemies.length,0)
  }

  return out
}

test('warehouse wave 1 loyalist spawns clear of crate hitbox', () => {
  const spawns = collectAllHarborWaves()
  assert.ok(spawns.length > 0)
  for (const s of spawns) {
    assert.equal(
      ironholdBlocked(s.x, s.y, s.game.gateOpen, s.game.taskState),
      false,
      `${s.site} ${s.wave} ${s.role} at (${s.x}, ${s.y}) spawned in blocked terrain`,
    )
    assert.equal(
      s.game.canStand(s.x, s.y, 6),
      true,
      `${s.site} ${s.wave} ${s.role} at (${s.x}, ${s.y}) overlaps obstacle hitbox`,
    )
  }
})

test('warehouse wave 2 waits until wave 1 is defeated instead of checking y < -160', () => {
  const g = new IronholdGame('chains', [])
  g.player.x = 820
  g.player.y = -305
  g.step(DT, {})
  assert.equal(g.warehouseWave, 1)
  for (const e of g.enemies) e.y = -150
  g.step(DT, {})
  assert.equal(g.warehouseWave, 1, 'wave 2 spawned while wave 1 enemies are still alive')
  g.enemies.length = 0
  g.step(DT, {})
  assert.equal(g.warehousePhase,1)
  assert.equal(g.warehouseWave,1,'No loft reinforcements without the inlet key')
  g.warehouseLatches=['inlet']
  Object.assign(g.player,{x:745,y:-390})
  g.step(DT,{})
  assert.equal(g.warehouseWave,2,'Loft defenders appear when Kael approaches after releasing the inlet')
})

test('restoring after the crane metal is spent does not spawn a new group at the chains checkpoint', () => {
  const g = new IronholdGame('chains', [])
  g.craneMetal.used = true
  g.checkpoint()
  g.step(DT, {})
  assert.equal(g.enemies.length, 0, 'crane followup wave spawned while Kael is at checkpoint (540,0)')
})

test('Lockkeeper single heavy hit from phase 1 clamps into phase 2 with flood and dialogue', () => {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  g.player.x = 2262
  g.player.y = 0
  g.step(DT, {})
  const boss = g.enemies.find((e) => e.lockkeeper)
  assert.ok(boss)
  assert.equal(boss.phase, 1)

  const events = []
  g._hitEnemy(boss, 20, 0, { x: 1, y: 0 }, events, { lightning: true })
  assert.equal(boss.phase, 2)
  assert.equal(boss.hp, 9)
  assert.equal(g.chamberFlooded, true)
  assert.ok(boss.onPlatform, 'Lockkeeper climbs a platform in phase 2')
  assert.equal(g.lockkeeperDefeated, false)
  assert.equal(g.enemies.filter((e) => e.crossbowman).length, 2, 'Phase 2 adds 2 Crossbowmen on basin rim')
  assert.ok(events.some((e) => e.type === 'lockPhase' && e.phase === 2))
  assert.ok(events.some((e) => e.type === 'dialogue' && e.lines.some(([, line]) => line.includes('Open the sluice'))))
})

test('no enemy in any wave at any site spawns inside an obstacle or on an unreachable perch', () => {
  const all = [...collectAllHarborWaves()]
  const pushAll = (site, wave, game) => {
    for (const e of game.enemies) {
      all.push({ site, wave, x: e.x, y: e.y, perch: e.perch ?? null, role: e.lockkeeper ? 'lockkeeper' : e.crossbowman ? 'crossbowman' : e.rodbearer ? 'rodbearer' : e.tarshield ? 'tarshield' : e.hookman ? 'hookman' : e.netter ? 'netter' : e.sergeant ? 'sergeant' : 'loyalist', game })
    }
  }

  // Causeway: patrol 1, patrol 2, toll post
  {
    const g = new IronholdGame('causeway')
    for (const [label, px] of [
      ['patrol1', -1800],
      ['patrol2', -1500],
      ['toll', -1330],
    ]) {
      g.enemies.length = 0
      g.player.x = px
      g.player.y = 0
      g.step(DT, {})
      assert.ok(g.enemies.length > 0, `Causeway ${label} spawned no enemies`)
      pushAll('causeway', label, g)
    }
  }

  // Lockkeeper phase 1 & phase 2
  {
    const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
    g.player.x = 2262
    g.player.y = 0
    g.step(DT, {})
    assert.ok(g.enemies.length > 0)
    pushAll('lock', 'phase1', g)

    const boss = g.enemies.find((e) => e.lockkeeper)
    g._hitEnemy(boss, 6, 0, { x: 1, y: 0 }, [], { lightning: true })
    assert.equal(boss.phase, 2)
    pushAll('lock', 'phase2', g)
  }

  // Flooded return run (4 groups)
  {
    const g = new IronholdGame('run', ['warehouse', 'crane', 'east'])
    assert.equal(g.enemies.length, 14)
    pushAll('run', 'flooded', g)
  }

  // Verify every enemy across every site & wave is clear of obstacles and on a reachable perch
  for (const s of all) {
    assert.equal(
      ironholdBlocked(s.x, s.y, s.game.gateOpen, s.game.taskState),
      false,
      `${s.site} ${s.wave} ${s.role} at (${s.x}, ${s.y}) is blocked`,
    )
    assert.equal(
      s.game.canStand(s.x, s.y, 6),
      true,
      `${s.site} ${s.wave} ${s.role} at (${s.x}, ${s.y}) overlaps obstacle hitbox`,
    )
    if (s.perch) {
      const perch = s.game.perches.find((pr) => pr.id === s.perch)
      assert.ok(perch, `${s.site} ${s.wave} ${s.role} references unknown perch '${s.perch}'`)
      assert.ok(perch.stairs.length > 0, `Perch '${s.perch}' has no stairs`)
      const start =
        s.site === 'causeway'
          ? { x: CHECKPOINTS.causeway[0], y: CHECKPOINTS.causeway[1] }
          : s.site === 'lock'
            ? { x: CHECKPOINTS.lock[0], y: CHECKPOINTS.lock[1] }
            : { x: CHECKPOINTS.chains[0], y: CHECKPOINTS.chains[1] }
      const tasksForReach =
        s.perch === 'east-ship'
          ? { ...s.game.taskState, gangplankDown: true }
          : s.game.taskState
      const reachableStair = perch.stairs.some((st) =>
        findPath(start, { x: st.x, y: st.y }, s.game.gateOpen, tasksForReach, 6),
      )
      assert.ok(
        reachableStair,
        `Perch '${s.perch}' for ${s.site} ${s.wave} ${s.role} has no reachable stair from ${s.site} entry`,
      )
      const inBounds = findPath(
        { x: perch.stairs[0].x, y: perch.stairs[0].y },
        { x: s.x, y: s.y },
        s.game.gateOpen,
        tasksForReach,
        4,
      )
      assert.ok(
        inBounds,
        `${s.site} ${s.wave} ${s.role} at (${s.x}, ${s.y}) on perch '${s.perch}' is not reachable from its stair`,
      )
    }
  }
})
