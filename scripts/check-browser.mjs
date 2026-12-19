import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'

const path =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: path })
try {
  const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  page.setDefaultTimeout(8000)
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForSelector('#hud')
  await page.keyboard.down('a')
  await page.waitForSelector('#interact')
  await page.keyboard.up('a')
  await page.keyboard.press('f')
  assert.equal(await page.locator('#speaker').textContent(), 'Mira')
  for (let i = 0; i < 4; i++) await page.locator('#next').click()
  await page.keyboard.down('s')
  await page.waitForTimeout(330)
  await page.keyboard.up('s')
  await page.keyboard.down('a')
  await page.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('guards'),
  )
  await page.keyboard.up('a')
  await page.keyboard.press('r')
  await page.waitForFunction(
    () => document.querySelector('#skills button:last-child em').textContent !== '',
  )
  await page.keyboard.press('Escape')
  await page.waitForSelector('#menu[open]')
  await page.locator('#resume').click()
  await page.keyboard.press('Escape')
  await page.locator('#restart').click()
  await page.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('courier'),
  )
  await page.reload()
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#location span').textContent(), 'Emberfall')
  // Open a separate page with a save produced before the woods expansion.
  const saved = await browser.newPage({
    viewport: { width: 390, height: 844 },
    offline: true,
    hasTouch: true,
    isMobile: true,
  })
  saved.on('pageerror', (error) => errors.push(error.message))
  saved.setDefaultTimeout(10000)
  await saved.addInitScript(() => {
    if (!localStorage.getItem('ashen-v1')) {
      localStorage.setItem(
        'ashen-v1',
        JSON.stringify({ x: 1260, y: 0, cleared: true, finished: true }),
      )
    }
  })
  await saved.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await saved.tap('#interact')
  for (let i = 0; i < 2; i++) await saved.tap('#next')
  await saved.waitForFunction(
    () => document.querySelector('#mission strong').textContent === 'The Broken Oath',
  )
  await saved.reload()
  await saved.waitForSelector('#hud')
  assert.equal(await saved.locator('#location span').textContent(), 'Whispering Woods')
  await saved.tap('[aria-label="Storm Dominion"]')
  await saved.waitForFunction(
    () => document.querySelector('#skills button:last-child em').textContent !== '',
  )
  // The sixth door: the bakehouse stays shut until Kael knocks, then the bell stage begins.
  const seed = (save) => (page) =>
    page.addInitScript((data) => {
      if (!localStorage.getItem('ashen-v1')) localStorage.setItem('ashen-v1', JSON.stringify(data))
    }, save)
  const open = async (save) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true })
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(10000)
    await seed(save)(page)
    await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
    await page.waitForSelector('#hud')
    return page
  }
  const door = await open({
    x: -470,
    y: 100,
    road: 'doors',
    cleared: false,
    finished: false,
    woods: false,
  })
  await door.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('sixth door'),
  )
  await door.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Knock on the sixth door'),
  )
  await door.keyboard.press('f')
  assert.equal(await door.locator('#speaker').textContent(), 'Voice behind the door')
  await door.locator('#next').click()
  await door.locator('#next').click()
  assert.equal(await door.locator('#next').textContent(), 'Step inside')
  await door.locator('#next').click()
  await door.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('bell'),
  )
  await door.close()

  // Holding Guard changes the knock dialogue, and the knock still opens the door.
  const hilt = await open({
    x: -470,
    y: 100,
    road: 'doors',
    cleared: false,
    finished: false,
    woods: false,
  })
  await hilt.keyboard.down('k')
  await hilt.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Knock with the hilt'),
  )
  await hilt.keyboard.up('k')
  await hilt.close()

  // The grave marker can be pulled after the signet, and the pull survives a reload.
  const grave = await open({
    x: 470,
    y: -40,
    woods: true,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await grave.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Pull up the grave marker'),
  )
  await grave.keyboard.press('f')
  await grave.waitForFunction(() =>
    document.querySelector('#notice').textContent.includes('Grave marker pulled up'),
  )
  await grave.reload()
  await grave.waitForSelector('#hud')
  assert.equal(
    JSON.parse(await grave.evaluate(() => localStorage.getItem('ashen-v1'))).markerPulled,
    true,
  )
  await grave.close()

  assert.deepEqual(errors, [])
  console.log('Standalone game passed offline Chromium checks.')
} finally {
  await browser.close()
}
