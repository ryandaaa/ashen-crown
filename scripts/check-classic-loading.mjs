import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { chromium } from 'playwright'

const executablePath = process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const timeout = Math.max(120000, Number(process.env.ASHEN_BROWSER_TIMEOUT) || 0)
const village = '4040x2160', woods = '4000x1664'
const seeds = {
  village: null,
  woods: { x: -650, y: 0, woods: true, woodsStage: 'complete', finished: true, cleared: true },
  campaign: { campaign: { chapter: 11, beat: 2 } },
  gate: { x: 1260, y: 0, cleared: true, finished: true, woodsStage: 'complete' },
}
async function open(save, target = url, mobile = false) {
  const page = await browser.newPage({
    offline: true, reducedMotion: 'reduce',
    viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
    deviceScaleFactor: mobile ? 3 : 1, isMobile: mobile, hasTouch: mobile,
  })
  const errors = []
  page.on('pageerror', error => errors.push(error.message))
  page.setDefaultTimeout(timeout)
  page.setDefaultNavigationTimeout(timeout)
  await page.addInitScript(data => {
    if (data) localStorage.setItem('ashen-v1', JSON.stringify(data))
    const original = HTMLCanvasElement.prototype.getContext
    const originalDraw = CanvasRenderingContext2D.prototype.drawImage
    const grounds = window.__classicGrounds = new Map()
    function record(source) {
      const key = source.width + 'x' + source.height
      if (key === '4040x2160' || key === '4000x1664') {
        if (!grounds.has(key)) grounds.set(key, new Set())
        grounds.get(key).add(source)
      }
    }
    CanvasRenderingContext2D.prototype.drawImage = function(source, ...args) {
      if (this.canvas.id === 'game' && typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap)
        record(source)
      return originalDraw.call(this, source, ...args)
    }
    HTMLCanvasElement.prototype.getContext = function (...args) {
      if (!this.dataset.groundReadback) record(this)
      return original.apply(this, args)
    }
  }, save)
  const start = Date.now()
  await page.goto(target)
  await page.waitForSelector('#hud', { state: 'visible' })
  const startupMs = Date.now() - start
  assert.deepEqual(errors, [])
  return { page, startupMs, errors }
}
async function allocations(page) {
  return page.evaluate(() => Object.fromEntries([...window.__classicGrounds].map(([key, canvases]) => [key, canvases.size])))
}
async function digest(page, key) {
  return page.evaluate(async key => {
    const source = [...window.__classicGrounds.get(key)][0]
    let c = source
    if (typeof ImageBitmap !== 'undefined' && source instanceof ImageBitmap) {
      c = document.createElement('canvas')
      c.dataset.groundReadback = 'true'
      c.width = source.width
      c.height = source.height
      c.getContext('2d', { alpha: false }).drawImage(source, 0, 0)
    }
    const data = c.getContext('2d').getImageData(0, 0, c.width, c.height).data
    const hash = await crypto.subtle.digest('SHA-256', data)
    return [...new Uint8Array(hash)].map(x => x.toString(16).padStart(2, '0')).join('')
  }, key)
}
async function location(page, name) {
  await page.waitForFunction(name => document.querySelector('#location span').textContent === name && !document.querySelector('#hud').hidden, name)
}
try {
  // Compare exact pre-painted ground pixels against the prior build when supplied.
  // Also check one cold load per area: neither classic canvas is needed by later chapters.
  const hashes = {}
  for (const [name, key] of [['village', village], ['woods', woods], ['campaign', null]]) {
    const { page, startupMs } = await open(seeds[name], url, name === 'woods')
    assert.deepEqual(await allocations(page), key ? { [key]: 1 } : {})
    if (key) hashes[key] = await digest(page, key)
    if (process.env.ASHEN_LOADING_SCREENSHOTS) {
      mkdirSync(process.env.ASHEN_LOADING_SCREENSHOTS, { recursive: true })
      await page.screenshot({ path: process.env.ASHEN_LOADING_SCREENSHOTS + '/' + name + '.png' })
    }
    console.log(name, 'startup ms', startupMs, 'allocations', await allocations(page), 'terrain hash', hashes[key])
    await page.close()
    if (process.env.ASHEN_BASELINE_URL) {
      const old = await open(seeds[name], process.env.ASHEN_BASELINE_URL, name === 'woods')
      if (key) assert.equal((await allocations(old.page))[key], 1)
      if (key) assert.equal(await digest(old.page, key), hashes[key], 'ground pixels must be unchanged')
      console.log(name, 'baseline startup ms', old.startupMs)
      await old.page.close()
    }
  }

  // Corrupted/legacy positions inside a prop must be rejected before the
  // first frame, even on a cold load. Let the real periodic save record the
  // actual fallback checkpoint, not the supplied position.
  for (const bad of [
    { x: -110, y: 132, road: 'orders', finished: true, cleared: true },
    { x: 100, y: -64, woods: true, woodsStage: 'complete', finished: true, cleared: true },
  ]) {
    const cold = await open(bad)
    await cold.page.waitForFunction(bad => {
      const save = JSON.parse(localStorage.getItem('ashen-v1'))
      return save && (save.x !== bad.x || save.y !== bad.y)
    }, bad)
    assert.deepEqual(cold.errors, [])
    await cold.page.close()
  }

  // Physical portal from a saved Woods checkpoint to Emberfall and back.
  const { page, errors } = await open(seeds.woods)
  assert.deepEqual(await allocations(page), { [woods]: 1 })
  await page.waitForFunction(() => document.querySelector('#interact').textContent.includes('Return to Eastwatch'))
  await page.keyboard.press('f')
  await location(page, 'Eastwatch')
  assert.deepEqual(await allocations(page), { [woods]: 1, [village]: 1 })
  // The portal arrival is west of the gate; walk toward its actual prompt.
  await page.keyboard.down('d')
  try {
    await page.waitForFunction(() => document.querySelector('#interact').textContent.includes('Whispering Woods'), undefined, { timeout })
  } finally { await page.keyboard.up('d') }
  await page.keyboard.press('f')
  await location(page, 'Whispering Woods')
  assert.deepEqual(await allocations(page), { [woods]: 1, [village]: 1 })
  assert.equal(await digest(page, village), hashes[village])
  assert.equal(await digest(page, woods), hashes[woods])
  assert.deepEqual(errors, [])
  await page.close()

  // Old village save, first-ever forward portal on emulated touch.
  const touch = await open(seeds.gate, url, true)
  assert.deepEqual(await allocations(touch.page), { [village]: 1 })
  await touch.page.tap('#interact')
  await location(touch.page, 'Whispering Woods')
  assert.deepEqual(await allocations(touch.page), { [woods]: 1, [village]: 1 })
  assert.deepEqual(touch.errors, [])
  await touch.page.close()
  console.log('Classic terrain allocation, generation order, pixels and portal checks passed.')
} finally {
  await browser.close()
}
