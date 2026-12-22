import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {MENDER_CAMPAIGN} from '../src/campaignFinalAct.js'
import {MENDER_END,MENDER_BRIDGE as b,MENDER_SLIDE,MENDER_CROSS,menderPoint} from '../src/menderYard.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[],seed={campaign:{chapter:10,layout:2,beat:0}}
const yAt=x=>pathY(MENDER_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>0?MENDER_END:s.mender?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_MENDER_SHOTS,name)
const target=(s,side)=>menderPoint(s.mender??{phase:0,lane:0,offset:b.from},side,yAt)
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
 throw Error('Mender walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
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
 console.log('Mender desktop '+n+' '+goal.name)
 if(goal.action==='fight'){
  await walk(p,goal,game,done,90)
  await shot(p,'fight-'+side+'-'+n)
  await fight(p,goal,game,n)
 }else await walk(p,goal,game,done,5)
 assert.equal(await phase(p),n+1,JSON.stringify({n,frame:await frame(p),save:await save(p)}))
}
try{
 let p=await openCampaign(browser,seed,errors)
 await guard(p)
 let choiceSave,partial
 for(let n=0;n<MENDER_END;n++){
  if(n===2)choiceSave=await save(p)
  if(n===MENDER_SLIDE){
   const s=await state(p),g=new CampaignGame(s)
   const handle={x:b.handle,y:yAt(b.handle)+s.mender.offset}
   await walk(p,handle,g,async()=>false,5)
   const initial=(await state(p)).mender.offset
   await p.clock.runFor(500)
   assert.equal((await state(p)).mender.offset,initial)
   await shot(p,'bridge-before')
   // Move the real bridge halfway, then restore the exact save it produced.
   await walk(p,{x:b.handle,y:yAt(b.handle)-12},g,async()=>false,5)
   partial=await save(p)
   assert.ok(partial.campaign.mender.offset>b.from+45&&partial.campaign.mender.offset<b.to-45)
   await shot(p,'bridge-partial')
   await p.close()
   p=await openCampaign(browser,partial,errors);await guard(p)
   assert.deepEqual((await state(p)).mender,partial.campaign.mender)
   const after=new CampaignGame(await state(p))
   await walk(p,{x:b.handle,y:yAt(b.handle)+b.to+14},after,async()=>await phase(p)===MENDER_CROSS,5)
   assert.equal(await phase(p),MENDER_CROSS)
   assert.equal((await state(p)).mender.offset,b.to)
   await shot(p,'bridge-aligned')
   const aligned=await save(p)
   await p.close();p=await openCampaign(browser,aligned,errors);await guard(p)
   assert.deepEqual((await state(p)).mender,aligned.campaign.mender)
   continue
  }
  await desktopStage(p,n,-1)
 }
 assert.equal(await phase(p),MENDER_END)
 const actual=await save(p)
 await p.close();p=await openCampaign(browser,actual,errors);await guard(p)
 assert.equal(await phase(p),MENDER_END)
 const game=new CampaignGame(await state(p))
 await walk(p,game.target,game,async()=>false,10)
 assert.match(await prompt(p).textContent(),/Read the tailor’s chalk beside the shutter/)
 await p.keyboard.press('f');await p.clock.runFor(140)
 assert.equal((await state(p)).circuit,1)
 assert.equal((await state(p)).mender.phase,MENDER_END)
 await p.close()
 p=await openCampaign(browser,choiceSave,errors);await guard(p)
 await desktopStage(p,2,1);await desktopStage(p,3,1)
 assert.equal((await state(p)).mender.lane,1)
 await p.close()
 p=await openCampaign(browser,partial,errors,true)
 let touch=await touchControls(p)
 await touch({x:b.handle,y:yAt(b.handle)+b.to+14},async()=>await phase(p)===MENDER_CROSS)
 assert.equal((await state(p)).mender.offset,b.to)
 await shot(p,'bridge-touch')
 const goal=target(await state(p),-1)
 await touch(goal,async()=>await phase(p)===MENDER_CROSS+1)
 assert.equal(await phase(p),MENDER_CROSS+1)
 await shot(p,'landing-touch')
 assert.deepEqual(errors,[])
 console.log('Mender yard: both actual combat routes, bridge idle/guard displacement, exact partial/aligned/finished saves, keyboard, touch and old shop passed.')
}finally{await browser.close()}
