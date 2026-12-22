import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {MARKET_CAMPAIGN} from '../src/campaignFinalAct.js'
import {ARCADE_END,ARCADE_GATE,arcadePoint} from '../src/marketArcade.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,iso,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[],seed={campaign:{chapter:11,layout:2,beat:0}}
const yAt=x=>pathY(MARKET_CAMPAIGN.path,x)
const actor=async p=>(await frame(p)).shadows.at(-1)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?ARCADE_END:s.arcade?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_ARCADE_SHOTS,name)
const target=(s,side)=>arcadePoint(s.arcade??{phase:0,lane:0},side,yAt)
async function move(p,goal){
 const pos=await actor(p),dx=goal.x-pos.x,dy=goal.y-pos.y
 const keys=[...(Math.abs(dx)>3?[dx>0?'d':'a']:[]),...(Math.abs(dy)>3?[dy>0?'s':'w']:[])]
 for(const k of keys)await p.keyboard.down(k)
 const ms=Math.abs(dx)>3&&Math.abs(dy)>3?Math.max(30,Math.min(150,Math.min(Math.abs(dx),Math.abs(dy))*4)):iso(pos,goal)>55?150:45
 await p.clock.runFor(ms)
 for(const k of keys)await p.keyboard.up(k)
}
async function walk(p,goal,game,done=async()=>false,r=12){
 for(let i=0;i<440;i++){
  if(await done())return
  const pos=await actor(p)
  if(iso(pos,goal)<r)return
  let next=nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,5))
  if(iso(pos,next)<5&&iso(pos,goal)>15){
   next=Array.from({length:8},(_,i)=>({x:pos.x+Math.cos(i*Math.PI/4)*20,y:pos.y+Math.sin(i*Math.PI/4)*14})).filter(q=>game.canStand(q.x,q.y,5)).sort((a,b)=>iso(a,goal)-iso(b,goal))[0]??next
  }
  await move(p,next)
 }
 throw Error('Arcade walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
async function touchWalk(p,goal,game,done,r=10){
 const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
 const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
 const send=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 await send('touchStart',[center])
 try{
  for(let i=0;i<440;i++){
   if(await done())return
   const pos=await actor(p)
   if(iso(pos,goal)<r)return
   const next=nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,5))
   const dx=next.x-pos.x,dy=next.y-pos.y,len=Math.max(1,Math.hypot(dx,dy))
   await send('touchMove',[{...center,x:center.x+dx/len*stick.width*.38,y:center.y+dy/len*stick.height*.38}])
   await p.clock.runFor(Math.max(34,Math.min(130,Math.hypot(dx,dy)*4)))
  }
  throw Error('Touch arcade stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
 }finally{await send('touchEnd',[])}
}
try{
 let p=await openCampaign(browser,seed,errors),choiceSave
 for(let n=0;n<ARCADE_END;n++){
  const s=await state(p),game=new CampaignGame(s),goal=target(s,-1)
  const done=async()=>await phase(p)>n
  assert.equal(await phase(p),n)
  console.log('Arcade desktop '+n+' '+goal.name)
  if(n===6){
   // Approach the exposed face instead of the actual sheltered lane.
   const exposed={x:-3410,y:yAt(-3410)+127}
   await walk(p,exposed,game,async()=>false,12)
   await p.keyboard.down('d')
   let inspected=false
   for(let i=0;i<36;i++){
    await p.clock.runFor(80)
    if((await p.locator('#notice').textContent()).includes('inspector sends you back')){inspected=true;break}
   }
   await p.keyboard.up('d')
   assert.ok(inspected,'Exposed lane must trigger real inspection')
   assert.equal(await phase(p),n)
   assert.equal((await state(p)).arcade.lane,-1)
   assert.ok(iso(await actor(p),game.checkpoint())<24)
   await shot(p,'inspection-desktop')
  }
  if(goal.action==='use'){
   await walk(p,goal,game,async()=>false,12)
   await p.keyboard.down('d')
   await p.clock.runFor(400)
   await p.keyboard.press('Space')
   await p.clock.runFor(300)
   await p.keyboard.up('d')
   assert.ok((await actor(p)).x<ARCADE_GATE.x-ARCADE_GATE.half)
   assert.equal(await phase(p),n)
   await shot(p,'closed-wicket')
   await walk(p,goal,game,async()=>false,12)
   assert.match(await prompt(p).textContent(),/Lift the covered wicket latch/)
   await p.keyboard.press('f');await p.clock.runFor(120)
   assert.equal(await phase(p),n+1)
   const actual=await save(p)
   await p.close();p=await openCampaign(browser,actual,errors)
   assert.equal(await phase(p),n+1)
   assert.equal((await state(p)).arcade.lane,-1)
   await shot(p,'open-wicket')
  }else{
   await walk(p,goal,game,done,5)
   assert.ok(await done(),JSON.stringify({n,frame:await frame(p),save:await save(p)}))
   if(n===1){choiceSave=await save(p);assert.equal(choiceSave.campaign.arcade.lane,-1);await shot(p,'north')}
   if(n===5||n===8)await shot(p,'screen-'+n)
  }
 }
 assert.equal((await state(p)).beat,1)
 await p.close()
 p=await openCampaign(browser,seed,errors,true)
 assert.equal(await p.getByRole('button',{name:'Chain Lightning'}).isDisabled(),true)
 // The southern choice leads between the actual basket stall and shop
 // wall; use touch only and retain the exact saves produced by the game.
 for(let n=0;n<5;n++){
  const s=await state(p),game=new CampaignGame(s),goal=target(s,1)
  console.log('Arcade touch '+n+' '+goal.name)
  await touchWalk(p,goal,game,async()=>await phase(p)>n,5)
  assert.equal(await phase(p),n+1)
  if(n===1)assert.equal((await state(p)).arcade.lane,1)
  if(n===3)await shot(p,'basket-lane-touch')
 }
 const southSave=await save(p)
 await p.close();p=await openCampaign(browser,southSave,errors,true)
 assert.equal((await state(p)).arcade.lane,1)
 for(let n=5;n<ARCADE_END;n++){
  const s=await state(p),game=new CampaignGame(s),goal=target(s,1)
  console.log('Arcade touch '+n+' '+goal.name)
  if(goal.action==='use'){
   await touchWalk(p,goal,game,async()=>false,12)
   assert.match(await prompt(p).textContent(),/Lift the covered wicket latch/)
   await prompt(p).tap();await p.clock.runFor(120)
  }else await touchWalk(p,goal,game,async()=>await phase(p)>n,5)
  assert.equal(await phase(p),n+1,JSON.stringify({frame:await frame(p),save:await save(p)}))
  if(n===9)await shot(p,'wicket-touch')
 }
 assert.equal((await state(p)).beat,1)
 assert.deepEqual(errors,[])
 console.log('Arcade: both real routes, visible inspection reset, actual closed/open wicket, exact checkpoint reload and full keyboard/touch traversal passed.')
}finally{await browser.close()}
