import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { CAMPAIGN } from '../src/campaignData.js'
import { pathY } from '../src/campaign.js'
import { BANNER_STOPS, bannerPoint } from '../src/fieldBanner.js'
const executablePath = process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const errors = []
  const open = async(value)=>{
  const page = await browser.newPage({
    viewport: { width: 1280, height: 800 }, offline: true, reducedMotion: 'reduce',
  })
  page.setDefaultTimeout(Number(process.env.ASHEN_BROWSER_TIMEOUT)||120000)
  page.on('pageerror', err => errors.push(err.message))
  await page.addInitScript(value => {
    localStorage.setItem('ashen-v1', JSON.stringify(value))
    // Observe the real rendered guard ellipse and actor shadows; never change game state.
    const ellipse = CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse = function (x,y,rx,ry,...args) {
      if (this.canvas.isConnected && (rx === 22 && ry === 8 || rx === 43 && ry === 47)) {
        const now = performance.now()
        const frame = window.bannerFrame ??= { shadows: [] }
        if (frame.now !== now) { frame.now = now; frame.shadows = [] }
        if (rx === 22) frame.shadows.push({ x, y })
        else {
          frame.player = { x, y: y + 31 }
          const { e, f } = this.getTransform()
          frame.camera = { e, f, w: this.canvas.width, h: this.canvas.height }
        }
      }
      return ellipse.call(this,x,y,rx,ry,...args)
    }
    const fillRect = CanvasRenderingContext2D.prototype.fillRect
    CanvasRenderingContext2D.prototype.fillRect = function(x,y,w,h) {
      if (this.canvas.isConnected && x === -13 && y === -6 && w === 25 && h === 5) {
        const {e,f} = this.getTransform(), frame = window.bannerFrame
        if (frame?.camera) frame.hadda = { x:e-frame.camera.e, y:f-frame.camera.f }
      }
      return fillRect.call(this,x,y,w,h)
    }
  },value)
  await page.goto(new URL('../dist/Ashen-Crown.html', import.meta.url).href)
  await page.waitForSelector('#hud')
  return page
  }
  let page=await open({campaign:{chapter:8,layout:2,beat:5}})
  let mission = page.locator('#mission span')
  const waitMission = str => page.waitForFunction(s=>document.querySelector('#mission span')?.textContent.includes(s),str)
  const saved = () => page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  const frame = () => page.evaluate(()=>window.bannerFrame)
  const dist = (a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const targetOf = mark => bannerPoint(mark,pathY(CAMPAIGN[8].path, mark.x))
  await waitMission('low furrow')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  await page.keyboard.down('k')
  await page.clock.runFor(70)
  const move = async (go, extra=[], threshold=5) => {
    const {player} = await frame()
    assert.ok(player, 'visible Guard ellipse')
    const dx=go.x-player.x, dy=go.y-player.y
    const x=Math.abs(dx)>threshold && Math.abs(dx)>=Math.abs(dy)*.49
    const y=Math.abs(dy)>threshold && Math.abs(dy)>=Math.abs(dx)*.49
    const keys=[...(x?[dx>0?'d':'a']:[]),...(y?[dy>0?'s':'w']:[]),...extra]
    for(const key of keys) await page.keyboard.down(key)
    await page.clock.runFor(70)
    for(const key of keys) await page.keyboard.up(key)
  }
  const walk = async (go, stop) => {
    for(let i=0;i<145;i++) {
      if(await stop()) return
      await move(go)
    }
    assert.fail('Could not reach '+JSON.stringify(go))
  }
  const leave = { x:-78, y:-25 }
  await walk(leave,async()=>dist((await frame()).player,leave)<11)
  assert.match(await mission.textContent(), /Stay beside Hadda/)
  assert.equal((await saved()).rally,undefined)
  const first=targetOf(BANNER_STOPS[0])
  await walk(first,async()=>(await saved()).rally===1)
  assert.equal((await saved()).beat,5)
  if(process.env.ASHEN_BANNER_SCREENSHOT) await page.screenshot({path:process.env.ASHEN_BANNER_SCREENSHOT,timeout:120000})
  await page.keyboard.up('k')
  // Restore the actual save from the completed escorted crossing, in a
  // fresh context so file:// reload does not lose storage or actor state.
  const actual=await page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
  await page.close()
  page=await open(actual)
  mission=page.locator('#mission span')
  assert.equal((await saved()).rally,1)
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  await page.keyboard.down('k')
  await page.clock.runFor(80)
  const second=targetOf(BANNER_STOPS[1])
  assert.ok(dist((await frame()).player, first)<16, 'exact save restore starts at the sheltered furrow')
  // Fight using real keyboard and mouse inputs while keeping Hadda in reach.
  let completed = false
  for(let i=0;i<340;i++) {
    if((await saved()).beat===6) { completed=true; break }
    const f=await frame()
    const p=f.player, h=f.hadda
    const foes=f.shadows.filter(v=>dist(v,p)>15 && (!h||dist(v,h)>21))
    foes.sort((a,b)=>dist(a,p)-dist(b,p))
    const enemy=foes[0]
    if(enemy && f.camera) {
      const {e,f:top,w,h:height}=f.camera
      await page.mouse.move(
        Math.max(1,Math.min(1279,(enemy.x+e)*1280/w)),
        Math.max(1,Math.min(799,(enemy.y+top-28)*800/height))
      )
      await page.keyboard.down('j')
      // KeyJ leaves the cursor in keyboard-aim mode; movement still supplies facing.
    }
    const keys=enemy?[...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[])]:[]
    await move(enemy && dist(enemy,p)>30?enemy:enemy?p: h&&dist(h,p)>130?h:second,keys)
    if(enemy) await page.keyboard.up('j')
  }
  assert.ok(completed, 'cleared the lane and led Hadda to the wagon shelter')
  await page.keyboard.up('k')
  assert.match(await mission.textContent(), /flag that fell/)
  assert.deepEqual(errors,[])
  console.log('Crimson Fields: Hadda stayed behind, resumed escort, restored furrow checkpoint, and crossed the wagon lane after real combat.')
} finally {
  await browser.close()
}
