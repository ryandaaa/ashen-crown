import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const executablePath =
  process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  let page = await browser.newPage({
    viewport: { width: 1280, height: 800 },
    offline: true,
    reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT)||120000)
  const errors = []
  page.on('pageerror', (e) => errors.push(e.message))
  await page.addInitScript(() => {
    if (window.name === 'ash-grain-seeded') return
    window.name = 'ash-grain-seeded'
    localStorage.setItem(
      'ashen-v1',
      JSON.stringify({ campaign: { chapter: 9, beat: 8, layout: 2 } }),
    )
  })
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  const waitText = (selector, text) =>
    page.waitForFunction(
      ([s, t]) => document.querySelector(s)?.textContent.includes(t),
      [selector, text],
    )
  await waitText('#interact', 'Hitch the grain sled')
  await page.keyboard.press('f')
  await waitText('#mission span', 'Tow to the lee fence')
  if (process.env.ASHEN_GRAIN_SCREENSHOT)
    await page.screenshot({
      path: process.env.ASHEN_GRAIN_SCREENSHOT,
      timeout: 120000,
    })
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('s')
  await page.clock.runFor(190)
  await page.keyboard.up('s')
  await page.keyboard.down('d')
  await page.clock.runFor(1610)
  await page.keyboard.up('d')
  await page.clock.runFor(350)
  assert.match(await page.locator('#mission span').textContent(), /stone wall/)
  assert.equal(
    await page.evaluate(
      () => JSON.parse(localStorage.getItem('ashen-v1')).campaign.cargo,
    ),
    1,
  )
  // Restore the exact checkpoint produced by play. A fresh offline file
  // context avoids Chromium's inconsistent file:// reload storage.
  const actual=await page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
  await page.close()
  page=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT)||120000)
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(value=>localStorage.setItem('ashen-v1',JSON.stringify(value)),actual)
  await page.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
  await waitText('#interact', 'Hitch the grain sled')
  await page.keyboard.press('f')
  await waitText('#mission span', 'Cut across to the stone wall')
  assert.deepEqual(errors, [])
  console.log(
    'Hollow Kingdom: old checkpoint, real sled movement, lee fence save and reload passed.',
  )
} finally {
  await browser.close()
}
