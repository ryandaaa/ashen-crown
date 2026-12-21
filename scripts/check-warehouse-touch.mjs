import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { WAREHOUSE_LATCHES } from '../src/warehouseSluice.js'
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath})
try{
  const page=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(latch=>{
    localStorage.setItem('ashen-v1',JSON.stringify({area:'ironhold',ironholdStage:'chains',woodsStage:'complete',chainsCut:[],x:latch.x-44,y:latch.y,ironholdTasks:{warehousePhase:1,warehouseLatches:[]}}))
  },WAREHOUSE_LATCHES[0])
  await page.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
  await page.waitForFunction(()=>document.querySelector('#mission span')?.textContent.includes('inlet stop-key'))
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  const cdp=await page.context().newCDPSession(page)
  const start=(x,y)=>cdp.send('Input.dispatchTouchEvent',{type:'touchStart',touchPoints:[{x,y}]})
  const end=()=>cdp.send('Input.dispatchTouchEvent',{type:'touchEnd',touchPoints:[]})
  const stick=await page.locator('#joystick').boundingBox()
  assert.ok(stick)
  await start(stick.x+stick.width*.82,stick.y+stick.height/2)
  await page.clock.runFor(110)
  await end()
  const sword=await page.getByRole('button',{name:'Sword combo'}).boundingBox()
  assert.ok(sword)
  await start(sword.x+sword.width/2,sword.y+sword.height/2)
  await page.clock.runFor(450)
  await end()
  const data=await page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
  assert.deepEqual(data.ironholdTasks.warehouseLatches,['inlet'])
  assert.deepEqual(errors,[])
  console.log('Warehouse: touch joystick and sword button cut the inlet stop-key without pointer aim.')
}finally{await browser.close()}
