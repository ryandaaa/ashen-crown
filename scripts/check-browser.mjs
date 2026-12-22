import assert from 'node:assert/strict'
import { copyFileSync, existsSync, mkdirSync, rmSync } from 'node:fs'
import { chromium } from 'playwright'

const path =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath: path })
const timeout = (normal) => Math.max(normal, Number(process.env.ASHEN_BROWSER_TIMEOUT) || 0)
try {
  let page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true })
  const errors = []
  page.on('pageerror', (error) => errors.push(error.message))
  // "Reload" by reopening the game in a fresh tab that starts from the save the game just wrote.
  // A real page.reload() here sometimes came back with an empty localStorage in headless
  // Chromium, which made these checks fail at random without any game bug behind it.
  const reloadAfterSave = async (old, options = { viewport: { width: 1280, height: 800 } }) => {
    await old.waitForTimeout(500)
    const data = await old.evaluate(() => localStorage.getItem('ashen-v1'))
    const url = old.url()
    await old.close()
    const next = await browser.newPage({ ...options, offline: true })
    next.on('pageerror', (error) => errors.push(error.message))
    next.setDefaultTimeout(timeout(10000))
    assert.ok(data, 'game must have produced a checkpoint before reload')
    if (data !== null)
      await next.addInitScript((value) => {
        if (window.name === 'seeded') return
        window.name = 'seeded'
        localStorage.setItem('ashen-v1', value)
      }, data)
    await next.goto(url)
    return next
  }
  page.setDefaultTimeout(timeout(8000))
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForSelector('#hud')
  // Step short intervals so a slow browser cannot overshoot Mira's small interaction radius.
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
  await page.keyboard.down('a')
  for (let i = 0; i < 160 && !(await page.locator('#interact').isVisible()); i++)
    await page.clock.runFor(34)
  await page.keyboard.up('a')
  assert.ok(await page.locator('#interact').isVisible(), 'Mira prompt reached using real controls')
  await page.clock.resume()
  await page.waitForSelector('#interact', { state: 'visible' })
  await page.keyboard.press('f')
  // The dialogue opens on the next game frame, so wait for it instead of reading at once.
  await page.waitForFunction(() => document.querySelector('#speaker')?.textContent === 'Mira')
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
  await page.locator('#creditsBtn').click()
  await page.waitForSelector('#credits[open]')
  const creditsBody = await page.locator('#credits').textContent()
  assert.ok(creditsBody.includes('ryandaaa'))
  assert.ok(creditsBody.includes('Suno'))
  assert.ok(creditsBody.includes('ElevenLabs'))
  assert.ok(creditsBody.includes('Synthesized soundtrack and sound effects'))
  assert.ok(creditsBody.includes('Optional recordings (not included in release packages)'))
  await page.locator('#creditsClose').click()
  await page.waitForSelector('#menu[open]')
  await page.locator('#resume').click()
  await page.keyboard.press('Escape')
  await page.locator('#restart').click()
  await page.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('courier'),
  )
  page = await reloadAfterSave(page)
  await page.waitForSelector('#hud')
  assert.equal(await page.locator('#location span').textContent(), 'Emberfall')
  await page.close()
  // Open a separate page with a save produced before the woods expansion.
  let saved = await browser.newPage({
    viewport: { width: 390, height: 844 },
    offline: true,
    hasTouch: true,
    isMobile: true,
  })
  saved.on('pageerror', (error) => errors.push(error.message))
  saved.setDefaultTimeout(timeout(10000))
  await saved.addInitScript(() => {
    if (window.name !== 'seeded') {
      window.name = 'seeded'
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
  // The objective changes before the portal finishes; the woods save is only written once
  // the crossing finishes and the HUD returns, so wait for both before reloading.
  await saved.waitForFunction(
    () =>
      document.querySelector('#location span').textContent === 'Whispering Woods' &&
      !document.querySelector('#hud').hidden,
  )
  saved = await reloadAfterSave(saved, {
    viewport: { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
  })
  await saved.waitForSelector('#hud')
  assert.equal(await saved.locator('#location span').textContent(), 'Whispering Woods')
  await saved.tap('[aria-label="Storm Dominion"]')
  await saved.waitForFunction(
    () => document.querySelector('#skills button:last-child em').textContent !== '',
  )
  await saved.close()
  // The sixth door: the bakehouse stays shut until Kael knocks, then the bell stage begins.
  const seed = (save) => (page) =>
    // Seed once per tab. window.name survives reloads; localStorage read this early sometimes
    // comes back empty in Chromium, which used to overwrite the game's newer save on reload.
    page.addInitScript((data) => {
      if (window.name === 'seeded') return
      window.name = 'seeded'
      localStorage.setItem('ashen-v1', JSON.stringify(data))
    }, save)
  const open = async (save) => {
    const page = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true })
    page.on('pageerror', (error) => errors.push(error.message))
    page.setDefaultTimeout(timeout(10000))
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
  let grave = await open({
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
  grave = await reloadAfterSave(grave)
  await grave.waitForSelector('#hud')
  assert.equal(
    JSON.parse(await grave.evaluate(() => localStorage.getItem('ashen-v1'))).markerPulled,
    true,
  )
  await grave.close()

  // Chapter 1 replants: finished Chapter 1 save at the bakehouse -> revisit knock -> leave the sword -> swordLeft persists.
  let swordPage = await open({
    x: -480,
    y: 95,
    road: 'orders',
    woods: false,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await swordPage.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Knock on the bakehouse door'),
  )
  await swordPage.keyboard.press('f')
  await swordPage.waitForSelector('#story[open]')
  for (let i = 0; i < 3; i++) await swordPage.locator('#next').click()
  await swordPage.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Leave the sword at the door'),
  )
  // Reload between revisit knock and leaving sword to verify bakehouseRevisited survives reload too.
  swordPage = await reloadAfterSave(swordPage)
  await swordPage.waitForSelector('#hud')
  await swordPage.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Leave the sword at the door'),
  )
  await swordPage.keyboard.press('f')
  await swordPage.waitForSelector('#story[open]')
  assert.equal(
    await swordPage.locator('#story p').textContent(),
    'Your sister carried this to the west gate. It should come home.',
  )
  await swordPage.locator('#next').click()
  await swordPage.waitForFunction(() =>
    document.querySelector('#notice').textContent.includes('The door stays shut.'),
  )
  swordPage = await reloadAfterSave(swordPage)
  await swordPage.waitForSelector('#hud')
  const swordSave = JSON.parse(await swordPage.evaluate(() => localStorage.getItem('ashen-v1')))
  assert.equal(swordSave.bakehouseRevisited, true)
  assert.equal(swordSave.swordLeft, true)
  await swordPage.waitForTimeout(200)
  assert.equal(await swordPage.locator('#interact').isVisible(), false)
  // With the sword left, the bakehouse is drawn shut with the sword layer on top.
  await swordPage.waitForFunction(() =>
    document.querySelector('canvas').dataset.narrative?.split(' ').includes('sword'),
  )
  await swordPage.close()

  // Chapter 1 replants: after the raid the chalked cottage window closes once Kael comes near.
  const near = {
    x: 40,
    y: -40,
    road: 'orders',
    woods: false,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  }
  let shutterPage = await open(near)
  await shutterPage.waitForTimeout(600)
  assert.equal(
    await shutterPage.evaluate(() => document.querySelector('canvas').dataset.narrative),
    '',
  )
  assert.equal(
    JSON.parse(await shutterPage.evaluate(() => localStorage.getItem('ashen-v1'))).shutterClosed,
    undefined,
  )
  await shutterPage.keyboard.down('w')
  await shutterPage.waitForFunction(() =>
    document.querySelector('canvas').dataset.narrative?.includes('shutter'),
  )
  await shutterPage.keyboard.up('w')
  await shutterPage.waitForFunction(
    () => document.querySelector('canvas').dataset.narrative === 'shutter3',
  )
  await shutterPage.waitForFunction(
    () => JSON.parse(localStorage.getItem('ashen-v1')).shutterClosed === true,
  )
  shutterPage = await reloadAfterSave(shutterPage)
  await shutterPage.waitForSelector('#hud')
  assert.equal(
    JSON.parse(await shutterPage.evaluate(() => localStorage.getItem('ashen-v1'))).shutterClosed,
    true,
  )
  // Shut after a reload from the first drawn frame, without playing again.
  await shutterPage.waitForFunction(
    () => document.querySelector('canvas').dataset.narrative === 'shutter3',
  )
  await shutterPage.close()

  // Chapter 1 replants: Mira's post-orders dialogue ends with the doors line.
  const miraAfter = await open({
    x: -189,
    y: 49,
    road: 'orders',
    woods: false,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await miraAfter.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Talk to Mira'),
  )
  await miraAfter.keyboard.press('f')
  await miraAfter.waitForSelector('#story[open]')
  for (let i = 0; i < 3; i++) await miraAfter.locator('#next').click()
  assert.equal(
    await miraAfter.locator('#story p').textContent(),
    'Everyone in Emberfall knows which doors to knock on.',
  )
  await miraAfter.locator('#next').click()
  await miraAfter.close()

  // Chapter 1 replants: courier dialogue includes the two-swords lines.
  const courierPage = await open({
    x: -350,
    y: 103,
    road: 'courier',
    woods: false,
    finished: false,
    cleared: false,
  })
  await courierPage.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Help the courier'),
  )
  await courierPage.keyboard.press('f')
  await courierPage.waitForSelector('#story[open]')
  const courierLines = []
  for (let i = 0; i < 7; i++) {
    courierLines.push(await courierPage.locator('#story p').textContent())
    await courierPage.locator('#next').click()
  }
  assert.ok(courierLines.includes('Two swords on one back. Expecting company?'))
  assert.ok(courierLines.includes('One of them is going home.'))
  await courierPage.close()

  // Chapter 3: old Chapter 2 complete save sees the coast road prompt on Eastwatch's north road.
  const coast = await open({
    x: 1080,
    y: -380,
    woods: false,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await coast.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Take the coast road to Ironhold'),
  )
  await coast.close()

  // Chapter 3: ferry house checkpoint -> Look at her hands -> speaker switches Ferrywoman -> Ilse -> chains stage.
  let ferry = await open({
    x: 345,
    y: -48,
    area: 'ironhold',
    ironholdStage: 'ferry',
    chainsCut: [],
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await ferry.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Speak to the ferrywoman'),
  )
  await ferry.keyboard.press('f')
  assert.equal(await ferry.locator('#speaker').textContent(), 'Ferrywoman')
  for (let i = 0; i < 3; i++) await ferry.locator('#next').click()
  await ferry.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Look at her hands'),
  )
  await ferry.keyboard.press('f')
  const speakers = []
  for (let i = 0; i < 11; i++) {
    speakers.push(await ferry.locator('#speaker').textContent())
    await ferry.locator('#next').click()
  }
  assert.ok(speakers.includes('Ferrywoman'))
  assert.ok(speakers.includes('Ilse'))
  await ferry.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('Cut the inlet stop-key'),
  )
  ferry = await reloadAfterSave(ferry)
  await ferry.waitForSelector('#hud')
  assert.equal(
    JSON.parse(await ferry.evaluate(() => localStorage.getItem('ashen-v1'))).ironholdStage,
    'chains',
  )
  await ferry.close()

  // Chapter 3: lock tower checkpoint (stage run) preserves chainsCut and boards boat to title card.
  const runPage = await open({
    x: 360,
    y: 175,
    area: 'ironhold',
    ironholdStage: 'run',
    chainsCut: ['warehouse', 'crane', 'east'],
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await runPage.waitForFunction(() =>
    document.querySelector('#mission span').textContent.includes('Get back to the ferry steps'),
  )
  await runPage.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes("Board Ilse's boat"),
  )
  await runPage.keyboard.press('f')
  await runPage.waitForSelector('#story[open]')
  for (let i = 0; i < 12; i++) await runPage.locator('#next').click()
  await runPage.waitForSelector('#titlecard[open]')
  assert.equal(await runPage.locator('#titlecardText').textContent(), 'The Third Lantern')
  await runPage.locator('#titlecardClose').click()
  await runPage.waitForFunction(
    () => document.querySelector('#mission strong').textContent === 'The Third Lantern',
  )
  assert.equal(await runPage.locator('#credits').evaluate((e) => e.open), false)
  const runSave = JSON.parse(await runPage.evaluate(() => localStorage.getItem('ashen-v1')))
  assert.deepEqual(runSave.chainsCut, ['warehouse', 'crane', 'east'])
  assert.deepEqual(runSave.campaign, { chapter: 4, memory: 3, beat: 0 })
  await runPage.close()

  // Interlude 1: finishing Chapter 1 triggers Bread Before Midnight automatically.
  let ch1Done = await open({
    x: 967,
    y: 10,
    road: 'orders',
    cleared: true,
    finished: false,
    woods: false,
  })
  await ch1Done.waitForFunction(() =>
    document.querySelector('#interact').textContent.includes('Read the orders'),
  )
  await ch1Done.keyboard.press('f')
  await ch1Done.waitForSelector('#story[open]')
  for (let i = 0; i < 3; i++) await ch1Done.locator('#next').click()
  await ch1Done.waitForFunction(() =>
    document.querySelector('#notice').textContent.includes('complete'),
  )
  await ch1Done.waitForFunction(() => document.body.classList.contains('interlude'), {
    timeout: 6000,
  })
  // Reloading mid-interlude never saves mid-interlude: returns to the present and offers it again.
  ch1Done = await reloadAfterSave(ch1Done)
  await ch1Done.waitForSelector('#hud')
  assert.equal(await ch1Done.evaluate(() => document.body.classList.contains('interlude')), false)
  const midSave = JSON.parse(await ch1Done.evaluate(() => localStorage.getItem('ashen-v1')))
  assert.equal(midSave.interludePending, true)
  assert.equal(midSave.interludes, undefined)

  // Start from Esc menu -> Interludes and complete using ONLY movement key (d) + dialogue Continue.
  await ch1Done.keyboard.press('Escape')
  await ch1Done.waitForSelector('#menu[open]')
  await ch1Done.locator('#playBread').click()
  await ch1Done.waitForFunction(() => document.body.classList.contains('interlude'))

  await ch1Done.keyboard.down('d')
  // The interlude is paced in simulation time; slow software-rendered Chromium
  // can take more wall-clock time than the 65–98 second route. Keep checking
  // actual movement and completion instead of treating a slow frame as a failure.
  const deadline = Date.now() + 180000
  while (Date.now() < deadline) {
    const inInterlude = await ch1Done.evaluate(() => document.body.classList.contains('interlude'))
    if (!inInterlude) break
    const storyOpen = await ch1Done.evaluate(() => document.querySelector('#story').open)
    if (storyOpen) {
      await ch1Done.locator('#next').click()
      await ch1Done.waitForTimeout(80)
      // showDialogue() clears held keys, and Playwright sends repeat=true if down('d') is
      // called while already held, so release before re-pressing.
      if (!(await ch1Done.evaluate(() => document.querySelector('#story').open))) {
        await ch1Done.keyboard.up('d')
        await ch1Done.keyboard.down('d')
      }
    } else {
      await ch1Done.waitForTimeout(100)
    }
  }
  await ch1Done.keyboard.up('d')
  assert.equal(await ch1Done.evaluate(() => document.body.classList.contains('interlude')), false)
  assert.equal(await ch1Done.locator('#notice').textContent(), '')
  ch1Done = await reloadAfterSave(ch1Done)
  await ch1Done.waitForSelector('#hud')
  const afterInterlude = JSON.parse(await ch1Done.evaluate(() => localStorage.getItem('ashen-v1')))
  assert.deepEqual(afterInterlude.interludes, ['bread'])
  assert.equal(afterInterlude.interludePending, undefined)
  assert.ok(Math.abs(afterInterlude.x - 967) < 2)
  assert.ok(Math.abs(afterInterlude.y - 10) < 2)
  await ch1Done.close()

  // Old save past Chapter 1 is NOT forced into the interlude, and Esc menu replay works.
  const oldSave = await open({
    x: 1080,
    y: -380,
    woods: false,
    woodsStage: 'complete',
    finished: true,
    cleared: true,
  })
  await oldSave.waitForTimeout(1900)
  assert.equal(await oldSave.evaluate(() => document.body.classList.contains('interlude')), false)
  await oldSave.keyboard.press('Escape')
  await oldSave.waitForSelector('#menu[open]')
  await oldSave.locator('#playBread').click()
  await oldSave.waitForFunction(() => document.body.classList.contains('interlude'))
  await oldSave.waitForSelector('#story[open]')
  assert.equal(await oldSave.locator('#speaker').textContent(), 'Odile')
  await oldSave.close()

  // file:// HTMLAudioElement playback check using a temporary silent fixture MP3 copied into dist/audio/bgm/.
  const fixtureSrc = new URL('../test/fixtures/silent.mp3', import.meta.url)
  const fixtureDir = new URL('../dist/audio/bgm/', import.meta.url)
  const fixtureDst = new URL('../dist/audio/bgm/bgm_emberfall.mp3', import.meta.url)
  mkdirSync(fixtureDir, { recursive: true })
  copyFileSync(fixtureSrc, fixtureDst)
  try {
    const audioPage = await browser.newPage({ viewport: { width: 1280, height: 800 }, offline: true })
    audioPage.on('pageerror', (error) => errors.push(error.message))
    audioPage.setDefaultTimeout(timeout(10000))
    await audioPage.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
    await audioPage.waitForSelector('#hud')
    // User gesture triggers audio.start() -> HTMLAudioElement playback over file://.
    await audioPage.keyboard.press('d')
    await audioPage.waitForFunction(() => {
      const el = document.querySelector('audio[data-ashen-audio="bgm"]')
      return !!el && !el.paused && !el.error && el.src.includes('bgm_emberfall.mp3')
    })
    const playingInfo = await audioPage.evaluate(() => {
      const el = document.querySelector('audio[data-ashen-audio="bgm"]')
      return { paused: el.paused, hasError: !!el.error, src: el.src }
    })
    assert.equal(playingInfo.paused, false)
    assert.equal(playingInfo.hasError, false)
    assert.ok(playingInfo.src.includes('bgm_emberfall.mp3'))
    await audioPage.close()
  } finally {
    rmSync(fixtureDst, { force: true })
  }

  assert.deepEqual(errors, [])
  console.log('Standalone game passed offline Chromium checks.')
} finally {
  await browser.close()
}
