import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {BEACON_CAMPAIGN} from '../src/beaconCathedral.js'
import {WATCH_END,WATCH_RING,WATCH_CROSS,WATCH_EXIT,watchPoint,watchPost,watchInvestigation} from '../src/watchBell.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[],seed={campaign:{chapter:5,layout:2,beat:0}}
const yAt=x=>pathY(BEACON_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?WATCH_END:s.watch?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_WATCH_SHOTS,name)
const target=(s,side)=>watchPoint(s.watch??{phase:0,bell:0,mask:0,rung:false},side,yAt)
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
 throw Error('Watch walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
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


async function desktopStage(p,n,side=-1){
 const s=await state(p),game=new CampaignGame(s),goal=target(s,side)
 const done=async()=>await phase(p)>n
 assert.equal(await phase(p),n)
 console.log('Watch desktop '+n+' '+goal.name)
 if(goal.action==='fight'){
  await walk(p,goal,game,done,90)
  await shot(p,'fight-'+n)
  await fight(p,goal,game,n)
 }else{
  await walk(p,goal,game,done,5)
  for(let i=0;i<60&&!await done();i++)await p.clock.runFor(80)
 }
 assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
const positions=async p=>{
 const f=await frame(p)
 return f.shadows.filter(x=>iso(x,f.player)>13)
}
async function ringDesktop(p,side){
 const g=new CampaignGame(await state(p)),goal=target(await state(p),side)
 await walk(p,goal,g,async()=>false,12)
 assert.match(await prompt(p).textContent(),side<0?/Ring the north bell/:/Ring the south bell/)
 const before=await positions(p)
 for(let id=0;id<2;id++){
  const spot=watchPost(id,yAt)
  assert.ok(before.some(e=>iso(e,spot)<9))
 }
 await shot(p,'bell-before')
 await p.keyboard.press('f');await p.clock.runFor(100)
 assert.equal(await phase(p),WATCH_RING+1)
 const actual=await save(p)
 assert.equal(actual.campaign.watch.bell,side)
 assert.equal(actual.campaign.watch.rung,true)
 await p.clock.runFor(300)
 const moved=await positions(p)
 for(let id=0;id<2;id++){
  const origin=watchPost(id,yAt),goal=watchInvestigation(side,id,yAt)
  assert.ok(moved.some(e=>iso(e,origin)>12&&iso(e,goal)<iso(origin,goal)-10),'sentry must physically approach the ringing bell')
 }
 await shot(p,'bell-ringing')
 return actual
}
try{
 let p=await openCampaign(browser,seed,errors)
 await guard(p)
 for(let n=0;n<WATCH_RING;n++)await desktopStage(p,n)
 const choiceSave=await save(p)
 const ringSave=await ringDesktop(p,-1)
 await p.close();p=await openCampaign(browser,ringSave,errors);await guard(p)
 assert.deepEqual((await state(p)).watch,ringSave.campaign.watch)
 for(let n=WATCH_RING+1;n<=WATCH_CROSS;n++)await desktopStage(p,n)
 const acrossSave=await save(p)
 assert.equal(acrossSave.campaign.watch.mask,0,'both distracted guards still alive')
 assert.equal(acrossSave.campaign.watch.phase,WATCH_EXIT)
 // Restore settled guards at their real destination, not at the post.
 await p.close();p=await openCampaign(browser,acrossSave,errors);await guard(p)
 const arrived=await positions(p)
 for(let id=0;id<2;id++)assert.ok(arrived.some(e=>iso(e,watchInvestigation(-1,id,yAt))<9))
 await shot(p,'opposite-route')
 for(let n=WATCH_EXIT;n<WATCH_END;n++)await desktopStage(p,n)
 const finish=await save(p)
 assert.equal(finish.campaign.watch.mask,0)
 await p.close();p=await openCampaign(browser,finish,errors);await guard(p)
 const old=new CampaignGame(await state(p))
 await walk(p,old.target,old,async()=>false,10)
 assert.match(await prompt(p).textContent(),/Open the low beacon’s windward shutter/)
 await p.keyboard.press('f');await p.clock.runFor(140)
 assert.equal((await state(p)).circuit,1)
 await p.close()

 // Reuse the true checkpoint to fight instead of ringing either bell.
 p=await openCampaign(browser,choiceSave,errors);await guard(p)
 let g=new CampaignGame(await state(p))
 await walk(p,watchPost(0,yAt),g,async()=>false,80)
 await fight(p,watchPost(0,yAt),g,WATCH_RING)
 assert.equal((await state(p)).watch.mask,3)
 assert.equal((await state(p)).watch.rung,false)
 await shot(p,'watch-defeated')
 await p.close()

 // Physical controls in touch emulation: choose the other bell, then take
 // the opposite lane and cross without attacking either watchman.
 p=await openCampaign(browser,choiceSave,errors,true)
 let touch=await touchControls(p)
 let goal=target(await state(p),1)
 await touch(goal,async()=>iso((await frame(p)).player,goal)<14)
 assert.match(await prompt(p).textContent(),/Ring the south bell/)
 await prompt(p).tap();await p.clock.runFor(140)
 assert.equal((await state(p)).watch.bell,1)
 await shot(p,'south-bell-touch')
 for(let n=WATCH_RING+1;n<=WATCH_EXIT;n++){
  goal=target(await state(p),1)
  await touch(goal,async()=>await phase(p)>n)
  assert.equal((await state(p)).watch.mask,0)
 }
 await shot(p,'opposite-touch')
 assert.deepEqual(errors,[])
 console.log('Watch bells: actual guards move to the selected bell, two distraction routes (both alive), real defeat alternative, exact ring/crossed/finished saves, keyboard/touch and old beacon passed.')
}finally{await browser.close()}
