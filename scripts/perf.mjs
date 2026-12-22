import { existsSync, readFileSync, writeFileSync } from 'node:fs'
import { chromium } from 'playwright'

const SETTLE_MS = Number(process.env.PERF_SETTLE_MS ?? 2000)
const SAMPLE_MS = Number(process.env.PERF_SAMPLE_MS ?? 10000)
const OUT_PATH = process.env.PERF_OUT ?? '/tmp/ashen-perf.json'
const SCENE_FILTER = process.env.PERF_SCENES ? new Set(process.env.PERF_SCENES.split(',').map((s) => s.trim())) : null
const TIMEOUT_MS = Number(process.env.PERF_TIMEOUT_MS ?? 120000)
const PROFILE_FILTER = process.env.PERF_PROFILE ? new Set(process.env.PERF_PROFILE.split(',').map(s => s.trim())) : null
const GAME_URL = process.env.PERF_GAME_URL || new URL('../dist/Ashen-Crown.html', import.meta.url).href

// Read Ironhold pre-painted ground dimensions directly from src/ironholdart.js without editing it.
function getIronholdGroundBytes() {
  try {
    const src = readFileSync(new URL('../src/ironholdart.js', import.meta.url), 'utf8')
    const m = src.match(/(?:export\s+)?const GROUND\s*=\s*\{[^}]*w:\s*(\d+)[^}]*h:\s*(\d+)/)
    if (!m) return null
    const w = Number(m[1])
    const h = Number(m[2])
    return { width: w, height: h, bytes: w * h * 4, mib: Number(((w * h * 4) / (1024 * 1024)).toFixed(2)) }
  } catch {
    return null
  }
}

const IRONHOLD_GROUND = getIronholdGroundBytes()

const SCENES = [
  {
    id: 'campaign-ship',
    label: 'The One Ship, storm deck',
    save: { campaign: { chapter: 4, beat: 1 } },
    setup: async (page) => {
      await page.keyboard.down('d')
      await page.waitForTimeout(600)
      await page.keyboard.up('d')
    },
  },
  {
    id: 'campaign-market',
    label: 'Under Northern Banners, market',
    save: { campaign: { chapter: 11, beat: 2 } },
  },

  {
    id: 'emberfall',
    label: 'Emberfall start',
    save: null,
  },
  {
    id: 'woods',
    label: 'Whispering Woods trail',
    save: {
      x: -390,
      y: 0,
      woods: true,
      woodsStage: 'trail',
      finished: true,
      cleared: true,
    },
  },
  {
    id: 'ironhold-causeway',
    label: 'Ironhold causeway',
    save: {
      x: -1650,
      y: 0,
      area: 'ironhold',
      ironholdStage: 'causeway',
      chainsCut: [],
      woodsStage: 'complete',
      finished: true,
      cleared: true,
    },
  },
  {
    id: 'ironhold-tide2',
    label: 'Ironhold lower harbour (tide 2)',
    save: {
      x: 1320,
      y: 120,
      area: 'ironhold',
      ironholdStage: 'chains',
      chainsCut: ['warehouse', 'crane'],
      woodsStage: 'complete',
      finished: true,
      cleared: true,
    },
    setup: async (page) => {
      await page.keyboard.down('d')
      await page.waitForTimeout(700)
      await page.keyboard.up('d')
      await page.keyboard.press('q')
    },
  },
  {
    id: 'lockkeeper-p2',
    label: 'Lockkeeper phase 2',
    save: {
      x: 2420,
      y: -40,
      area: 'ironhold',
      ironholdStage: 'lock',
      chainsCut: ['warehouse', 'crane', 'east'],
      woodsStage: 'complete',
      finished: true,
      cleared: true,
    },
    setup: async (page) => {
      // Trigger dialogue/intro if open, then strike to push into Lockkeeper phase 2 when reachable.
      for (let i = 0; i < 6; i++) {
        if (await page.evaluate(() => !!document.querySelector('#story')?.open)) {
          await page.locator('#next').click()
          await page.waitForTimeout(80)
        }
      }
      await page.keyboard.press('q')
      await page.waitForTimeout(150)
      await page.keyboard.press('r')
    },
  },
  {
    id: 'interlude-streets',
    label: 'Interlude streets',
    save: null,
    setup: async (page) => {
      await page.keyboard.press('Escape')
      await page.waitForSelector('#menu[open]')
      await page.locator('#playBread').click()
      await page.waitForFunction(() => document.body.classList.contains('interlude'))
      await page.waitForSelector('#story[open]')
      await page.locator('#next').click()
      await page.locator('#next').click()
      await page.keyboard.down('d')
      await page.waitForTimeout(2600)
      await page.keyboard.up('d')
    },
  },
]

const PROFILES = [
  { id: '1280x800-1x', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, cpuThrottle: 1 },
  { id: '1280x800-4x', viewport: { width: 1280, height: 800 }, deviceScaleFactor: 1, cpuThrottle: 4 },
  { id: '1920x1080-1x', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, cpuThrottle: 1 },
  { id: '1920x1080-4x', viewport: { width: 1920, height: 1080 }, deviceScaleFactor: 1, cpuThrottle: 4 },
  {
    id: '390x844-dpr3-4x',
    viewport: { width: 390, height: 844 },
    deviceScaleFactor: 3,
    isMobile: true,
    hasTouch: true,
    cpuThrottle: 4,
  },
]

function percentile(sorted, p) {
  if (!sorted.length) return 0
  const idx = Math.min(sorted.length - 1, Math.max(0, Math.ceil((p / 100) * sorted.length) - 1))
  return Number(sorted[idx].toFixed(2))
}

const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)

const browser = await chromium.launch({
  executablePath,
  args: ['--enable-precise-memory-info'],
})

const results = []
try {
  for (const profile of PROFILES.filter(p => !PROFILE_FILTER || PROFILE_FILTER.has(p.id))) {
    for (const scene of SCENE_FILTER ? SCENES.filter((s) => SCENE_FILTER.has(s.id)) : SCENES) {
      const page = await browser.newPage({
        viewport: profile.viewport,
        deviceScaleFactor: profile.deviceScaleFactor,
        isMobile: !!profile.isMobile,
        hasTouch: !!profile.hasTouch,
        offline: true,
      })
      page.setDefaultTimeout(TIMEOUT_MS)
      page.setDefaultNavigationTimeout(TIMEOUT_MS)
      const errors = []
      page.on('pageerror', (e) => errors.push(e.message))
      page.on('console', (m) => {
        if (m.type() === 'error' && !m.text().includes('ERR_FILE_NOT_FOUND')) {
          errors.push(m.text())
        }
      })

      try {
        if (scene.save) {
          await page.addInitScript((data) => {
            if (window.name === 'seeded') return
            window.name = 'seeded'
            localStorage.setItem('ashen-v1', JSON.stringify(data))
          }, scene.save)
        }

        const cdp = await page.context().newCDPSession(page)
        if (profile.cpuThrottle > 1) {
          await cdp.send('Emulation.setCPUThrottlingRate', { rate: profile.cpuThrottle })
        }

        const startup = Date.now()
        await page.goto(GAME_URL)
        await page.waitForSelector('#hud', { state: 'visible', timeout: TIMEOUT_MS })
        const startupMs = Date.now() - startup

        if (scene.setup) await scene.setup(page)

        // Settle period before sampling
        await page.waitForTimeout(SETTLE_MS)

        const sample = await page.evaluate(async (durationMs) => {
          const deltas = []
          await new Promise((resolve) => {
            let start = null
            let prev = null
            function tick(now) {
              if (start === null) {
                start = now
                prev = now
                requestAnimationFrame(tick)
                return
              }
              deltas.push(now - prev)
              prev = now
              if (now - start >= durationMs) {
                resolve()
                return
              }
              requestAnimationFrame(tick)
            }
            requestAnimationFrame(tick)
          })
          const canvas = document.querySelector('#game')
          const mem = performance.memory
            ? {
                usedHeapMiB: Number((performance.memory.usedJSHeapSize / (1024 * 1024)).toFixed(2)),
                totalHeapMiB: Number((performance.memory.totalJSHeapSize / (1024 * 1024)).toFixed(2)),
              }
            : null
          return {
            deltas,
            canvas: canvas ? { width: canvas.width, height: canvas.height } : null,
            mem,
          }
        }, SAMPLE_MS)

        const sorted = [...sample.deltas].sort((a, b) => a - b)
        const totalMs = sample.deltas.reduce((a, b) => a + b, 0)
        const over33 = sample.deltas.filter((d) => d > 33).length
        const isIronhold = scene.id.startsWith('ironhold') || scene.id.startsWith('lockkeeper')

        const row = {
          profile: profile.id,
          cpuThrottle: profile.cpuThrottle,
          viewport: `${profile.viewport.width}x${profile.viewport.height}@${profile.deviceScaleFactor}x`,
          scene: scene.id,
          label: scene.label,
          startupMs,
          frames: sample.deltas.length,
          avgFps: totalMs > 0 ? Number(((sample.deltas.length * 1000) / totalMs).toFixed(1)) : 0,
          p50Ms: percentile(sorted, 50),
          p95Ms: percentile(sorted, 95),
          maxMs: sorted.length ? Number(sorted[sorted.length - 1].toFixed(2)) : 0,
          over33ms: over33,
          usedHeapMiB: sample.mem?.usedHeapMiB ?? null,
          totalHeapMiB: sample.mem?.totalHeapMiB ?? null,
          canvas: sample.canvas,
          ironholdGroundMiB: isIronhold && IRONHOLD_GROUND ? IRONHOLD_GROUND.mib : null,
          ironholdGroundBytes: isIronhold && IRONHOLD_GROUND ? IRONHOLD_GROUND.bytes : null,
          errors,
        }
        results.push(row)
        console.log(
          `${row.profile.padEnd(16)} ${row.scene.padEnd(18)} fps=${String(row.avgFps).padStart(5)} p50=${String(row.p50Ms).padStart(6)}ms p95=${String(row.p95Ms).padStart(6)}ms max=${String(row.maxMs).padStart(7)}ms >33ms=${String(row.over33ms).padStart(3)} heap=${row.usedHeapMiB ?? 'n/a'}MiB${errors.length ? ` errs=${errors.length}` : ''}`,
        )
      } catch (err) {
        const row = {
          profile: profile.id,
          cpuThrottle: profile.cpuThrottle,
          viewport: `${profile.viewport.width}x${profile.viewport.height}@${profile.deviceScaleFactor}x`,
          scene: scene.id,
          label: scene.label,
          error: err.message,
          errors,
        }
        results.push(row)
        console.log(`${row.profile.padEnd(16)} ${row.scene.padEnd(18)} ERROR: ${err.message.split('\n')[0]}`)
      } finally {
        await page.close()
      }
    }
  }
} finally {
  await browser.close()
}

const payload = {
  generatedAt: new Date().toISOString(),
  note: 'Headless Chromium software rendering is significantly slower than a real GPU; use relative scene comparisons and p50/p95 deltas.',
  settleMs: SETTLE_MS,
  sampleMs: SAMPLE_MS,
  ironholdGround: IRONHOLD_GROUND,
  results,
}

writeFileSync(OUT_PATH, JSON.stringify(payload, null, 2))
console.log(`\nIronhold pre-painted ground: ${IRONHOLD_GROUND ? `${IRONHOLD_GROUND.width}x${IRONHOLD_GROUND.height}x4 = ${IRONHOLD_GROUND.bytes} bytes (${IRONHOLD_GROUND.mib} MiB)` : 'unknown'}`)
console.log('Note: headless software rendering is slower than a real GPU.')
console.log(`Saved ${OUT_PATH}`)
