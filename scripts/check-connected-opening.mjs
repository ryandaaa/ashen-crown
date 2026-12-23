import assert from 'node:assert/strict'
import { existsSync, writeFileSync, mkdirSync, readFileSync } from 'node:fs'
import { chromium } from 'playwright'
import { landscape } from '../src/world.js'
import { woodland,arch,entrance,shrine,court } from '../src/woods.js'
import { RoadGame,bell,courier,bakehouse } from '../src/road.js'
import { WoodsGame } from '../src/chapter.js'
import { scout,orders } from '../src/story.js'
import { BANK_POST,STORES_POST,BARRIER,BREACH_ENTRY,BREACH_EXIT } from '../src/outworks.js'
import { WATCH_POST,CART_START,GATE } from '../src/eastwatch.js'
import { TRAIL_POST,RIDGE_POST } from '../src/pilgrimTrail.js'
import { COAST_ROAD } from '../src/ironhold.js'
import { CampaignGame } from '../src/campaign.js'
import { nextWaypoint } from '../src/guidance.js'

// Build the same deterministic collision layouts in the test process for routing,
// never modify the browser's game state. Only canvas observation and input are used.
const mockCanvas=()=>({getContext:()=>new Proxy({}, {get:()=>()=>{},set:()=>true})})
landscape(mockCanvas);woodland(mockCanvas)
const iso=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.55)
const dir=process.env.ASHEN_CONNECTED_QA||'/tmp/ashen-connected-qa'
mkdirSync(dir,{recursive:true})
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const p=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
p.setDefaultTimeout(240000);p.setDefaultNavigationTimeout(240000)
p.on('pageerror',e=>errors.push(e.message))
// Optional recovery uses the exact checkpoint produced by this test, not a fabricated stage.
const resumed=process.env.ASHEN_CONNECTED_RESUME?JSON.parse(readFileSync(process.env.ASHEN_CONNECTED_RESUME,'utf8')):null
await p.addInitScript(checkpoint=>{
 if(checkpoint) localStorage.setItem('ashen-v1',JSON.stringify(checkpoint))
 const ellipse=CanvasRenderingContext2D.prototype.ellipse
 CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
  if(this.canvas.isConnected&&((rx===23&&ry===8)||(rx===22&&ry===8)||(rx===43&&ry===47)||(rx===30&&ry===10))){
   const now=performance.now(),f=(window.connectedFrame??={shadows:[]})
   if(f.now!==now){f.now=now;f.shadows=[];f.cart=null}
   if((rx===23||rx===22)&&ry===8){f.shadows.push({x,y});if(rx===22&&document.body.classList.contains('campaign-unarmed')){f.player={x,y};const {e,f:top}=this.getTransform();f.camera={e,top,w:this.canvas.width,h:this.canvas.height}}}
   else if(rx===43){f.player={x,y:y+31};const {e,f:top}=this.getTransform();f.camera={e,top,w:this.canvas.width,h:this.canvas.height}}
   else if(rx===30&&y===137&&x>=860&&x<=975)f.cart={x,y}
  }
  return ellipse.call(this,x,y,rx,ry,...args)
 }
},resumed?.save??null)
const snap=()=>p.evaluate(()=>({
 save:JSON.parse(localStorage.getItem('ashen-v1')),
 f:window.connectedFrame,
 mission:document.querySelector('#mission span')?.textContent,
 title:document.querySelector('#mission strong')?.textContent,
 loc:document.querySelector('#location span')?.textContent,
 prompt:document.querySelector('#interact')?.hidden?'':document.querySelector('#interact')?.textContent,
 dialog:document.querySelector('#story')?.open,titlecard:document.querySelector('#titlecard')?.open,
 interlude:document.body.classList.contains('interlude'),hud:!document.querySelector('#hud')?.hidden,
 hp:document.querySelector('#hp')?.textContent,notice:document.querySelector('#notice')?.textContent
}))
let simulated=resumed?.simulated??0
async function tick(ms){await p.clock.runFor(ms);simulated+=ms}
async function release(k){await p.keyboard.up(k)}
async function guard(){await release('k');await p.keyboard.down('k');await tick(100)}
async function dialogue(){
 await release('k')
 for(let i=0;i<30;i++){
  const s=await snap()
  if(s.titlecard){await p.locator('#titlecardClose').click({force:true});await tick(150);continue}
  if(!s.dialog){await tick(100);const next=await snap();if(!next.dialog&&!next.titlecard)return;continue}
  console.log('Dialogue:',(await p.locator('#speaker').textContent()))
  await p.locator('#next').click({force:true});await tick(60)
 }
 throw Error('Dialogue stuck '+JSON.stringify(await snap()))
}
const log=async(name,shot=true)=>{
 const s=await snap()
 console.log(name,'sim-ms',simulated,JSON.stringify({save:s.save,pos:s.f?.player,mission:s.mission,hp:s.hp,notice:s.notice,interlude:s.interlude,loc:s.loc}))
 if(shot)await p.screenshot({path:dir+'/'+name+'.png',timeout:240000})
 writeFileSync(dir+'/'+name+'.json',JSON.stringify({name,simulated,...s},null,2))
}
function model(s){
 if(s.save?.campaign)return new CampaignGame(s.save.campaign)
 if(s.save?.woods)return new WoodsGame(s.save.woodsStage||'trail')
 let game=new RoadGame(s.save?.road||'mira')
 if(s.f?.cart&&game.cart)game.cart=s.f.cart
 return game
}
function waypoint(s,goal,r=10){
 const game=model(s),pos=s.f.player
 return nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,r))
}
async function move(s,goal,extras=[],duration){
 const pos=s.f?.player
 assert.ok(pos,'No observed player')
 const dx=goal.x-pos.x,dy=goal.y-pos.y
 const keys=[...(Math.abs(dx)>3&&Math.abs(dx)>=Math.abs(dy)*.48?[dx>0?'d':'a']:[]),...(Math.abs(dy)>3&&Math.abs(dy)>=Math.abs(dx)*.48?[dy>0?'s':'w']:[]),...extras]
 for(const k of keys)await p.keyboard.down(k)
 await tick(duration??(Math.abs(dx)>3&&Math.abs(dy)>3?Math.max(40,Math.min(120,Math.min(Math.abs(dx),Math.abs(dy))*5)):iso(pos,goal)>55?120:60))
 for(const k of keys)await p.keyboard.up(k)
}
async function walk(goal,done,r=20,limit=600){
 let still=0,prev=null
 for(let i=0;i<limit;i++){
  const s=await snap()
  if(done?.(s)||iso(s.f.player,goal)<r)return
  if(s.dialog){await dialogue();await guard();continue}
  const pos=s.f.player
  if(prev&&iso(prev,pos)<.8)still++;else still=0
  if(still>30)throw Error('Walk stationary '+JSON.stringify({goal,s}))
  if(i%100===0)console.log('walk',i,JSON.stringify({goal,pos,mission:s.mission,save:s.save?.road||s.save?.woodsStage}))
  prev=pos
  let next=waypoint(s,goal)
  if(iso(next,pos)<4&&iso(pos,goal)>r){
   const game=model(s)
   next=Array.from({length:8},(_,i)=>({x:pos.x+Math.cos(i*Math.PI/4)*18,y:pos.y+Math.sin(i*Math.PI/4)*13})).filter(q=>game.canStand(q.x,q.y,10)).sort((a,b)=>iso(a,goal)-iso(b,goal))[0]||next
  }
  await move(s,next)
 }
 throw Error('Walk exceeded budget '+JSON.stringify({goal,s:await snap()}))
}
async function action(goal,pattern){
 await walk(goal,s=>pattern.test(s.prompt),35)
 let s=await snap()
 assert.match(s.prompt,pattern,JSON.stringify(s))
 await p.keyboard.press('f');await tick(100)
 await dialogue();await guard()
}
async function fight(goal,done,{limit=1100,stay=null}={}){
 for(let i=0;i<limit;i++){
  const s=await snap()
  if(done(s))return
  if(s.dialog){await dialogue();await guard();continue}
  const pos=s.f.player
  const foes=s.f.shadows.filter(q=>iso(q,pos)>13).sort((a,b)=>iso(a,pos)-iso(b,pos))
  const enemy=foes[0]
  if(i%80===0)console.log('fight',i,JSON.stringify({pos,enemy,mission:s.mission,hp:s.hp,save:s.save?.road||s.save?.woodsStage}))
  let dest=enemy&&iso(enemy,pos)>38?enemy:enemy?pos:goal
  if(stay && iso(dest,stay)>135)dest=stay
  if(enemy){
   const {e,top,w,h}=s.f.camera
   await p.mouse.move(Math.max(1,Math.min(1279,(enemy.x+e)*1280/w)),Math.max(1,Math.min(799,(enemy.y+top-28)*800/h)))
   await p.keyboard.down('j')
  }
  const extras=[...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[])]
  await move(s,iso(dest,pos)>8?waypoint(s,dest):pos,extras,120)
  await p.keyboard.up('j')
 }
 throw Error('Combat exceeded budget '+JSON.stringify(await snap()))
}
const road=stage=>s=>s.save?.road===stage,woods=stage=>s=>s.save?.woodsStage===stage&&s.save?.woods
async function waitState(done,limit=150){
 for(let i=0;i<limit;i++){
  const s=await snap();if(done(s))return
  if(s.dialog)await dialogue();else await tick(250)
 }
 throw Error('Transition stalled '+JSON.stringify(await snap()))
}
async function breadMemory(){
 await release('k')
 await waitState(s=>s.interlude)
 for(let i=0;i<240;i++){
  const s=await snap()
  if(!s.interlude){assert.ok(s.save.interludes?.includes('bread'));await log('13-bread-complete');return}
  if(s.dialog){await dialogue();continue}
  await p.keyboard.down('d');await tick(750);await release('d')
  if(i%20===0)console.log('Bread memory iteration',i)
 }
 throw Error('Bread memory did not end '+JSON.stringify(await snap()))
}
try{
 await p.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
 await p.waitForSelector('#hud');await p.clock.install();await p.clock.pauseAt(await p.evaluate(()=>Date.now()+5000))
 await guard();if(!resumed){await log('00-fresh')
 await action(scout,/Talk to Mira/);await log('01-mira')
 await fight(courier,road('courier'));await log('02-rescued')
 await action(courier,/Help the courier/);await log('03-courier')
 await action(bakehouse,/Knock/);await log('04-door')
 await action(bell,/Ring the storm bell/)
 await fight(bell,road('bridge'),{stay:bell,limit:1600});await log('05-bell-cleared')
 // Real bridge crossing through the diagonal opening.
 await walk({x:365,y:49},null,16);await walk({x:660,y:-78},road('eastwatch-bank'),18)
 await waitState(road('eastwatch-bank'));await log('06-bank')
 await fight(BANK_POST,road('eastwatch-stores'));await log('07-bank-clear')
 await fight(STORES_POST,road('eastwatch-breach'));await log('08-stores-clear')
 await walk({x:BARRIER.x-36,y:BARRIER.y},null,8)
 await p.keyboard.down('d');await tick(80);await p.keyboard.press('Space');await tick(300);await release('d')
 await waitState(s=>['eastwatch-open','eastwatch-watch'].includes(s.save?.road),10)
 if((await snap()).save.road==='eastwatch-open')await walk(BREACH_EXIT,road('eastwatch-watch'),12)
 await waitState(road('eastwatch-watch'));await log('09-stockade')
 await fight(WATCH_POST,road('eastwatch-cart'));await log('10-watch-clear')
 await walk({x:CART_START.x-40,y:CART_START.y},null,8)
 for(let i=0;i<180;i++){
  const s=await snap();if(s.save?.road==='eastwatch-enter')break
  assert.ok(s.f.cart,'Cart expected');await move(s,{x:s.f.cart.x+60,y:CART_START.y},[],100)
 }
 await waitState(road('eastwatch-enter'));await log('11-cart')
 await walk({x:GATE.x+37,y:GATE.y},road('captain'),10);await waitState(road('captain'))
 await fight({x:1080,y:6},road('orders'));await log('12-captain-clear')
 await action(orders,/Read the orders/);await breadMemory()
 await guard()
 await action(arch,/Enter Whispering Woods/);await waitState(s=>s.hud&&s.save?.woods&&s.save?.woodsStage==='trail',400)
 await guard();await log('14-woods-arrival')}else if(resumed.name==='14-woods-arrival'){assert.equal((await snap()).save.woodsStage,'trail');await log('14b-woods-restored')}
 // Restore only an exact prior checkpoint after a harness interruption.
 if(!resumed||resumed.name==='14-woods-arrival'){await fight(TRAIL_POST,woods('trail-ridge'));await log('15-trail-clear')
 await fight(RIDGE_POST,woods('trail-descent'));await log('16-ridge-clear')
 await walk(shrine,woods('shrine'),100);await waitState(woods('shrine'))
 await action(shrine,/Read the oath/);await log('17-oath')
 await walk({x:635,y:146},null,15)
 await walk({x:720,y:164},null,10)
 await walk({x:835,y:146},null,15)
 await fight({x:840,y:-80},woods('oath-yard'));await log('18-ford-clear')
 await fight(court,woods('awakened'));await log('19-yard-clear')
 await action(court,/Face Varric/)
 await fight(court,woods('fallen'),{limit:1600});await log('20-varric-fallen')
 const fallen=(await snap()).save.varric||court
 await action(fallen,/Raise your guard to Varric|Walk up to Varric/)
 await waitState(woods('complete'));await log('21-signet')
 await action(entrance,/Return to Eastwatch/)
 await waitState(s=>s.hud&&!s.save?.woods&&s.save?.woodsStage==='complete',400)
 await guard();await log('22-returned-eastwatch')}else{assert.equal(resumed.name,'22-returned-eastwatch');assert.equal((await snap()).save.woodsStage,'complete');await log('22b-eastwatch-restored')}
 await action(COAST_ROAD,/Take the coast road to Ironhold/)
 await waitState(s=>s.save?.campaign?.memory===2,200)
 await guard();await log('23-river-memory')
 // Varric's memory uses the same campaign objective/real controls. Read the
 // goal from the pure model built from the exact persisted campaign state.
 for(let i=0;i<5;i++){
  const s=await snap()
  assert.equal(s.save.campaign.memory,2);assert.equal(s.save.campaign.beat,i)
  const g=model(s),target=g.target
  console.log('River memory',i,g.beat.name,target)
  if(['use','talk'].includes(g.beat.kind))await action(target,new RegExp(g.beat.name))
  else await walk(target,z=>z.save?.campaign?.beat!==i,25)
  await tick(150)
  await log('23-memory-'+i)
 }
 await dialogue();await waitState(s=>s.save?.area==='ironhold',200)
 await guard();await log('24-ironhold-arrival')
 assert.deepEqual(errors,[])
 console.log('Connected opening: fresh browser input, completed Chapters I–II with Odile memory, two classic portals, signet, river-memory and Ironhold entry. Checkpoint source: '+(resumed?'actual previous test checkpoint':'fresh browser; no save injection')+'. Robot time not human playtime.')
} catch(e){
 try{await log('failure')}catch{}
 console.error(e);process.exitCode=1
} finally{await browser.close()}
