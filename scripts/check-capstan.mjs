import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(120000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    if (window.name !== 'capstan-test') {
      window.name = 'capstan-test'
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ campaign: { chapter: 10, layout: 2, beat: 10 } }),
      )
    }
    // Observe the shoe and Kael's ground shadow on the canvas. Only actual keyboard
    // input moves the actor; the test cannot move either world object.
    window.wheelMarks = {}
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (this.canvas.isConnected) {
        if (rx === 10 && ry === 5 && x > 1550 && x < 1740)
          window.wheelMarks.shoe = { x, y }
        if (rx === 22 && ry === 8) window.wheelMarks.actor = { x, y }
      }
      return ellipse.call(this, x, y, rx, ry, ...args)
    }
  })
  const mission = page.locator('#mission span')
  const interact = page.locator('#interact')
  const waitText = (s, t) =>
    page.waitForFunction(
      ([sel, str]) => document.querySelector(sel)?.textContent.includes(str),
      [s, t],
    )
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  try{await waitText('#mission span', 'Take the capstan bar')}catch(err){
    console.log('Capstan startup state',await page.locator('#mission span').textContent(),errors)
    throw err
  }
  await page.waitForFunction(
    () => window.wheelMarks.shoe && window.wheelMarks.actor,
  )
  await page.clock.install()
  await page.clock.pauseAt(new Date(Date.now() + 5000))
  const move = async () => {
    const { shoe, actor } = await page.evaluate(() => window.wheelMarks)
    const dx = shoe.x - actor.x,
      dy = shoe.y - actor.y
    const x = Math.abs(dx) > 4 && Math.abs(dx) >= Math.abs(dy) * 0.49
    const y = Math.abs(dy) > 4 && Math.abs(dy) >= Math.abs(dx) * 0.49
    const keys = [
      ...(x ? [dx > 0 ? 'd' : 'a'] : []),
      ...(y ? [dy > 0 ? 's' : 'w'] : []),
    ]
    for (const key of keys) await page.keyboard.down(key)
    await page.clock.runFor(50)
    for (const key of keys) await page.keyboard.up(key)
  }
  for (let i = 0; i < 70 && !(await interact.isVisible()); i++) await move()
  assert.match(await interact.textContent(), /Take the capstan bar/)
  await page.keyboard.press('f')
  await page.clock.runFor(180)
  assert.match(await mission.textContent(), /Walk clockwise/)
  const checkpoint = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  await page.keyboard.press('f')
  await page.clock.runFor(650)
  assert.equal((await checkpoint()).beat, 10)
  for (
    let i = 0;
    i < 130 && /clockwise/.test(await mission.textContent());
    i++
  ) {
    await move()
    if (i === 10 && process.env.ASHEN_CAPSTAN_SCREENSHOT)
      await page.screenshot({
        path: process.env.ASHEN_CAPSTAN_SCREENSHOT,
        timeout: 120000,
      })
  }
  assert.match(await mission.textContent(), /Speak to Brask/)
  assert.equal((await checkpoint()).beat, 11)
  const actual=await page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
  await page.close()
  const restored=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
  restored.setDefaultTimeout(120000)
  restored.on('pageerror',e=>errors.push(e.message))
  await restored.addInitScript(save=>localStorage.setItem('ashen-v1',JSON.stringify(save)),actual)
  await restored.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
  await restored.waitForFunction(()=>document.querySelector('#mission span')?.textContent.includes('Speak to Brask'))

  assert.deepEqual(errors, [])
  console.log(
    'Mender’s Street: old save, keyboard-driven capstan, and Brask checkpoint reload passed.',
  )
} finally {
  await browser.close()
}
