import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame} from '../src/campaign.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,iso,screenshot,touchControls} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const state=async p=>(await save(p)).campaign
const shot=(p,name)=>screenshot(p,process.env.ASHEN_SHIP_SHOTS,name)
const model=async p=>new CampaignGame(await state(p))
const prompt=p=>p.locator('#interact')
async function guard(p){await p.keyboard.up('k');await p.keyboard.down('k');await p.clock.runFor(100)}
async function move(p,goal,extras=[]){
  const {player:pos}=await frame(p),dx=goal.x-pos.x,dy=goal.y-pos.y
  const keys=[...(Math.abs(dx)>3&&Math.abs(dx)>=Math.abs(dy)*.48?[dx>0?'d':'a']:[]),...(Math.abs(dy)>3&&Math.abs(dy)>=Math.abs(dx)*.48?[dy>0?'s':'w']:[]),...extras]
  for(const k of keys)await p.keyboard.down(k)
  const duration=keys.length>0&&Math.abs(dx)>3&&Math.abs(dy)>3?Math.max(40,Math.min(145,Math.min(Math.abs(dx),Math.abs(dy))*5)):iso(pos,goal)>55?135:55
  await p.clock.runFor(duration)
  for(const k of keys)await p.keyboard.up(k)
}
const route=(g,pos,goal)=>nextWaypoint(pos,goal,(x,y)=>!g.canStand(x,y,5))
async function walk(p,g,done,goal=g.target){
  for(let i=0;i<500;i++){
    if(await done())return
    const pos=(await frame(p)).player
    const next=route(g,pos,goal)
    await move(p,next)
  }
  throw Error('Ship route stalled '+JSON.stringify({goal,state:await state(p),frame:await frame(p)}))
}
async function aim(p,q){
  const {camera:{e,top,w,h}}=await frame(p)
  await p.mouse.move(Math.max(1,Math.min(1279,(q.x+e)*1280/w)),Math.max(1,Math.min(799,(q.y+top-22)*800/h)))
}
async function fight(p,g,n){
  for(let i=0;i<1000;i++){
    if((await state(p)).beat>n)return
    const f=await frame(p),pos=f.player
    const enemy=f.shadows.filter(q=>iso(q,pos)>13).sort((a,b)=>iso(a,pos)-iso(b,pos))[0]
    const q=enemy??g.target
    if(i%5===0&&n===9)await aim(p,g.target)
    else if(enemy)await aim(p,enemy)
    if(enemy)await p.keyboard.down('j')
    await move(p,iso(pos,q)>35?route(g,pos,q):pos,[
      ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[])
    ])
    await p.keyboard.up('j')
  }
  throw Error('Ship combat stalled '+JSON.stringify({state:await state(p),frame:await frame(p)}))
}
async function speak(p){
  await p.keyboard.up('k')
  for(let i=0;i<20;i++){
    if(!await p.locator('#story').evaluate(el=>el.open))break
    await p.locator('#next').click({force:true});await p.clock.runFor(100)
  }
  await guard(p)
}
try{
  // Seed once at the cargo stair. All following desktop objectives and
  // the weather transition are driven by actual input on the offline build.
  let p=await openCampaign(browser,{campaign:{chapter:4,layout:2,beat:4}},errors)
  await guard(p)
  let pumpSave
  for(let n=4;n<=9;n++){
    const g=await model(p);assert.equal(g.index,n);console.log(n,g.beat.name)
    const done=async()=>(await state(p)).beat>n
    if(n===4){
      await walk(p,g,done)
      await shot(p,'ladder')
    }else if(n===5||n===6||n===8){
      await walk(p,g,async()=>await prompt(p).isVisible())
      await shot(p,'action-'+n)
      await p.keyboard.press('f');await p.clock.runFor(150)
      await speak(p)
      assert.ok(await done(),JSON.stringify(await state(p)))
      if(n===5)pumpSave=await save(p)
    }else{
      // Let the actual squad spawn; combat, including the copper braid,
      // advances only after its genuine victory conditions are satisfied.
      await walk(p,g,async()=>iso((await frame(p)).player,g.target)<95)
      await shot(p,'combat-'+n)
      await fight(p,g,n)
    }
    assert.ok(await done())
  }
  await shot(p,'mast-cleared');await p.close()
  assert.equal(pumpSave.campaign.beat,6)
  p=await openCampaign(browser,pumpSave,errors,true)
  assert.deepEqual((await save(p)).campaign,pumpSave.campaign)
  const g=await model(p),touch=await touchControls(p)
  await touch(g.target,async()=>await prompt(p).isVisible())
  await shot(p,'mobile-pump')
  await prompt(p).tap();await p.clock.runFor(150)
  assert.equal((await state(p)).beat,7)
  await p.close();assert.deepEqual(errors,[])
  console.log('Ship: real ladder, pump handle pickup/fitting, lower passage battle, chalk, copper braid and mast battle complete; exact pump checkpoint restored and fitted with touch.')
}finally{await browser.close()}
