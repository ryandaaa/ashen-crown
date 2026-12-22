import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { pathY } from '../src/campaign.js'
import { WEST_GATE_CAMPAIGN } from '../src/campaignFinalAct.js'
import { ROYAL_STOPS, ROYAL_SPANS, royalPoint } from '../src/royalStair.js'
import { openCampaign, frame, save, iso, guard, drive, touchControls, screenshot } from './observe-campaign.mjs'

const browser=await chromium.launch({
  executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined),
})
const errors=[]
const point=p=>royalPoint(p,x=>pathY(WEST_GATE_CAMPAIGN.path,x))
const interact=p=>p.locator('#interact')
const phase=async p=>(await save(p)).campaign.royal??0
const beat=async p=>(await save(p)).campaign.beat
const shot=(p,s)=>screenshot(p,process.env.ASHEN_ROYAL_SHOTS,s)
const seed={campaign:{chapter:12,layout:2,beat:11}}
async function walkNear(p,walk,pin,range=10){
  await walk(point(pin),async()=>iso((await frame(p)).player,point(pin))<range)
}
async function cross(p,walk,n){
  const spec=ROYAL_STOPS[n], s=ROYAL_SPANS[spec.span]
  await walkNear(p,walk,{x:s.left-23,offset:s.offset})
  await walk(point(spec),async()=>await phase(p)===n+1)
}
async function use(p,walk,n,mobile){
  const spec=ROYAL_STOPS[n]
  await walk(point(spec),async()=>await interact(p).isVisible()&&(await interact(p).textContent()).includes(spec.name))
  if(mobile)await interact(p).tap()
  else await p.keyboard.press('f')
  await p.clock.runFor(100)
  assert.equal(await phase(p),n+1)
}
async function attemptDash(p,pin,edge,dir='d'){
  await walkNear(p,(goal,done)=>drive(p,goal,done),pin)
  await p.keyboard.up('k')
  await p.keyboard.down(dir)
  await p.clock.runFor(200)
  await p.keyboard.press('Space')
  await p.clock.runFor(420)
  await p.keyboard.up(dir)
  await guard(p)
  const x=(await frame(p)).player.x
  assert.ok(dir==='d'? x<edge : x>edge, 'missing deck must not admit Flash Step')
}
try{
  let p=await openCampaign(browser,seed,errors)
  await guard(p)
  const walk=(goal,done)=>drive(p,goal,done)
  const west=ROYAL_SPANS[0], east=ROYAL_SPANS[1]
  await attemptDash(p,{x:west.left-28,offset:west.offset},west.left)
  assert.equal(await phase(p),0)
  await shot(p,'west-up')
  await use(p,walk,0,false)
  await attemptDash(p,{x:west.left-28,offset:40},west.left)
  await cross(p,walk,1)
  await use(p,walk,2,false)
  const transfer=await save(p)
  await p.close()
  p=await openCampaign(browser,transfer,errors)
  await guard(p)
  assert.equal(await phase(p),3)
  await attemptDash(p,{x:west.right+29,offset:west.offset},west.right,'a')
  await shot(p,'west-locked')
  await cross(p,walk,3)
  await use(p,walk,4,false)
  await shot(p,'public-stair')
  const publicSave=await save(p)
  await p.close()
  p=await openCampaign(browser,publicSave,errors)
  await guard(p)
  await walk(point(ROYAL_STOPS[5]),async()=>await beat(p)===12)
  const door=WEST_GATE_CAMPAIGN.beats[13]
  await walk(WEST_GATE_CAMPAIGN.beats[12],async()=>await beat(p)===13)
  await walk(door,async()=>await interact(p).isVisible()&&(await interact(p).textContent()).includes(door.name))
  await p.keyboard.press('f')
  await p.clock.runFor(100)
  assert.equal(await p.locator('#speaker').textContent(),'King Edrean')
  await p.locator('#next').click({force:true})
  await p.clock.runFor(100)
  assert.equal(await p.locator('#speaker').textContent(),'Kael')
  await p.locator('#next').click({force:true})
  await p.clock.runFor(120)
  assert.match(await p.locator('#titlecard').textContent(),/Locked Barracks/)
  await p.close()

  p=await openCampaign(browser,seed,errors,true)
  const touch=await touchControls(p)
  await use(p,touch,0,true)
  await cross(p,touch,1)
  await use(p,touch,2,true)
  await cross(p,touch,3)
  await use(p,touch,4,true)
  await touch(point(ROYAL_STOPS[5]),async()=>await beat(p)===12)
  await shot(p,'touch-open')
  assert.deepEqual(errors,[])
  console.log('Royal stair: physical spans, transfer, exact saves, unchanged king dialogue, keyboard and touch passed')
}finally{
  await browser.close()
}
