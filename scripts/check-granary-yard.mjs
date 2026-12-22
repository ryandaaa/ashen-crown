import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {NORTH_CAMPAIGN} from '../src/campaignSecondAct.js'
import {GRANARY_END,GRANARY_GATE,granaryPoint} from '../src/granaryYard.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[],seed={campaign:{chapter:9,layout:2,beat:0}}
const yAt=x=>pathY(NORTH_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?GRANARY_END:s.granary?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_GRANARY_SHOTS,name)
const target=(s,side)=>granaryPoint(s.granary??{phase:0,lane:0},side,yAt)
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
 throw Error('Granary walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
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
 console.log('Granary desktop '+n+' '+goal.name)
 if(goal.action==='fight'){
  await walk(p,goal,game,done,90)
  await shot(p,'fight-'+side+'-'+n)
  await fight(p,goal,game,n)
 }else if(goal.action==='use'||goal.action==='collect'){
  await walk(p,goal,game,async()=>false,12)
  assert.match(await prompt(p).textContent(),goal.action==='collect'?/Lift a sack of flour/:/Lift the loading gate bar/)
  await p.keyboard.press('f');await p.clock.runFor(150)
 }else{
  await walk(p,goal,game,done,5)
 }
 assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
try{
 let p=await openCampaign(browser,seed,errors)
 await guard(p)
 let choiceSave,gateSave
 for(let n=0;n<GRANARY_END;n++){
  if(n===2)choiceSave=await save(p)
  if(n===6){
   const game=new CampaignGame(await state(p))
   // Use real input on the interior ice, well before the next checkpoint.
   await walk(p,{x:-2850,y:yAt(-2850)+120},game,async()=>false,12)
   await p.keyboard.up('k')
   await p.keyboard.down('d');await p.clock.runFor(210);await p.keyboard.up('d')
   // The guard halo (43×47 ellipse) is absent while unguarded; read the
   // actual actor shadow during the no-enemy glide instead of a stale halo.
   const actor=async()=>{const f=await frame(p);return f.shadows.at(-1)}
   const x=(await actor()).x
   await p.clock.runFor(240)
   const drift=(await actor()).x-x
   assert.ok(drift>5,JSON.stringify({drift,frame:await frame(p)}))
   await p.keyboard.down('k');await p.clock.runFor(80)
   const braked=(await actor()).x
   await p.clock.runFor(250)
   assert.ok(Math.abs((await actor()).x-braked)<3,'Guard stops the residual ice slide')
   assert.equal(await phase(p),n)
   await shot(p,'glide-braked')
  }
  if(n===10){
   gateSave=await save(p)
   const game=new CampaignGame(await state(p)),goal=target(await state(p),-1)
   await walk(p,goal,game,async()=>false,12)
   await p.keyboard.down('d');await p.clock.runFor(300)
   await p.keyboard.press('Space');await p.clock.runFor(300);await p.keyboard.up('d')
   assert.ok((await frame(p)).player.x<GRANARY_GATE.x-GRANARY_GATE.half)
   assert.equal(await phase(p),n)
   await shot(p,'closed-gate')
  }
  await desktopStage(p,n,-1)
  if(n===2)assert.equal((await state(p)).granary.lane,-1)
  if(n===10){
   const actual=await save(p);await p.close()
   p=await openCampaign(browser,actual,errors)
   await guard(p)
   assert.equal(await phase(p),11)
   await shot(p,'open-gate')
  }
 }
 assert.equal((await state(p)).beat,1)
 await shot(p,'flour-collected')
 await p.close()

 // Play the other actual lane from the exact earlier produced save, then
 // pick up its resulting checkpoint on touch for the icy loading court.
 p=await openCampaign(browser,choiceSave,errors);await guard(p)
 for(const n of [2,3,4])await desktopStage(p,n,1)
 assert.equal((await state(p)).granary.lane,1)
 await shot(p,'south-lane')
 const south=await save(p);await p.close()
 p=await openCampaign(browser,south,errors,true)
 let touch=await touchControls(p)
 for(const n of [5,6,7,8]){
  const goal=target(await state(p),1)
  console.log('Granary touch '+n+' '+goal.name)
  await touch(goal,async()=>await phase(p)>n)
  assert.equal(await phase(p),n+1)
 }
 await shot(p,'ice-touch')
 await p.close()

 // Continue the real post-battle checkpoint with touch movement and the
 // interaction button. Both the opened gate and flour pickup persist.
 p=await openCampaign(browser,gateSave,errors,true)
 touch=await touchControls(p)
 const latch=target(await state(p),-1)
 await touch(latch,async()=>iso((await frame(p)).player,latch)<15)
 await prompt(p).tap();await p.clock.runFor(150)
 assert.equal(await phase(p),11)
 const actual=await save(p);await p.close()
 p=await openCampaign(browser,actual,errors,true);touch=await touchControls(p)
 await touch(target(await state(p),-1),async()=>await phase(p)===12)
 const flour=target(await state(p),-1)
 await touch(flour,async()=>iso((await frame(p)).player,flour)<15)
 assert.match(await prompt(p).textContent(),/Lift a sack of flour/)
 await prompt(p).tap();await p.clock.runFor(150)
 assert.equal((await state(p)).beat,1)
 await shot(p,'flour-touch')
 assert.deepEqual(errors,[])
 console.log('Granary yard: actual combat on both branches, input-driven ice glide/Guard brake, closed/open gate, exact save restores, real keyboard and touch crossings and flour collection passed.')
}finally{await browser.close()}
