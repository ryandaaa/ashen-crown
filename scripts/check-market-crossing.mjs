import assert from 'node:assert/strict'
import { existsSync } from 'node:fs'
import { chromium } from 'playwright'
import { MARKET_CAMPAIGN } from '../src/campaignFinalAct.js'
import { pathY } from '../src/campaign.js'
import { WATER_CART, MARKET_LAMPS, marketPoint, cartHandle, marketCart } from '../src/marketCrossing.js'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||
 (existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const yAt=x=>pathY(MARKET_CAMPAIGN.path,x),point=n=>marketPoint(n,yAt)
const url=new URL('../dist/Ashen-Crown.html',import.meta.url).href
const seed={campaign:{chapter:11,beat:7,layout:2}}
const errors=[]
async function open(save,mobile=false){
 const p=await browser.newPage({viewport:mobile?{width:844,height:390}:{width:1280,height:800},
 ...(mobile?{isMobile:true,hasTouch:true}:{}),offline:true,reducedMotion:'reduce'})
 p.setDefaultTimeout(120000)
 p.on('pageerror',e=>errors.push(e.message))
 await p.addInitScript(save=>{
  localStorage.setItem('ashen-v1',JSON.stringify(save))
  const ellipse=CanvasRenderingContext2D.prototype.ellipse
  CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
   if(this.canvas.isConnected&&rx===22&&ry===8)window.marketWalker={x,y}
   return ellipse.call(this,x,y,rx,ry,...args)
  }
 },save)
 await p.goto(url)
 try{await p.waitForSelector('#hud',{timeout:120000})}catch(e){
  if(errors.length)throw e
  await p.reload()
  await p.waitForSelector('#hud',{timeout:120000})
 }
 await p.waitForFunction(()=>!!window.marketWalker)
 await p.clock.install()
 await p.clock.pauseAt(await p.evaluate(()=>Date.now()+5000))
 return p
}
const actor=p=>p.evaluate(()=>window.marketWalker)
const save=p=>p.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
const phase=async p=>(await save(p)).campaign.market||0
const prompt=p=>p.locator('#interact')
const mission=p=>p.locator('#mission span').textContent()
async function press(p){ await p.keyboard.press('f');await p.clock.runFor(100) }
const dist=(a,b)=>Math.hypot(a.x-b.x,(a.y-b.y)*1.4)
async function move(p,target,step=65){
 const a=await actor(p),dx=target.x-a.x,dy=target.y-a.y
 const keys=[...(Math.abs(dx)>3&&Math.abs(dx)>=Math.abs(dy)*.48?[dx>0?'d':'a']:[]),
  ...(Math.abs(dy)>3&&Math.abs(dy)>=Math.abs(dx)*.48?[dy>0?'s':'w']:[])]
 for(const k of keys)await p.keyboard.down(k)
 await p.clock.runFor(step)
 for(const k of keys)await p.keyboard.up(k)
}
async function walk(p,target,done=async()=>false,tolerance=10){
 for(let i=0;i<500;i++){
  if(await done()||dist(await actor(p),target)<tolerance)return
  await move(p,target)
 }
 assert.fail('Cannot reach '+JSON.stringify({target,actor:await actor(p),mission:await mission(p)}))
}
async function shot(p,name){
 if(process.env.ASHEN_MARKET_CROSSING_SHOTS)
  await p.screenshot({path:process.env.ASHEN_MARKET_CROSSING_SHOTS+'-'+name+'.png',timeout:90000})
}
try{
 let p=await open(seed)
 assert.equal(await p.getByRole('button',{name:'Chain Lightning'}).isDisabled(),true)
 // Deliberately approach the light without the cart, north of the parked casks.
 await walk(p,{x:-310,y:yAt(-310)-65})
 const exposed={x:-124,y:yAt(-124)-65}
 for(let i=0;i<50;i++)await move(p,exposed)
 const stopped=await actor(p)
 assert.ok(stopped.x<-170,JSON.stringify(stopped))
 assert.equal(await phase(p),0)
 await shot(p,'inspection')
 const handle=cartHandle(marketCart(0),yAt)
 await walk(p,handle,async()=>await prompt(p).isVisible())
 await press(p)
 await p.keyboard.down('d')
 await p.clock.runFor(100)
 await p.keyboard.up('d')
 assert.match(await mission(p),/water cart’s side handle/)
 await walk(p,handle,async()=>await prompt(p).isVisible())
 await press(p)
 await p.keyboard.down('k')
 await p.clock.runFor(100)
 await shot(p,'cart')
 const dx=(await actor(p)).x-WATER_CART.start
 const end={x:WATER_CART.end+dx+12,y:yAt(WATER_CART.end+dx)+WATER_CART.handle}
 await walk(p,{x:-124,y:yAt(-124)+WATER_CART.handle})
 await shot(p,'cart-shadow')
 await walk(p,end,async()=>await phase(p)===1,2)
 assert.equal(await phase(p),1,JSON.stringify({actor:await actor(p),mission:await mission(p)}))
 const parked=await save(p)
 await p.close()
 p=await open(parked)
 for(const n of [1,2]){
  await walk(p,point(n),async()=>await phase(p)===n+1,4)
  assert.equal(await phase(p),n+1)
 }
 await walk(p,point(3),async()=>await prompt(p).isVisible())
 await shot(p,'cloth-raised')
 await press(p)
 assert.equal(await phase(p),4)
 const lowered=await save(p)
 await p.close()
 p=await open(lowered)
 await shot(p,'cloth-lowered')
 for(const n of [4,5]){
  await walk(p,point(n),async()=>n===5?(await save(p)).campaign.beat===8:await phase(p)===5,4)
 }
 assert.equal((await save(p)).campaign.beat,8)
 await p.close()
 // Real mobile buttons + joystick, including Guard and cart movement.
 p=await open(seed,true)
 const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
 const guard=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
 const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
 const g={id:1,x:guard.x+guard.width/2,y:guard.y+guard.height/2}
 const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
 async function touchWalk(target,done,withGuard=false){
  await touch('touchStart',withGuard?[g,center]:[center])
  await p.clock.runFor(100)
  for(let i=0;i<450&&!(await done());i++){
   const a=await actor(p),dx=target.x-a.x,dy=target.y-a.y,len=Math.max(1,Math.hypot(dx,dy))
   const pos={...center,x:center.x+dx/len*stick.width*.38,y:center.y+dy/len*stick.height*.38}
   await touch('touchMove',withGuard?[g,pos]:[pos])
   await p.clock.runFor(60)
  }
  await touch('touchEnd',[])
  assert.ok(await done(),JSON.stringify({actor:await actor(p),mission:await mission(p)}))
 }
 await touchWalk(handle,async()=>await prompt(p).isVisible())
 await prompt(p).tap()
 await p.clock.runFor(100)
 const notice=await p.locator('#notice').boundingBox(),objective=await p.locator('#mission').boundingBox()
 assert.ok(notice&&objective&&notice.y>=objective.y+objective.height-1,
  JSON.stringify({notice,objective}))
 await shot(p,'touch-notice')
 const touchGrip=(await actor(p)).x-WATER_CART.start
 const touchEnd={x:WATER_CART.end+touchGrip+12,y:yAt(WATER_CART.end+touchGrip)+WATER_CART.handle}
 await touchWalk(touchEnd,async()=>await phase(p)===1,true)
 await shot(p,'touch')
 await p.close()
 assert.deepEqual(errors,[])
 console.log('Market crossings: exposed inspection blocked, physical cart and Guard, cloth lowered, both exact save restores, keyboard and touch passed.')
}finally{await browser.close()}
