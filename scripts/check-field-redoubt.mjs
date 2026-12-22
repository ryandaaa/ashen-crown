import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {FIELD_CAMPAIGN} from '../src/campaignSecondAct.js'
import {REDOUBT_END,REDOUBT_GATE,REDOUBT_TRENCH,redoubtPoint} from '../src/fieldRedoubt.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[],seed={campaign:{chapter:8,layout:2,beat:0}}
const yAt=x=>pathY(FIELD_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?REDOUBT_END:s.redoubt?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_REDOUBT_SHOTS,name)
const target=(s,side)=>redoubtPoint(s.redoubt??{phase:0,lane:0},side,yAt)
async function move(p,goal,extra=[]){
 const pos=(await frame(p)).player,dx=goal.x-pos.x,dy=goal.y-pos.y
 const keys=[...(Math.abs(dx)>3?[dx>0?'d':'a']:[]),...(Math.abs(dy)>3?[dy>0?'s':'w']:[]),...extra]
 for(const k of keys)await p.keyboard.down(k)
 const ms=Math.abs(dx)>3&&Math.abs(dy)>3?Math.max(35,Math.min(160,Math.min(Math.abs(dx),Math.abs(dy))*5)):iso(pos,goal)>45?160:55
 await p.clock.runFor(ms)
 for(const k of keys)await p.keyboard.up(k)
}
function route(game,pos,goal){
 let next=nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,5))
 if(iso(pos,next)<5&&iso(pos,goal)>15){
  next=Array.from({length:8},(_,i)=>({x:pos.x+Math.cos(i*Math.PI/4)*20,y:pos.y+Math.sin(i*Math.PI/4)*14})).filter(q=>game.canStand(q.x,q.y,5)).sort((a,b)=>iso(a,goal)-iso(b,goal))[0]??next
 }
 return next
}
async function walk(p,goal,game,done=async()=>false,r=12){
 let prev=null,still=0
 for(let i=0;i<480;i++){
  if(await done())return
  const pos=(await frame(p)).player
  if(iso(pos,goal)<r)return
  const next=route(game,pos,goal)
  if(prev&&iso(pos,prev)<1)still++;else still=0
  if(still>25)throw Error('Stationary '+JSON.stringify({goal,pos,next,save:await save(p)}))
  prev=pos
  await move(p,next)
 }
 throw Error('Redoubt walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
async function aim(p,foe){
 const {camera:{e,top,w,h}}=await frame(p)
 await p.mouse.move(Math.max(1,Math.min(1279,((foe.x+e)*1280)/w)),Math.max(1,Math.min(799,((foe.y+top-22)*800)/h)))
}
async function fight(p,goal,game,n){
 for(let i=0;i<850&&await phase(p)===n;i++){
  const f=await frame(p),pos=f.player
  const foe=f.shadows.filter(s=>iso(s,pos)>13).sort((a,b)=>iso(a,pos)-iso(b,pos))[0]
  if(!foe){await move(p,route(game,pos,goal));continue}
  await aim(p,foe)
  await p.keyboard.down('j')
  await move(p,iso(pos,foe)>30?route(game,pos,foe):pos,[...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[])])
  await p.keyboard.up('j')
 }
 assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
async function desktopStage(p,n,side){
 const s=await state(p),game=new CampaignGame(s),goal=target(s,side)
 const done=async()=>await phase(p)>n
 assert.equal(await phase(p),n)
 console.log('Redoubt desktop '+n+' '+goal.name)
 if(goal.action==='fight'){
  await walk(p,goal,game,done,90)
  await shot(p,'fight-'+side+'-'+n)
  await fight(p,goal,game,n)
 }else{
  await walk(p,goal,game,done,5)
 }
 assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
async function followCharge(p,game,side,mobile=false){
 const s=await state(p)
 assert.equal(s.redoubt.phase,8)
 assert.equal(s.redoubt.open,false)
 const hide=target(s,side)
 if(mobile){
  const touch=await touchControls(p)
  await touch(hide,async()=>iso((await frame(p)).player,hide)<12||await phase(p)>8)
 }else await walk(p,hide,game,async()=>await phase(p)>8,10)
 let seen=false,openFrame=null
 for(let j=0;j<160&&await phase(p)===8;j++){
  await p.clock.runFor(35)
  const f=await frame(p)
  if(f.riders.length){
   if(!seen)await shot(p,mobile?'rider-touch':'mounted-rider')
   seen=true
   if((await state(p)).redoubt.open)openFrame=f.riders[0]
  }
 }
 assert.equal(await phase(p),9,JSON.stringify({save:await save(p),frame:await frame(p)}))
 assert.equal((await state(p)).redoubt.open,true)
 // The actual rider is observed on the broken side at the moment the
 // opening is committed; no timer-only or button path can unlock it.
 assert.ok(seen,JSON.stringify({save:await save(p),frame:await frame(p)}))
 const f=await frame(p)
 const r=openFrame??f.riders[0]
 assert.ok(r&&r.x<=REDOUBT_GATE.x+5,JSON.stringify({openFrame,f}))
 await shot(p,mobile?'gate-open-touch':'gate-open')
}
try{
 let p=await openCampaign(browser,seed,errors)
 await guard(p)
 let choiceSave
 for(let n=0;n<REDOUBT_END;n++){
  if(n===2)choiceSave=await save(p)
  if(n===5){
   const game=new CampaignGame(await state(p))
   const x=REDOUBT_TRENCH.left-46,o=-72
   await walk(p,{x,y:yAt(x)+o},game,async()=>false,12)
   await p.keyboard.down('d');await p.clock.runFor(250)
   await p.keyboard.press('Space');await p.clock.runFor(350);await p.keyboard.up('d')
   assert.ok((await frame(p)).player.x<REDOUBT_TRENCH.left)
   assert.equal(await phase(p),n)
   await shot(p,'ditch-blocked')
  }
  if(n===7){
   // Approach the closed gap from outside the lure's radius. Dash
   // cannot pass it before the actual mounted body splinters it.
   const game=new CampaignGame(await state(p))
   await walk(p,{x:-2770,y:yAt(-2770)+148},game,async()=>false,10)
   await walk(p,{x:-2580,y:yAt(-2580)+148},game,async()=>false,10)
   await p.keyboard.down('d');await p.clock.runFor(300)
   await p.keyboard.press('Space');await p.clock.runFor(300);await p.keyboard.up('d')
   assert.ok((await frame(p)).player.x<REDOUBT_GATE.x-REDOUBT_GATE.half)
   assert.equal(await phase(p),n)
   assert.equal((await state(p)).redoubt.open,false)
   await shot(p,'gate-closed')
  }
  if(n===8){
   await followCharge(p,new CampaignGame(await state(p)),-1)
   const actual=await save(p);await p.close()
   p=await openCampaign(browser,actual,errors);await guard(p)
   assert.equal(await phase(p),9)
   assert.equal((await state(p)).redoubt.open,true)
  }else await desktopStage(p,n,-1)
  if(n===2)assert.equal((await state(p)).redoubt.lane,-1)
 }
 assert.equal(await phase(p),REDOUBT_END)
 assert.equal((await state(p)).beat,0)
 assert.match(await p.locator('#mission span').textContent(),/Take the sunken wheel track/)
 const complete=await save(p)
 await p.close()
 p=await openCampaign(browser,complete,errors)
 assert.match(await p.locator('#mission span').textContent(),/Take the sunken wheel track/)
 await p.close()

 // Real alternate south-lane fight from the earlier actual save, then
 // use touch from that branch's own checkpoint through ditch and gate.
 p=await openCampaign(browser,choiceSave,errors);await guard(p)
 for(const n of [2,3,4])await desktopStage(p,n,1)
 assert.equal((await state(p)).redoubt.lane,1)
 await shot(p,'south-lane')
 const south=await save(p);await p.close()
 p=await openCampaign(browser,south,errors,true)
 let touch=await touchControls(p)
 for(const n of [5,6,7]){
  const goal=target(await state(p),1)
  console.log('Redoubt touch '+n+' '+goal.name)
  await touch(goal,async()=>await phase(p)>n)
  assert.equal(await phase(p),n+1)
 }
 // The triggering save is itself safe to restore and re-arms the same
 // one-shot rider, with the gate still closed.
 const armed=await save(p)
 assert.equal(armed.campaign.redoubt.open,false)
 await followCharge(p,new CampaignGame(await state(p)),1,true)
 await p.close();p=await openCampaign(browser,armed,errors,true)
 // A slow file startup can already have run the armed rider while the
 // hero is safely positioned. Otherwise observe the replay explicitly.
 if(await phase(p)===8&&!(await state(p)).redoubt.open)
  await followCharge(p,new CampaignGame(await state(p)),1,true)
 else {
  for(let j=0;j<30&&await phase(p)===8;j++)await p.clock.runFor(35)
  assert.equal(await phase(p),9)
  assert.equal((await state(p)).redoubt.open,true)
 }
 touch=await touchControls(p)
 await touch(target(await state(p),1),async()=>await phase(p)===10)
 await shot(p,'opened-crossing-touch')
 assert.equal((await state(p)).redoubt.lane,1)
 assert.deepEqual(errors,[])
 console.log('Redoubt: both actual combat routes, blocked ditch and gate, actual mounted frame opening, exact armed/open/finished saves, keyboard and touch passed.')
}finally{await browser.close()}
