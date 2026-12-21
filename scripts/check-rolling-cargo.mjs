import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { SHIP_LOADS } from '../src/rollingCargo.js'
const executablePath = process.env.CHROMIUM_PATH ||
  (existsSync('/usr/bin/chromium') ? '/usr/bin/chromium' : undefined)
const browser = await chromium.launch({ executablePath })
try {
  const page = await browser.newPage({ viewport:{width:1280,height:800}, offline:true, reducedMotion:'reduce' })
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',err=>errors.push(err.message))
  await page.addInitScript(xs=>{
    if(window.name!=='roll-seeded') {
      window.name='roll-seeded'
      localStorage.setItem('ashen-v1',JSON.stringify({ campaign:{chapter:4,layout:2,beat:12} }))
    }
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args) {
      if(this.canvas.isConnected) {
        if(rx===22&&ry===8) window.rollWalker={x,y}
        if(rx===24&&ry===6&&xs.includes(x)) (window.rollLoads??={})[x]={x,y}
      }
      return ellipse.call(this,x,y,rx,ry,...args)
    }
  },SHIP_LOADS.map(l=>l.x))
  const save=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')).campaign)
  const actor=()=>page.evaluate(()=>window.rollWalker)
  const loads=()=>page.evaluate(()=>window.rollLoads)
  const mission=page.locator('#mission span')
  const interact=page.locator('#interact')
  const waitMission=s=>page.waitForFunction(t=>document.querySelector('#mission span')?.textContent.includes(t),s)
  await page.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
  await waitMission('Lash the')
  await page.waitForFunction(()=>window.rollWalker&&window.rollLoads)
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  const a=(await loads())[SHIP_LOADS[0].x]
  await page.clock.runFor(210)
  const b=(await loads())[SHIP_LOADS[0].x]
  assert.notEqual(a.y,b.y)
  assert.equal((await save()).lash,undefined)
  const dist=(v,w)=>Math.hypot(v.x-w.x,v.y-w.y)
  const secureOne=async()=>{
    await page.keyboard.down('k')
    for(let i=0;i<200;i++){
      if(await interact.isVisible() && (await interact.textContent()).includes('Lash')) {
        await page.keyboard.press('f')
        await page.clock.runFor(105)
        await page.keyboard.up('k')
        return
      }
      const p=await actor(), recorded=await loads(), s=await save()
      const open=SHIP_LOADS.map((l,i)=>s.lash?.[i]==null?recorded[l.x]:null).filter(Boolean)
      open.sort((a,b)=>dist(a,p)-dist(b,p))
      const q=open[0],dx=q.x-p.x,dy=q.y-p.y
      const x=Math.abs(dx)>4&&Math.abs(dx)>=Math.abs(dy)*.45
      const y=Math.abs(dy)>4&&Math.abs(dy)>=Math.abs(dx)*.45
      const keys=[...(x?[dx>0?'d':'a']:[]),...(y?[dy>0?'s':'w']:[])]
      for(const k of keys)await page.keyboard.down(k)
      await page.clock.runFor(50)
      for(const k of keys)await page.keyboard.up(k)
    }
    assert.fail('could not brace a rolling load')
  }
  await secureOne()
  const first=(await save()).lash
  assert.equal(first.filter(v=>v!==null).length,1)
  if(process.env.ASHEN_ROLL_SCREENSHOT)
    await page.screenshot({path:process.env.ASHEN_ROLL_SCREENSHOT,timeout:10000})
  await page.clock.resume()
  await page.reload()
  await waitMission('Lash the')
  await page.waitForFunction(()=>window.rollWalker&&window.rollLoads)
  assert.deepEqual((await save()).lash,first)
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  const held=SHIP_LOADS[first.findIndex(v=>v!==null)]
  const heldY=(await loads())[held.x].y
  await page.clock.runFor(410)
  assert.equal((await loads())[held.x].y,heldY)
  await secureOne()
  await secureOne()
  assert.equal((await save()).beat,13)
  assert.match(await mission.textContent(),/Reach the chart room/)
  assert.deepEqual(errors,[])
  console.log('One Ship: rolling cargo moves, Guard braces it, ties persist on reload, all three loads secured using real keyboard controls.')
} finally { await browser.close() }
