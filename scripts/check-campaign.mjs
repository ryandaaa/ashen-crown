import {watchMark} from '../src/watchBell.js'
import {menderMark} from '../src/menderYard.js'
import {redoubtMark} from '../src/fieldRedoubt.js'
import {granaryMark} from '../src/granaryYard.js'
import {arcadeMark} from '../src/marketArcade.js'
import assert from 'node:assert/strict'
import { existsSync, mkdirSync } from 'node:fs'
import { resolve } from 'node:path'
import { chromium } from 'playwright'
import { CAMPAIGN, ROMAN } from '../src/campaignData.js'
import { SETPIECES } from '../src/setpieces.js'
import { FIELD_STOPS } from '../src/fieldCharge.js'
import { PUBLIC_STOPS } from '../src/publicApproach.js'
import { NAVE_STOPS } from '../src/naveScreen.js'
const executablePath =
  process.env.CHROMIUM_PATH || (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
const artwork = process.env.ASHEN_SCREENSHOTS
if (artwork) mkdirSync(artwork, { recursive: true })
const url = new URL('../dist/Ashen-Crown.html', import.meta.url).href
const errors = []
const open = async (save, mobile = false) => {
  for(let attempt=0;attempt<2;attempt++){
    const page = await browser.newPage({
      offline: true,
      viewport: mobile ? { width: 390, height: 844 } : { width: 1280, height: 800 },
      ...(mobile ? { isMobile: true, hasTouch: true, reducedMotion: 'reduce' } : {}),
    })
    page.on('pageerror', (err) => errors.push(err.message))
    page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT)||120000)
    await page.addInitScript((value) => {
      localStorage.setItem('ashen-v1', JSON.stringify(value))
    }, save)
    try{
      await page.goto(url)
      await page.waitForSelector('#hud', { timeout: 120000 })
      return page
    }catch(error){
      const detail=await page.locator('body').innerText().catch(()=>'(unavailable)')
      console.log('Campaign startup retry',save.campaign,detail.slice(0,300))
      await page.close()
      if(errors.length||attempt===1)throw error
    }
  }
}
const snapshot = async (page, name) => {
  if (artwork) await page.screenshot({ path: resolve(artwork, name + '.png') })
}
const saved = async (page) => page.evaluate(() => JSON.parse(localStorage.getItem('ashen-v1')))
try {
  for (const chapter of [4, 5, 6, 7, 8, 9, 10, 11, 12]) {
    console.log('Campaign entry',chapter)
    const data = CAMPAIGN[chapter]
    let page = await open({ campaign: { chapter, beat: 0 } }, chapter === 11)
    const title = 'Chapter ' + ROMAN[chapter] + ' · ' + data.title
    assert.equal(await page.locator('#mission strong').textContent(), title)
    const intro = chapter === 5 ? watchMark({phase:0,bell:0}).name
      : chapter === 8
      ? redoubtMark({phase:0,lane:0}).name
      : chapter === 10 ? menderMark({phase:0,lane:0}).name
      : chapter === 9 ? granaryMark({phase:0,lane:0}).name
      : chapter === 11 ? arcadeMark({phase:0,lane:0}).name
      : chapter === 6 ? NAVE_STOPS[0].name
      : chapter === 12 ? PUBLIC_STOPS[0].name
      : SETPIECES[chapter+':0']?.[0].name ?? data.beats[0].name
    assert.equal(await page.locator('#mission span').textContent(), intro)
    if (chapter === 11)
      assert.equal(await page.getByRole('button', { name: 'Chain Lightning' }).isDisabled(), true)
    await snapshot(page, 'chapter-' + chapter)
    if (chapter === 4) {
      // Step only until the actual prompt is visible. On a slow headless browser an
      // unbounded key hold can overshoot the cleat before Playwright releases it.
      await page.clock.install()
      await page.clock.pauseAt(await page.evaluate(() => Date.now() + 5000))
      const prompt = page.locator('#interact')
      await page.keyboard.down('d')
      for (let i = 0; i < 40 && !(await prompt.isVisible()); i++) {
        await page.clock.runFor(34)
      }
      await page.keyboard.up('d')
      assert.ok(await prompt.isVisible())
      await page.keyboard.press('f')
      await page.clock.runFor(100)
      const actual=await saved(page)
      assert.equal(actual.campaign.circuit, 1)
      // Restore the exact checkpoint produced by the player's input in a
      // fresh offline context; file:// reload storage varies in Chromium.
      await page.close()
      page=await open(actual)
      assert.equal((await saved(page)).campaign.circuit, 1)
      assert.match(await page.locator('#mission span').textContent(), /deck cleat/)
    }
    await page.close()
  }

  const final = await open({ campaign: { chapter: 12, memory: 12, beat: 5 } })
  await final.keyboard.press('f')
  await final.waitForSelector('#titlecard[open]')
  await final.locator('#titlecardClose').click()
  await final.waitForSelector('#credits[open]')
  assert.match(await final.locator('#credits').textContent(), /ryandaaa/)
  assert.match(await final.locator('#credits').textContent(), /Synthesized soundtrack and sound effects/)
  assert.match(await final.locator('#credits').textContent(), /Optional recordings \(not included in release packages\)/)
  assert.equal((await saved(final)).creditsSeen, true)
  await snapshot(final, 'ending-credits')
  await final.close()
  assert.deepEqual(errors, [])
  console.log(
    'Campaign browser checks passed: nine chapter entries, mobile unarmed mode, Chapter IV exact checkpoint restore, ending credits.',
  )
} finally {
  await browser.close()
}
