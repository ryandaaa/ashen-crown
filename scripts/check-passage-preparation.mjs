import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const path = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: path })
const url = process.env.ASHEN_PASSAGE_URL || new URL('../dist/Ashen-Crown.html', import.meta.url).href
const timeout = Math.max(120000, Number(process.env.ASHEN_BROWSER_TIMEOUT) || 0)
const forward = { x: 1260, y: 0, cleared: true, finished: true, woodsStage: 'complete' }
const reverse = { x: -650, y: 0, woods: true, woodsStage: 'complete', markerPulled: true, finished: true, cleared: true }

async function open(save, mode = 'held', mobile = false) {
  const page = await browser.newPage({
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    hasTouch: mobile, isMobile: mobile, offline: true,
    reducedMotion: mobile ? 'reduce' : 'no-preference',
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(timeout)
  page.setDefaultNavigationTimeout(timeout)
  await page.addInitScript(({ save, mode }) => {
    localStorage.setItem('ashen-v1', JSON.stringify(save))
    const state = window.__passageQA = { made: 0, received: 0, terminated: 0, held: null, results: [], canvasFrames: 0 }
    const NativeWorker = window.Worker
    if (mode === 'unsupported') {
      window.Worker = undefined
    } else {
      class ObservedWorker extends NativeWorker {
        constructor(...args) {
          super(...args)
          state.made++
        }
        set onmessage(handler) {
          super.onmessage = event => {
            if (event.data?.progress) return handler.call(this, event)
            state.received++
            state.results.push({ area: event.data?.area, bitmap: !!event.data?.bitmap, error: event.data?.error })
            if (mode === 'held') state.held = () => handler.call(this, event)
            else handler.call(this, event)
          }
        }
        get onmessage() { return super.onmessage }
        postMessage(...args) {
          if (mode === 'failure') {
            setTimeout(() => this.onerror?.(new ErrorEvent('error')), 0)
            return
          }
          return super.postMessage(...args)
        }
        terminate() {
          state.terminated++
          return super.terminate()
        }
      }
      window.Worker = ObservedWorker
    }
    const original = CanvasRenderingContext2D.prototype.fillRect
    CanvasRenderingContext2D.prototype.fillRect = function(...args) {
      if (this.canvas.id === 'game' && document.querySelector('#passageStatus')?.hidden === false) state.canvasFrames++
      return original.apply(this,args)
    }
  }, { save, mode })
  await page.goto(url)
  await page.waitForSelector('#hud')
  await page.waitForSelector('#interact')
  assert.equal(await page.evaluate(() => window.__passageQA.made), 0, 'no startup/preemptive worker')
  return { page, errors }
}
async function destination(page, name) {
  await page.waitForFunction(name => document.querySelector('#location span').textContent === name && !document.querySelector('#hud').hidden, name)
  assert.equal(await page.locator('#passageStatus').isVisible(), false)
}
async function hold(page, area, origin) {
  await page.waitForFunction(() => window.__passageQA.held && !document.querySelector('#passageStatus').hidden)
  assert.deepEqual(await page.evaluate(() => window.__passageQA.results), [{ area, bitmap: true, error: undefined }])
  assert.equal(await page.locator('#location span').textContent(), origin, 'still origin while awaiting worker')
  assert.equal(await page.locator('#hud').isVisible(), false)
  const before = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
  const frames = await page.evaluate(() => window.__passageQA.canvasFrames)
  await page.waitForFunction(frames => window.__passageQA.canvasFrames > frames + 3, frames)
  const after = await page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
  assert.deepEqual(after,before,'no checkpoint written to incomplete destination')
  if (process.env.ASHEN_PASSAGE_SCREENSHOTS) {
    mkdirSync(process.env.ASHEN_PASSAGE_SCREENSHOTS, { recursive: true })
    await page.screenshot({ path: process.env.ASHEN_PASSAGE_SCREENSHOTS + '/waiting-' + area + '.png' })
  }
  console.log('Held', area, 'origin', origin, 'animation continued')
}
async function release(page) {
  await page.evaluate(() => {
    const release = window.__passageQA.held
    window.__passageQA.held = null
    release()
  })
}
try {
  // Real offline worker, manually hold only its completed result to prove the
  // veil can keep drawing without simulation or an early destination save.
  const first = await open(forward)
  await first.page.keyboard.press('f')
  await hold(first.page, 'woods', 'Eastwatch')
  await release(first.page)
  await destination(first.page, 'Whispering Woods')
  let save = await first.page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
  assert.equal(save.woods, true)
  assert.equal(save.woodsStage, 'complete')
  assert.equal(save.x, -560)
  assert.equal(await first.page.evaluate(() => window.__passageQA.terminated), 1)
  // Go back through the real gate; already-prepared terrain must not spawn another worker.
  await first.page.keyboard.down('a')
  try {
    await first.page.waitForFunction(() => document.querySelector('#interact').textContent.includes('Return to Eastwatch'))
  } finally { await first.page.keyboard.up('a') }
  await first.page.keyboard.press('f')
  await destination(first.page, 'Eastwatch')
  assert.equal(await first.page.evaluate(() => window.__passageQA.made), 1)
  assert.deepEqual(first.errors, [])
  await first.page.close()

  // Reverse cold crossing with emulated touch and reduced motion; marker
  // metadata is retained in the checkpoint after leaving and re-entering.
  const back = await open(reverse, 'held', true)
  await back.page.tap('#interact')
  await hold(back.page, 'village', 'Whispering Woods')
  await release(back.page)
  await destination(back.page, 'Eastwatch')
  save = await back.page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
  assert.equal(save.markerPulled, true)
  assert.equal(save.woodsStage, 'complete')
  assert.equal(save.x, 1185)
  assert.deepEqual(back.errors, [])
  await back.page.close()

  // Asynchronous worker failure and unavailable worker are distinct
  // compatibility paths. Neither can strand the player at the veil.
  for (const mode of ['failure', 'unsupported']) {
    const fallback = await open(forward, mode)
    await fallback.page.keyboard.press('f')
    await destination(fallback.page, 'Whispering Woods')
    assert.equal((await fallback.page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))).woods, true)
    assert.equal(await fallback.page.evaluate(() => window.__passageQA.made), mode === 'failure' ? 1 : 0)
    assert.deepEqual(fallback.errors, [])
    await fallback.page.close()
  }

  // Cancel a held result via the player's actual restart menu. A stale
  // callback may not install it or switch maps after the restart.
  const cancelled = await open(reverse)
  await cancelled.page.keyboard.press('f')
  await hold(cancelled.page, 'village', 'Whispering Woods')
  await cancelled.page.keyboard.press('Escape')
  await cancelled.page.waitForSelector('#menu[open]')
  await cancelled.page.locator('#restart').click()
  await cancelled.page.waitForSelector('#hud')
  assert.equal(await cancelled.page.locator('#passageStatus').isVisible(), false)
  assert.equal(await cancelled.page.evaluate(() => window.__passageQA.terminated), 1)
  await release(cancelled.page) // deliberately dispatch the stale event
  await cancelled.page.waitForTimeout(400)
  save = await cancelled.page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
  assert.equal(save.woods, true)
  assert.equal(save.woodsStage, 'awakened')
  assert.deepEqual(cancelled.errors, [])
  await cancelled.page.close()
  console.log('Cold passage worker, held veil, checkpoints, reuse, compatibility fallback, and cancellation passed.')
} finally {
  await browser.close()
}
