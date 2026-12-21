import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {WATCH_POST,CART_START,CART_PLATE,GATE} from '../src/eastwatch.js'
const executablePath=process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)
const browser=await chromium.launch({executablePath})
try {
  const page=await browser.newPage({viewport:{width:1280,height:800},offline:true,reducedMotion:'reduce'})
  page.setDefaultTimeout(90000)
  const errors=[]
  page.on('pageerror',e=>errors.push(e.message))
  await page.addInitScript(()=>{
    if(window.name!=='eastwatch-seeded'){
      window.name='eastwatch-seeded'
      localStorage.setItem('ashen-v1',JSON.stringify({road:'bridge',x:602,y:-71}))
    }
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
      if(this.canvas.isConnected){
        const now=performance.now(),f=window.eastFrame??={shadows:[]}
        if(rx===23&&ry===8||rx===43&&ry===47){
          if(f.now!==now){f.now=now;f.shadows=[]}
          if(rx===23)f.shadows.push({x,y})
          else {
            f.player={x,y:y+31}
            const {e,f:top}=this.getTransform()
            f.camera={e,top,w:this.canvas.width,h:this.canvas.height}
          }
        }
        if(rx===30&&ry===10&&x>=860&&x<=975&&y===137)f.cart={x,y}
      }
      return ellipse.call(this,x,y,rx,ry,...args)
    }
  })
  const saved=()=>page.evaluate(()=>JSON.parse(localStorage.getItem('ashen-v1')))
  const frame=()=>page.evaluate(()=>window.eastFrame)
  const dist=(a,b)=>Math.hypot(a.x-b.x,a.y-b.y)
  const mission=page.locator('#mission span')
  const waitMission=s=>page.waitForFunction(str=>document.querySelector('#mission span')?.textContent.includes(str),s)
  await page.goto(new URL('../dist/Ashen-Crown.html',import.meta.url).href)
  await page.waitForSelector('#hud')
  await page.clock.install()
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  await page.keyboard.down('k')
  await page.clock.runFor(70)
  const move=async(goal,extra=[],threshold=5)=>{
    const f=await frame(),p=f.player
    assert.ok(p)
    const dx=goal.x-p.x,dy=goal.y-p.y
    const x=Math.abs(dx)>threshold&&Math.abs(dx)>=Math.abs(dy)*.48
    const y=Math.abs(dy)>threshold&&Math.abs(dy)>=Math.abs(dx)*.48
    const keys=[...(x?[dx>0?'d':'a']:[]),...(y?[dy>0?'s':'w']:[]),...extra]
    for(const k of keys)await page.keyboard.down(k)
    await page.clock.runFor(70)
    for(const k of keys)await page.keyboard.up(k)
  }
  const walk=async(goal,done)=>{
    for(let i=0;i<180;i++){
      if(await done())return
      await move(goal)
    }
    assert.fail('Could not walk to '+JSON.stringify(goal))
  }
  await walk({x:660,y:-78},async()=>(await saved()).road==='eastwatch-watch')
  await walk(WATCH_POST,async()=> (await mission.textContent()).includes('sentries'))
  // Defeat the actual sentries using the game input surface, not state mutation.
  let cleared=false
  for(let i=0;i<380;i++){
    if((await saved()).road==='eastwatch-cart'){cleared=true;break}
    const f=await frame(),p=f.player
    const foes=f.shadows.filter(v=>dist(v,p)>12).sort((a,b)=>dist(a,p)-dist(b,p))
    const enemy=foes[0]
    const extra=enemy?[...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[])]:[]
    if(enemy&&f.camera){
      await page.keyboard.down('j')
      const {e,top,w,h}=f.camera
      await page.mouse.move(Math.max(1,Math.min(1279,(enemy.x+e)*1280/w)),Math.max(1,Math.min(799,(enemy.y+top-28)*800/h)))
    }
    await move(enemy&&dist(enemy,p)>28?enemy:enemy?p:WATCH_POST,extra)
    if(enemy)await page.keyboard.up('j')
  }
  assert.ok(cleared,'North watchyard must actually clear')
  await page.keyboard.up('k')
  await page.clock.resume()
  await page.reload()
  await waitMission('Push the weighted cart')
  assert.equal((await saved()).road,'eastwatch-cart')
  await page.clock.pauseAt(await page.evaluate(()=>Date.now()+5000))
  await page.keyboard.down('k')
  await page.clock.runFor(80)
  const approach={x:CART_START.x-40,y:CART_START.y}
  await walk(approach,async()=>dist((await frame()).player,approach)<9)
  const initial=(await frame()).cart.x
  await page.clock.runFor(400)
  assert.equal((await frame()).cart.x,initial)
  if(process.env.ASHEN_EASTWATCH_SCREENSHOT)
    await page.screenshot({path:process.env.ASHEN_EASTWATCH_SCREENSHOT,timeout:10000})
  for(let i=0;i<140&&(await saved()).road==='eastwatch-cart';i++){
    const f=await frame()
    await move({x:f.cart.x+60,y:CART_START.y})
  }
  assert.equal((await saved()).road,'eastwatch-enter')
  await walk({x:GATE.x-30,y:GATE.y},async()=>dist((await frame()).player,{x:GATE.x-30,y:GATE.y})<11)
  await walk({x:GATE.x+60,y:GATE.y},async()=>(await saved()).road==='captain')
  await page.clock.runFor(120)
  assert.match(await page.locator('#boss strong').textContent(),/Captain of the Watch/)
  await page.keyboard.up('k')
  assert.deepEqual(errors,[])
  console.log('Eastwatch: crossed bridge, fought watchyard, reloaded, pushed weighted cart, entered actual gate, and reached original Captain.')
} finally {await browser.close()}
