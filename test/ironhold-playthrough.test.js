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
  ILSE_SPOT,
  NOTICE_BOARD,
  CANDLE_SELLER,
  FERRY_STEPS,
  BOAT_SPOT,
  LOCK_DOOR,
  LOCK_CENTER,
  LOCK_WINCH,
  TITLE_CARD,
  IRONHOLD_OBSTACLES,
  ironholdBlocked,
  ironholdInteraction,
  ironholdObjective,
  inBasin,
  inBasinApproach,
  BASIN_DOOR,
  basinPoint,
} from '../src/ironhold.js'

const DT = 1 / 60
const ISO = 1.55
const isoDist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * ISO)

// Grid BFS bounds covering all of Ironhold west -> east.
const GRID_STEP = 12
const GRID_MIN_X = -1240
const GRID_MAX_X = 2420
const GRID_MIN_Y = -475
const GRID_MAX_Y = 475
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

function cellWalkable(x, y, gateOpen, r = 6) {
  if (ironholdBlocked(x, y, gateOpen)) return false
  return !(
    ironholdBlocked(x + r, y, gateOpen) ||
    ironholdBlocked(x - r, y, gateOpen) ||
    ironholdBlocked(x, y + r, gateOpen) ||
    ironholdBlocked(x, y - r, gateOpen)
  )
}

const navCache = new Map()
function getNavGrid(gateOpen) {
  const key = gateOpen ? 'open' : 'closed'
  if (navCache.has(key)) return navCache.get(key)
  const grid = new Uint8Array(GRID_COLS * GRID_ROWS)
  for (let cy = 0; cy < GRID_ROWS; cy++) {
    for (let cx = 0; cx < GRID_COLS; cx++) {
      const w = toWorld(cx, cy)
      grid[cy * GRID_COLS + cx] = cellWalkable(w.x, w.y, gateOpen, 6) ? 1 : 0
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

function findPath(start, goal, gateOpen, goalMaxRadiusCells = 12) {
  const grid = getNavGrid(gateOpen)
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
      // Prevent diagonal corner clipping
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

// Compute connected component from a seed point, for checking if an enemy can escape a region.
function canReachDryGround(g, start, radius = 6) {
  if (!g.tide || !g.tide.inWater(start.x, start.y)) return true
  const grid = getNavGrid(g.gateOpen)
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
    if (!g.tide.inWater(w.x, w.y) && !ironholdBlocked(w.x, w.y, g.gateOpen)) {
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

// All 6 permutations of the three chain sites.
const ALL_ORDERS = [
  ['warehouse', 'crane', 'east'],
  ['warehouse', 'east', 'crane'],
  ['crane', 'warehouse', 'east'],
  ['crane', 'east', 'warehouse'],
  ['east', 'warehouse', 'crane'],
  ['east', 'crane', 'warehouse'],
]

// Doc "Alur" table targets (in game seconds) for "Main" (pure play, no dialogue).
const DOC_TARGETS_S = {
  A: 2 * 60, // 120s causeway
  B: 0.5 * 60, // 30s memorial wall
  C: 0.5 * 60, // 30s ferry house
  D1: 2 * 60, // 120s warehouse
  D2: 2.5 * 60, // 150s crane yard
  D3: 2 * 60, // 120s east quay
  E: 4 * 60, // 240s sea-lock boss
  F: 2 * 60, // 120s return run
  G: 0, // 0s boat (dialogue only)
}

function createBotDriver(g) {
  const seenStages = [g.stage]
  const segmentTimes = { A: 0, B: 0, C: 0, D1: 0, D2: 0, D3: 0, E: 0, F: 0, G: 0 }
  let activeSeg = 'A'
  let totalTime = 0
  let recoverTeleports = 0
  let respawns = 0
  let bossPhases = new Set()
  let platformsDropped = 0
  let craneMetalUsed = false
  let sergeantParried = false
  let conductNoticed = false
  let wallNamesRead = new Set()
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
            : e.hookman
              ? 'hookman'
              : e.netter
                ? 'netter'
                : 'loyalist'
        const blocked = ironholdBlocked(e.x, e.y, g.gateOpen)
        const standable = g.canStand(e.x, e.y, 6)
        const inWater = g.tide ? g.tide.inWater(e.x, e.y) : false
        if (blocked || !standable) {
          badEnemySpawns.push({
            stage: g.stage,
            tide: g.tideLevel,
            role,
            x: e.x,
            y: e.y,
            blocked,
            standable,
            inWater,
          })
        }
      }
      if (e.lockkeeper) bossPhases.add(e.phase)
    }
  }

  function steerToward(goal, stopDist = 20) {
    const d = isoDist(g.player, goal)
    if (d <= stopDist) return { x: 0, y: 0, arrived: true }

    const gk = `${Math.round(goal.x / 16)},${Math.round(goal.y / 16)},${g.gateOpen ? 1 : 0}`
    if (!currentPath || pathGoalKey !== gk || pathAge > 0.75) {
      currentPath = findPath(g.player, goal, g.gateOpen)
      pathGoalKey = gk
      pathAge = 0
    }
    if (!currentPath || currentPath.length === 0) {
      // Fallback straight vector if goal itself is slightly off-grid
      const dx = goal.x - g.player.x
      const dy = goal.y - g.player.y
      const len = Math.hypot(dx, dy) || 1
      return { x: dx / len, y: dy / len, arrived: false }
    }
    while (currentPath.length > 1 && Math.hypot(currentPath[0].x - g.player.x, currentPath[0].y - g.player.y) < 16) {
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
    if (stallTimer >= 2.0) {
      recoverTeleports++
      stuckReports.push({
        label,
        stage: g.stage,
        from: { x: Math.round(g.player.x), y: Math.round(g.player.y) },
        goal: { x: Math.round(goal.x), y: Math.round(goal.y) },
      })
      const grid = getNavGrid(g.gateOpen)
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

    if (g.stage !== 'boat' && ironholdBlocked(g.player.x, g.player.y, g.gateOpen)) {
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

  function moveTo(goal, { stopDist = 24, maxSeconds = 40, label = activeSeg, engageEnemies = true } = {}) {
    let t = 0
    stallTimer = 0
    lastProgressPos = { x: g.player.x, y: g.player.y }
    currentPath = null
    while (t < maxSeconds) {
      t += DT
      if (engageEnemies && g.enemies.length > 0 && g.stage !== 'run') {
        clearEnemies({ maxSeconds: 40, label })
        continue
      }
      const st = steerToward(goal, stopDist)
      if (st.arrived) return true
      const inp = { x: st.x, y: st.y }
      if (g.player.netted > 0 && g.cooldowns.space <= 0) inp.space = true
      if (g.stage === 'run' && g.enemies.length > 0) {
        // On the return run, toss lightning opportunistically while moving back
        const nearE = g.enemies.find((e) => isoDist(g.player, e) < 220)
        if (nearE) {
          if (g.cooldowns.e <= 0 && g.player.mana >= 25 && eCooldownTry <= 0) {
            inp.e = true
            eCooldownTry = 0.2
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
    return false
  }

  function clearEnemies({ maxSeconds = 60, label = activeSeg, targetPredicate = null } = {}) {
    let t = 0
    stallTimer = 0
    lastProgressPos = { x: g.player.x, y: g.player.y }
    while (t < maxSeconds) {
      t += DT
      const candidates = targetPredicate ? g.enemies.filter(targetPredicate) : g.enemies
      if (candidates.length === 0) return true

      // Pick nearest enemy (prioritize Lockkeeper boss in lock stage)
      const target = candidates.reduce((a, b) => {
        if (a.lockkeeper && a.phase === 2 && a.onPlatform) return a
        if (b.lockkeeper && b.phase === 2 && b.onPlatform) return b
        return isoDist(g.player, a) < isoDist(g.player, b) ? a : b
      })

      const dist = isoDist(g.player, target)
      const inp = { aimX: target.x, aimY: target.y }

      // Break nets immediately with dash
      if (g.player.netted > 0 && g.cooldowns.space <= 0) {
        inp.space = true
      }

      // Special Lockkeeper phase 2: drop his platform with Q or E!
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
        if (pd <= 230 && g.cooldowns.e <= 0 && g.player.mana >= 25) {
          inp.e = true
        } else if (pd <= 165 && g.cooldowns.q <= 0 && g.player.mana >= 20) {
          inp.q = true
        }
        stepFrame(inp, `${label}:platform`)
        continue
      }

      // Parry hookman windup or spin windup if healthy
      if (target.windup > 0 && target.windup < 0.25 && dist < 130 && !target.sergeant) {
        inp.guard = true
      }

      // Use lightning aggressively (especially vs Sergeant, Lockkeeper, and water clusters)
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

      if (dist > 56) {
        const st = steerToward(target, 42)
        inp.x = st.x
        inp.y = st.y
      } else {
        // Against Guard Sergeant: avoid spamming frontal 3rd combo hit unless testing it; use lightning or flank
        if (target.sergeant && target.highGuard) {
          // Strafe around Sergeant while waiting for lightning cooldown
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
      }

      // Defensive retreat if HP drops low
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
    return false
  }

  function cutChainWithAttacks(site) {
    let t = 0
    while (!g.chainsCut.includes(site.id) && t < 20) {
      t += DT
      if (g.enemies.length > 0) {
        clearEnemies({ maxSeconds: 40, label: activeSeg })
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
    // A. Causeway
    // ------------------------------------------------------------------
    activeSeg = 'A'
    assert.equal(g.stage, 'causeway')
    const reachedWall = moveTo({ x: -315, y: 0 }, { stopDist: 20, maxSeconds: 45, label: 'A-causeway' })
    assert.ok(reachedWall, `Failed to cross causeway in order ${order.join('->')}`)
    // Finish any lingering causeway enemies
    assert.ok(clearEnemies({ maxSeconds: 30, label: 'A-cleanup' }))
    assert.equal(g.stage, 'wall', `Expected stage 'wall', got '${g.stage}'`)

    // ------------------------------------------------------------------
    // B. Memorial wall (read all 13 names) + Notice board
    // ------------------------------------------------------------------
    activeSeg = 'B'
    for (const plaque of WALL_NAMES) {
      const target = { x: plaque.x, y: plaque.y + 8 }
      assert.ok(
        moveTo(target, { stopDist: 22, maxSeconds: 20, label: `B-wall-${plaque.id}` }),
        `Could not walk to wall name ${plaque.id}`,
      )
      const act = ironholdInteraction(g)
      assert.ok(
        act && act.action === 'readWallName' && act.data?.id === plaque.id,
        `At plaque ${plaque.id} (${Math.round(g.player.x)},${Math.round(g.player.y)}), got interaction: ${JSON.stringify(act)}`,
      )
      g.takeAction(act.action, act.data)
      wallNamesRead.add(plaque.id)
    }
    assert.equal(wallNamesRead.size, 13, 'All 13 memorial wall names read')

    // Optional notice board check
    assert.ok(moveTo(NOTICE_BOARD, { stopDist: 45, maxSeconds: 15, label: 'B-notice' }))
    const noticeAct = ironholdInteraction(g)
    assert.equal(noticeAct?.name, 'Read the notice')

    // Walk toward ferry house
    assert.ok(moveTo({ x: ILSE_SPOT.x - 10, y: ILSE_SPOT.y + 30 }, { stopDist: 30, maxSeconds: 25, label: 'B-to-ferry' }))
    assert.equal(g.stage, 'ferry')

    // ------------------------------------------------------------------
    // C. Ferry House (Ilse)
    // ------------------------------------------------------------------
    activeSeg = 'C'
    const part1 = ironholdInteraction(g)
    assert.ok(part1 && part1.action === 'ferryIntro', `Expected ferryIntro, got ${JSON.stringify(part1)}`)
    g.takeAction(part1.action)
    const part2 = ironholdInteraction(g)
    assert.ok(part2 && part2.action === 'startChains', `Expected startChains, got ${JSON.stringify(part2)}`)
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
        // Trigger wave 1
        assert.ok(moveTo({ x: 760, y: -320 }, { stopDist: 30, maxSeconds: 30, label: 'D1-enter' }))
        assert.ok(g.warehouseWave >= 1, 'Warehouse wave 1 triggered')
        assert.ok(clearEnemies({ maxSeconds: 45, label: 'D1-wave1' }))
        // Step a frame so wave 2 triggers
        stepFrame({}, 'D1-wave2-trigger')
        assert.equal(g.warehouseWave, 2, 'Warehouse wave 2 triggered')
        assert.ok(clearEnemies({ maxSeconds: 45, label: 'D1-wave2' }))
      } else if (siteId === 'crane') {
        // Enter crane yard and trigger spawn
        assert.ok(moveTo({ x: 790, y: 270 }, { stopDist: 30, maxSeconds: 30, label: 'D2-enter' }))
        assert.ok(g.craneSpawned, 'Crane yard encounter triggered')
        // Strike near the crane metal with Q/E to test single-use metal shock + followup wave
        if (!g.craneMetal.used) {
          assert.ok(moveTo({ x: CRANE_METAL.x - 40, y: CRANE_METAL.y }, { stopDist: 45, maxSeconds: 20, label: 'D2-metal', engageEnemies: false }))
          let metalTries = 0
          while (!g.craneMetal.used && metalTries < 300) {
            metalTries++
            const inp = { aimX: CRANE_METAL.x, aimY: CRANE_METAL.y }
            if (g.cooldowns.q <= 0 && g.player.mana >= 20) inp.q = true
            else if (g.cooldowns.e <= 0 && g.player.mana >= 25) inp.e = true
            stepFrame(inp, 'D2-metal-strike')
          }
        }
        assert.ok(clearEnemies({ maxSeconds: 60, label: 'D2-clear' }))
      } else if (siteId === 'east') {
        // Trigger East quay Guard Sergeant + 3 loyalists
        assert.ok(moveTo({ x: 1180, y: 0 }, { stopDist: 30, maxSeconds: 35, label: 'D3-enter' }))
        assert.ok(g.eastSpawned, 'East quay Sergeant encounter triggered')
        assert.ok(clearEnemies({ maxSeconds: 60, label: 'D3-clear' }))
        assert.ok(g.sergeantDefeatDone, 'Guard Sergeant defeated and dialogue triggered')
      }

      // Cut the chain with real attack/Q inputs
      assert.ok(cutChainWithAttacks(site), `Failed to cut chain '${siteId}' in order ${order.join('->')}`)
      assert.equal(g.chainsCut.length, idx + 1)
      assert.equal(g.tideLevel, idx + 1, `Tide level should equal ${idx + 1} after cutting ${siteId}`)
    })

    assert.equal(g.gateOpen, true, 'Sea-lock gate opens after 3rd chain')

    // ------------------------------------------------------------------
    // E. Sea-lock chamber & The Lockkeeper
    // ------------------------------------------------------------------
    activeSeg = 'E'
    // Walk to the basin entrance (LOCK_DOOR / basin center) so stage becomes 'lock'
    assert.ok(
      moveTo({ x: 1700, y: -40 }, { stopDist: 40, maxSeconds: 45, label: 'E-enter-basin' }),
      `Could not reach sea-lock basin in order ${order.join('->')}`,
    )
    if (g.stage !== 'lock') {
      assert.ok(moveTo(LOCK_CENTER, { stopDist: 60, maxSeconds: 30, label: 'E-center' }))
    }
    assert.equal(g.stage, 'lock', `Expected stage 'lock', got '${g.stage}'`)
    assert.ok(g.lockkeeperSpawned, 'Lockkeeper fight spawned')
    assert.ok(clearEnemies({ maxSeconds: 120, label: 'E-lockkeeper' }), 'Failed to beat Lockkeeper + netters')
    assert.ok(g.lockkeeperDefeated, 'Lockkeeper defeated')
    assert.ok(bossPhases.has(1), 'Lockkeeper phase 1 visited')
    assert.ok(bossPhases.has(2), 'Lockkeeper phase 2 visited')
    assert.ok(bossPhases.has(3), 'Lockkeeper phase 3 visited')
    assert.ok(platformsDropped >= 1, 'Dropped at least one platform in phase 2 with Q/E')

    // Walk to lock winch and wind open
    assert.ok(moveTo(LOCK_WINCH, { stopDist: 65, maxSeconds: 25, label: 'E-winch' }), 'Could not reach LOCK_WINCH')
    const winchAct = ironholdInteraction(g)
    assert.ok(winchAct && winchAct.action === 'windLock', `Expected windLock, got ${JSON.stringify(winchAct)}`)
    g.takeAction(winchAct.action)
    assert.equal(g.stage, 'run')
    assert.equal(g.tideLevel, 3)

    // ------------------------------------------------------------------
    // F. Flooded return run to ferry steps
    // ------------------------------------------------------------------
    activeSeg = 'F'
    assert.ok(
      moveTo(FERRY_STEPS, { stopDist: 80, maxSeconds: 60, label: 'F-return-run', engageEnemies: false }),
      `Failed return run in order ${order.join('->')}`,
    )
    const boardAct = ironholdInteraction(g)
    assert.ok(boardAct && boardAct.action === 'boardBoat', `Expected boardBoat, got ${JSON.stringify(boardAct)}`)
    g.takeAction(boardAct.action)
    assert.equal(g.stage, 'boat')
    recordStage()

    // ------------------------------------------------------------------
    // G. Boat -> Complete
    // ------------------------------------------------------------------
    activeSeg = 'G'
    const finishAct = ironholdInteraction(g)
    assert.ok(finishAct && finishAct.action === 'finishBoat', `Expected finishBoat, got ${JSON.stringify(finishAct)}`)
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
    const start = { x: CHECKPOINTS.causeway[0], y: CHECKPOINTS.causeway[1] }

    const requiredTargets = [
      ['checkpoint:wall', { x: CHECKPOINTS.wall[0], y: CHECKPOINTS.wall[1] }],
      ['checkpoint:ferry', { x: CHECKPOINTS.ferry[0], y: CHECKPOINTS.ferry[1] }],
      ['checkpoint:chains', { x: CHECKPOINTS.chains[0], y: CHECKPOINTS.chains[1] }],
      ['ilse', ILSE_SPOT],
      ['notice', NOTICE_BOARD],
      ['candleSeller', CANDLE_SELLER],
      ['ferrySteps', FERRY_STEPS],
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
      const path = findPath(start, target, gateOpen, 6)
      assert.ok(path, `Unreachable '${name}' (${target.x},${target.y}) at tide=${tide} gateOpen=${gateOpen}`)
    }

    // Also verify all checkpoints for this tide level are not blocked
    for (const [stage, [cx, cy]] of Object.entries(CHECKPOINTS)) {
      if ((stage === 'lock' || stage === 'run') && !gateOpen) continue
      assert.equal(
        ironholdBlocked(cx, cy, gateOpen),
        false,
        `Checkpoint '${stage}' (${cx},${cy}) is blocked at tide=${tide}`,
      )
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

    assert.deepEqual(res.seenStages, IRONHOLD_STAGES, `Stages visited mismatch for ${order.join('->')}`)
    assert.equal(
      res.recoverTeleports,
      0,
      `Bot needed ${res.recoverTeleports} steering recovery teleports: ${JSON.stringify(res.stuckReports)}`,
    )
    assert.equal(
      res.badEnemySpawns.filter((s) => s.blocked).length,
      0,
      `Enemies spawned inside solid obstacles/void: ${JSON.stringify(res.badEnemySpawns.filter((s) => s.blocked))}`,
    )
    assert.equal(
      res.badEnemySpawns.filter((s) => !s.blocked).length,
      0,
      `Enemy spawn hitbox overlap: ${JSON.stringify(res.badEnemySpawns.filter((s) => !s.blocked))}`,
    )
    assert.equal(
      res.trappedPlayerFrames.length,
      0,
      `Kael entered blocked terrain: ${JSON.stringify(res.trappedPlayerFrames.slice(0, 5))}`,
    )

    // Print timing table for the first order (and brief summary for the rest)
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
        `extras: respawns=${res.respawns} craneMetal=${res.craneMetalUsed} platDrops=${res.platformsDropped} conductNoticed=${res.conductNoticed}\n`,
      )
    } else {
      console.log(
        `[ch3 ${order.join('->')}] total=${res.totalTime.toFixed(1)}s respawns=${res.respawns} teleports=${res.recoverTeleports} platDrops=${res.platformsDropped}`,
      )
    }
  })
}

// ---------------------------------------------------------------------------
// 3. Save / restore at every checkpoint resumes cleanly mid-run
// ---------------------------------------------------------------------------

test('checkpoint save/restore resumes cleanly at every stage and chain subset', () => {
  const cases = [
    { stage: 'causeway', chains: [] },
    { stage: 'wall', chains: [] },
    { stage: 'ferry', chains: [] },
    { stage: 'chains', chains: [] },
    { stage: 'chains', chains: ['warehouse'] },
    { stage: 'chains', chains: ['crane'] },
    { stage: 'chains', chains: ['east'] },
    { stage: 'chains', chains: ['warehouse', 'crane'] },
    { stage: 'chains', chains: ['crane', 'east'] },
    { stage: 'chains', chains: ['warehouse', 'east'] },
    { stage: 'chains', chains: ['warehouse', 'crane', 'east'] },
    { stage: 'lock', chains: ['warehouse', 'crane', 'east'] },
    { stage: 'run', chains: ['warehouse', 'crane', 'east'] },
    { stage: 'boat', chains: ['warehouse', 'crane', 'east'] },
    { stage: 'complete', chains: ['warehouse', 'crane', 'east'] },
  ]

  for (const c of cases) {
    const src = new IronholdGame(c.stage, c.chains)
    // Exact JSON round-trip matching src/main.js save() / restore()
    const payload = JSON.parse(
      JSON.stringify({
        area: 'ironhold',
        ironholdStage: src.savedStage,
        chainsCut: [...src.chainsCut],
        x: src.player.x,
        y: src.player.y,
        woodsStage: 'complete',
        encounter: !!src.enemies.length,
      }),
    )
    const dst = new IronholdGame(payload.ironholdStage, payload.chainsCut, {
      woodsStage: payload.woodsStage,
    })
    if (!payload.encounter && !ironholdBlocked(payload.x, payload.y, dst.gateOpen)) {
      dst.player.x = payload.x
      dst.player.y = payload.y
    }

    assert.equal(dst.stage, c.stage)
    assert.deepEqual(dst.chainsCut, c.chains)
    assert.equal(dst.tideLevel, c.chains.length)
    assert.equal(dst.gateOpen, c.chains.length >= 3 || ['lock', 'run', 'boat', 'complete'].includes(c.stage))
    if (c.stage !== 'boat') {
      assert.equal(
        ironholdBlocked(dst.player.x, dst.player.y, dst.gateOpen),
        false,
        `Restored checkpoint '${c.stage}' placed Kael in blocked terrain`,
      )
    }

    // Check objective is well-formed and target is reachable (except complete/boat)
    const [label, target] = ironholdObjective(dst)
    assert.ok(typeof label === 'string' && label.length > 0)
    if (target && c.stage !== 'boat' && c.stage !== 'complete') {
      const path = findPath(dst.player, target, dst.gateOpen, 6)
      assert.ok(path, `After restoring ${c.stage} (${c.chains.join(',')}), objective '${label}' is unreachable`)
    }
  }
})

// ---------------------------------------------------------------------------
// 4. Mid-run respawn & Lockkeeper death recovery
// ---------------------------------------------------------------------------

test('dying during Lockkeeper phase 2 restores lock checkpoint and allows clean rematch', () => {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  g.player.x = 1750
  g.player.y = 0
  g.step(DT, {})
  assert.equal(g.lockkeeperSpawned, true)
  const boss = g.enemies.find((e) => e.lockkeeper)
  assert.ok(boss)

  // Force phase 2 chamber flood
  g._hitEnemy(boss, 6, 0, { x: 1, y: 0 }, [], { lightning: true })
  assert.equal(boss.phase, 2)
  assert.equal(g.chamberFlooded, true)

  // Kill Kael -> respawn resets lock stage cleanly
  g.player.hp = 1
  const ev = []
  g._hurtPlayer(50, ev)
  g.step(DT, {})
  assert.equal(g.stage, 'lock')
  assert.equal(g.lockkeeperSpawned, false)
  assert.equal(g.chamberFlooded, false)
  assert.equal(g.tide.inWater(LOCK_CENTER.x, LOCK_CENTER.y), false)
  assert.equal(g.lockPlatforms.every((p) => !p.dropped), true)
  assert.equal(ironholdBlocked(g.player.x, g.player.y, g.gateOpen), false)
})

// ---------------------------------------------------------------------------
// 5. Verify no enemy spawned in deep water is permanently trapped
// ---------------------------------------------------------------------------

test('tide level 3 flooded enemies in run stage can still reach walkable/dry cells or fight freely', () => {
  const g = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  assert.equal(g.tideLevel, 3)
  assert.ok(g.enemies.length >= 12)
  for (const e of g.enemies) {
    assert.equal(
      ironholdBlocked(e.x, e.y, g.gateOpen),
      false,
      `Run enemy spawned inside obstacle/void at (${e.x}, ${e.y})`,
    )
    assert.equal(
      canReachDryGround(g, e, 6),
      true,
      `Run enemy at (${e.x}, ${e.y}) cannot navigate out of flooded basin`,
    )
  }
})

// ---------------------------------------------------------------------------
// 6. Bug regression tests (all 5 fixed + Lockkeeper phase skip)
// ---------------------------------------------------------------------------

test('warehouse wave 1 loyalist spawns clear of crate hitbox', () => {
  const g = new IronholdGame('chains', [])
  g.player.x = 760
  g.player.y = -320
  g.step(DT, {})
  assert.equal(g.warehouseWave, 1)
  for (const e of g.enemies) {
    assert.equal(
      g.canStand(e.x, e.y, 6),
      true,
      `Warehouse wave 1 enemy at (${e.x}, ${e.y}) overlaps obstacle hitbox`,
    )
  }
})

test('warehouse wave 2 waits until wave 1 is defeated instead of checking y < -160', () => {
  const g = new IronholdGame('chains', [])
  g.player.x = 760
  g.player.y = -320
  g.step(DT, {})
  assert.equal(g.warehouseWave, 1)
  for (const e of g.enemies) e.y = -150
  g.step(DT, {})
  assert.equal(g.warehouseWave, 1, 'wave 2 spawned while wave 1 enemies are still alive')
  g.enemies.length = 0
  g.step(DT, {})
  assert.equal(g.warehouseWave, 2, 'wave 2 spawns once all wave 1 enemies are defeated')
})

test('chains cannot be cut before speaking to Ilse in the ferry stage', () => {
  const g = new IronholdGame('ferry')
  for (const c of CHAIN_SITES) {
    g.player.x = c.x
    g.player.y = c.y
    g.step(DT, { q: true, aimX: c.x, aimY: c.y })
    g.step(DT, {})
    g.cooldowns.q = 0
    g.player.mana = 100
  }
  assert.equal(g.chainsCut.length, 0, 'player cut chains and opened sea-lock without talking to Ilse')
})

test('dying after crane metal use does not immediately spawn followup wave at the chains checkpoint', () => {
  const g = new IronholdGame('chains', [])
  g.craneMetal.used = true
  g.craneFollowupSpawned = true
  g.checkpoint()
  g.step(DT, {})
  assert.equal(g.enemies.length, 0, 'crane followup wave spawned while Kael is at checkpoint (540,0)')
})

test('LOCK_DOOR objective sits near the actual BASIN_DOOR entrance center', () => {
  const doorMid = basinPoint(0, (BASIN_DOOR.v0 + BASIN_DOOR.v1) / 2)
  assert.ok(
    isoDist(LOCK_DOOR, doorMid) < 32,
    `LOCK_DOOR is ${isoDist(LOCK_DOOR, doorMid).toFixed(1)} iso px from BASIN_DOOR center`,
  )
  assert.equal(inBasinApproach(LOCK_DOOR.x, LOCK_DOOR.y, true), true)
})

test('Lockkeeper single heavy hit from phase 1 clamps into phase 2 with flood and dialogue', () => {
  const g = new IronholdGame('lock', ['warehouse', 'crane', 'east'])
  g.player.x = 1750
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
  assert.ok(events.some((e) => e.type === 'lockPhase' && e.phase === 2))
  assert.ok(events.some((e) => e.type === 'dialogue' && e.lines.some(([, line]) => line.includes('Open the sluice'))))
})

test('timing probe: Segment F clearing all 3 flooded groups vs running straight to boat', () => {
  const g = new IronholdGame('run', ['warehouse', 'crane', 'east'])
  assert.equal(g.enemies.length, 13)
  let t = 0
  let attackToggle = false
  while (t < 90 && g.enemies.length > 0) {
    t += DT
    const target = g.enemies.reduce((a, b) => (isoDist(g.player, a) < isoDist(g.player, b) ? a : b))
    const d = isoDist(g.player, target)
    const inp = { aimX: target.x, aimY: target.y }
    if (g.player.netted > 0 && g.cooldowns.space <= 0) inp.space = true
    if (g.cooldowns.r <= 0 && g.player.mana >= 35 && d <= 250) inp.r = true
    else if (g.cooldowns.e <= 0 && g.player.mana >= 25 && d <= 250) inp.e = true
    else if (g.cooldowns.q <= 0 && g.player.mana >= 20 && d <= 165) inp.q = true
    if (d > 56) {
      const p = findPath(g.player, target, g.gateOpen)
      const wp = p?.[0] || target
      const len = Math.hypot(wp.x - g.player.x, wp.y - g.player.y) || 1
      inp.x = (wp.x - g.player.x) / len
      inp.y = (wp.y - g.player.y) / len
    } else {
      attackToggle = !attackToggle
      inp.attack = attackToggle
    }
    g.step(DT, inp)
  }
  assert.equal(g.enemies.length, 0, 'cleared all 13 flooded run enemies')
  const walkBackStart = t
  while (t < 150 && isoDist(g.player, FERRY_STEPS) > 85) {
    t += DT
    const p = findPath(g.player, FERRY_STEPS, g.gateOpen)
    const wp = p?.[0] || FERRY_STEPS
    const len = Math.hypot(wp.x - g.player.x, wp.y - g.player.y) || 1
    g.step(DT, { x: (wp.x - g.player.x) / len, y: (wp.y - g.player.y) / len })
  }
  assert.ok(ironholdInteraction(g)?.action === 'boardBoat')
  console.log(
    `[ch3 Segment F fight+walk] fight=${walkBackStart.toFixed(1)}s walk=${(t - walkBackStart).toFixed(1)}s total=${t.toFixed(1)}s (doc target: 120s)`,
  )
})
