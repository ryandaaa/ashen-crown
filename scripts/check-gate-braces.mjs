import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { WEST_BRACES } from '../src/gateBraces.js'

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
  page.setDefaultTimeout(90000)
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  await page.addInitScript(() => {
    if (window.name === 'ash-braces-seeded') return
    window.name = 'ash-braces-seeded'
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({ campaign: { chapter: 12, layout: 2, beat: 1 } }),
    )
  })
  const target = new URL('../dist/Ashen-Crown.html', import.meta.url).href
  const mission = page.locator('#mission span')
  const interact = page.locator('#interact')
  const waitMission = (text) =>
    page.waitForFunction(
      (s) => document.querySelector('#mission span')?.textContent.includes(s),
      text,
    )
  const save = () =>
    page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  await page.goto(target)
  await waitMission(WEST_BRACES[0].name)
  await page.clock.install()
  const freeze = async () =>
    page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await freeze()
  const move = async (key, ms) => {
    await page.keyboard.down(key)
    await page.clock.runFor(ms)
    await page.keyboard.up(key)
  }
  await move('d', 620)
  await move('w', 235)
  await page.clock.runFor(80)
  assert.match(await interact.textContent(), /Seat the north brace/)
  await page.keyboard.press('f')
  await page.clock.runFor(100)
  assert.equal((await save()).braces, 1)
  assert.equal((await save()).beat, 1)
  assert.match(await mission.textContent(), /south brace/)
  if (process.env.ASHEN_GATE_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_GATE_SCREENSHOT,
      timeout: 7500,
    })
  await page.clock.resume()
  await page.reload()
  await waitMission(WEST_BRACES[1].name)
  assert.equal((await save()).braces, 1)
  await freeze()
  await move('s', 183)
  await move('d', 1290)
  await page.clock.runFor(65)
  assert.match(await interact.textContent(), /Seat the south brace/)
  await page.keyboard.press('f')
  await page.clock.runFor(85)
  assert.equal((await save()).braces, 3)
  assert.equal((await save()).beat, 1)
  assert.match(await mission.textContent(), /Clear the inner winch/)
  assert.deepEqual(errors, [])
  console.log(
    'West Gate: both braces seated with keyboard, first survived reload, defenders not skipped.',
  )
} finally {
  await browser.close()
}
