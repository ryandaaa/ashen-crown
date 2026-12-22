import assert from 'node:assert/strict'
import { existsSync, mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'

// Inspect the first real standalone frame, at dt=0. This avoids comparing
// different animation times. A known earlier standalone build is optional.
const path = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: path })
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const timeout = Math.max(120000, Number(process.env.ASHEN_BROWSER_TIMEOUT) || 0)
const cases = [
  ['village', null, false, 1280, 800],
  ['village-reduce', null, true, 1280, 800],
  ['eastwatch', { x: 1260, y: 0, cleared: true, finished: true, woodsStage: 'complete' }, false, 1280, 800],
  ['woods', { x: -390, y: 0, woods: true, woodsStage: 'trail', finished: true, cleared: true }, false, 1280, 800],
  ['woods-phone', { x: -650, y: 0, woods: true, woodsStage: 'complete', finished: true, cleared: true }, true, 390, 844],
  ['grave', { x: 470, y: 50, woods: true, woodsStage: 'complete', markerPulled: true, finished: true, cleared: true }, true, 1280, 800],
]

async function render(target, fixture, label) {
  const [name, save, reduced, width, height] = fixture
  const page = await browser.newPage({
    viewport: { width, height },
    offline: true,
    reducedMotion: reduced ? 'reduce' : 'no-preference',
    isMobile: width < 500,
    hasTouch: width < 500,
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(timeout)
  page.setDefaultNavigationTimeout(timeout)
  await page.addInitScript(data => {
    if (data) localStorage.setItem('ashen-v1', JSON.stringify(data))
    window.requestAnimationFrame = () => 0 // resize() still paints the initial scene.
    window.__renderCounts = { terrain: [], portal: 0, fillRect: 0, save: 0, restore: 0 }
    for (const name of ['drawImage', 'fillRect', 'save', 'restore']) {
      const original = CanvasRenderingContext2D.prototype[name]
      CanvasRenderingContext2D.prototype[name] = function (...args) {
        if (this.canvas.id === 'game') {
          const counts = window.__renderCounts
          if (name !== 'drawImage') counts[name]++
          else if (args[0].width >= 4000) counts.terrain.push(args.length === 9 ? args.slice(5) : args.slice(1))
          else if (args[0].width === 94 && args[0].height === 168) counts.portal++
        }
        return original.apply(this, args)
      }
    }
  }, save)
  await page.goto(target)
  await page.waitForSelector('#hud')
  const frame = await page.evaluate(() => {
    const canvas = document.querySelector('#game')
    const data = canvas.getContext('2d').getImageData(0, 0, canvas.width, canvas.height).data
    let raw = ''
    for (let i = 0; i < data.length; i += 16000) raw += String.fromCharCode(...data.subarray(i, i + 16000))
    return { width: canvas.width, height: canvas.height, pixels: btoa(raw), counts: window.__renderCounts }
  })
  if (process.env.ASHEN_RENDER_SCREENSHOTS) {
    mkdirSync(process.env.ASHEN_RENDER_SCREENSHOTS, { recursive: true })
    await page.screenshot({ path: process.env.ASHEN_RENDER_SCREENSHOTS + '/' + label + '-' + name + '.png' })
  }
  assert.deepEqual(errors, [])
  await page.close()
  return { ...frame, pixels: Buffer.from(frame.pixels, 'base64') }
}

function compare(before, after, name) {
  assert.equal(before.width, after.width)
  assert.equal(before.height, after.height)
  let distinct = 0, max = 0, total = 0
  for (let i = 0; i < before.pixels.length; i += 4) {
    let difference = 0
    for (let j = 0; j < 4; j++) difference = Math.max(difference, Math.abs(before.pixels[i + j] - after.pixels[i + j]))
    if (difference) distinct++
    max = Math.max(max, difference)
    total += difference
  }
  const mean = total / (before.width * before.height)
  // Canvas image alpha and transform rounding can differ by one channel
  // level; a few shadow boundary pixels can round to an adjacent texel.
  // Reject a visible regression, not these tiny rasterization differences.
  assert.ok(mean < 0.08, name + ' mean maximum channel drift: ' + mean)
  assert.ok(distinct / (before.width * before.height) < 0.04, name + ' changed pixel ratio')
  console.log(name, { distinct, max, mean })
}

try {
  for (const fixture of cases) {
    const frame = await render(url, fixture, 'current')
    const name = fixture[0]
    assert.ok(frame.counts.terrain.length > 0, name + ' painted ground')
    for (const [x, y, w, h] of frame.counts.terrain) {
      assert.ok(Number.isInteger(x) && Number.isInteger(y) && Number.isInteger(w) && Number.isInteger(h), 'integer ground crop')
      assert.ok(w > 0 && h > 0 && w <= frame.width && h <= frame.height, 'ground draw bounded to viewport')
    }
    if (['eastwatch', 'woods', 'woods-phone'].includes(name)) {
      assert.ok(frame.counts.portal > 0, name + ' uses the cached portal bitmap')
      assert.ok(frame.counts.fillRect < 1800, name + ' avoids thousands of portal field calls')
    }
    assert.equal(frame.counts.save, frame.counts.restore, name + ' canvas save stack')
    console.log(name, frame.counts)
    if (process.env.ASHEN_BASELINE_URL) compare(await render(process.env.ASHEN_BASELINE_URL, fixture, 'baseline'), frame, name)
  }

  // Isolate portal pixels at changing time/power, including reduced motion,
  // clipping and intermediate opacity. A nearly unit scale forces the old
  // individual-cell path while remaining the same float32 raster transform.
  const page = await browser.newPage({ offline: true })
  const source = 'data:text/javascript;base64,' + readFileSync(new URL('../src/portal.js', import.meta.url)).toString('base64')
  const diffs = await page.evaluate(async source => {
    const { drawPortal } = await import(source)
    const cases = [[0, 0, false, 150, 180, 1], [1.75, 0, false, 150, 180, 1],
      [2.5, 0.6, false, 150, 180, 1], [4.9, 1, false, 150, 180, 1],
      [3.6, 0.7, true, 150, 180, 0.32], [2.6, 0.7, false, 5, 115, 0.7]]
    return cases.map(([t, power, reduce, x, y, alpha]) => {
      const outputs = [1, 1 + Number.EPSILON].map(scale => {
        const canvas = document.createElement('canvas')
        canvas.width = 300
        canvas.height = 240
        const c = canvas.getContext('2d', { alpha: false })
        c.imageSmoothingEnabled = false
        c.fillStyle = '#457192'
        c.fillRect(0, 0, 300, 240)
        c.globalAlpha = alpha
        drawPortal(c, x, y, t, power, reduce, scale)
        return c.getImageData(0, 0, 300, 240).data
      })
      let max = 0
      for (let i = 0; i < outputs[0].length; i++) max = Math.max(max, Math.abs(outputs[0][i] - outputs[1][i]))
      return { t, power, reduce, alpha, max }
    })
  }, source)
  for (const result of diffs) assert.ok(result.max <= 3, JSON.stringify(result))
  await page.close()
  console.log('Classic viewport, draw stack, and animated portal raster checks passed.', diffs)
} finally {
  await browser.close()
}
