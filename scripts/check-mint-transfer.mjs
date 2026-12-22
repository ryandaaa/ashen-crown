import assert from 'node:assert/strict'
import {existsSync} from 'node:fs'
import {chromium} from 'playwright'
import {CampaignGame,pathY} from '../src/campaign.js'
import {COUNTING_CAMPAIGN} from '../src/campaignSecondAct.js'
import {MINT_CART,MINT_SWITCH,MINT_GATE,MINT_END,mintContact,mintRear,mintMark,mintPoint,mintRailOffset} from '../src/mintTransfer.js'
import {nextWaypoint} from '../src/guidance.js'
import {openCampaign,frame,save,guard,iso,touchControls,screenshot} from './observe-campaign.mjs'
const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH||(existsSync('/usr/bin/chromium')?'/usr/bin/chromium':undefined)})
const errors=[]
const root={campaign:{chapter:7,layout:2,beat:1}}
const yAt=x=>pathY(COUNTING_CAMPAIGN.path,x)
const state=async p=>(await save(p)).campaign
const phase=async p=>{const s=await state(p);return s.beat>1?MINT_END:s.mint?.phase||0}
const prompt=p=>p.locator('#interact')
const shot=(p,name)=>screenshot(p,process.env.ASHEN_MINT_SHOTS,name)
async function open(seed,mobile=false){
  const p=await openCampaign(browser,seed,errors,mobile)
  // Observe the real drawn cart's ground shadow, never expose or mutate game state.
  await p.evaluate(()=>{
    const ellipse=CanvasRenderingContext2D.prototype.ellipse
    CanvasRenderingContext2D.prototype.ellipse=function(x,y,rx,ry,...args){
      if(this.canvas.isConnected&&rx===39&&ry===13&&x>-3000&&x<-2100)window.mintCartMark={x,y:y-4}
      return ellipse.call(this,x,y,rx,ry,...args)
    }
  })
  return p
}
const cart=async p=>p.evaluate(()=>window.mintCartMark)
async function move(p,goal,extra=[]){
  const pos=(await frame(p)).player,dx=goal.x-pos.x,dy=goal.y-pos.y
  const keys=[...(Math.abs(dx)>3?[dx>0?'d':'a']:[]),...(Math.abs(dy)>3?[dy>0?'s':'w']:[]),...extra]
  for(const k of keys)await p.keyboard.down(k)
  const ms=Math.abs(dx)>3&&Math.abs(dy)>3?Math.max(35,Math.min(160,Math.min(Math.abs(dx),Math.abs(dy))*5)):iso(pos,goal)>45?160:55
  await p.clock.runFor(ms)
  for(const k of keys)await p.keyboard.up(k)
}
function route(game,pos,goal){
  const next=nextWaypoint(pos,goal,(x,y)=>!game.canStand(x,y,5))
  if(iso(pos,next)>5||iso(pos,goal)<10)return next
  return Array.from({length:8},(_,i)=>({x:pos.x+Math.cos(i*Math.PI/4)*20,y:pos.y+Math.sin(i*Math.PI/4)*14}))
    .filter(q=>game.canStand(q.x,q.y,5)).sort((a,b)=>iso(a,goal)-iso(b,goal))[0]??next
}
async function walk(p,goal,game,done=async()=>false,r=14){
  let prev=null,still=0
  for(let i=0;i<480;i++){
    if(await done())return
    const pos=(await frame(p)).player
    if(iso(pos,goal)<r)return
    if(prev&&iso(pos,prev)<1)still++;else still=0
    if(still>25)throw Error('Stationary '+JSON.stringify({pos,goal,save:await save(p)}))
    prev=pos
    await move(p,route(game,pos,goal))
  }
  throw Error('Walk stalled '+JSON.stringify({goal,frame:await frame(p),save:await save(p)}))
}
async function aim(p,foe){
  const {camera:{e,top,w,h}}=await frame(p)
  await p.mouse.move(Math.max(1,Math.min(1279,((foe.x+e)*1280)/w)),Math.max(1,Math.min(799,((foe.y+top-22)*800)/h)))
}
async function fight(p,goal,game,done){
  for(let i=0;i<850&&!await done();i++){
    const f=await frame(p),pos=f.player
    const foe=f.shadows.filter(s=>iso(s,pos)>13).sort((a,b)=>iso(a,pos)-iso(b,pos))[0]
    if(i%45===0)console.log('  fight',i,JSON.stringify({pos,foe,shadowCount:f.shadows.length,phase:await phase(p)}))
    if(!foe){await move(p,route(game,pos,goal));continue}
    await aim(p,foe);await p.keyboard.down('j')
    await move(p,iso(pos,foe)>30?route(game,pos,foe):pos,[
      ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[]),
    ])
    await p.keyboard.up('j')
  }
  assert.ok(await done(),JSON.stringify({frame:await frame(p),save:await save(p)}))
}
async function push(p,game,xEnd,dir,stopForFight=false){
  let last=-Infinity,still=0
  for(let i=0;i<650;i++){
    const mark=await cart(p)
    if(!mark)throw Error('Missing rendered trolley shadow')
    game.mint.cartX=mark.x
    if(dir>0?mark.x>=xEnd-.25:mark.x<=xEnd+.25)return
    if(stopForFight&&mark.x>MINT_CART.fork+8)return
    if(await phase(p)>3)return
    const pos=(await frame(p)).player
    if(Math.abs(mark.x-last)<.1)still++;else still=0
    last=mark.x
    if(i%80===0&&i>0)console.log('  push',i,{x:Math.round(mark.x),pos})
    if(still>100)throw Error('Cart did not move '+JSON.stringify({mark,pos,save:await save(p)}))
    if(mintContact(game.mint,pos,yAt,dir)){
      await move(p,{x:mark.x+dir*40,y:yAt(pos.x)+mintRailOffset(mark.x,game.mint.branch)})
    }else{
      const rear=mintRear(game.mint,yAt,dir)
      await move(p,route(game,pos,rear))
    }
  }
  throw Error('Push stalled '+JSON.stringify({xEnd,frame:await frame(p),cart:await cart(p)}))
}
try{
  if(process.env.ASHEN_MINT_GATE_ONLY==='1'){
    // Focused rendering/geometry regression for either selected gate.
    let p=await open({campaign:{chapter:7,layout:2,beat:1,mint:{phase:4,branch:1,cleared:true}}})
    await guard(p)
    let model=new CampaignGame(await state(p))
    const wrong={x:MINT_GATE.x-45,y:yAt(MINT_GATE.x-45)-MINT_GATE.gap}
    await walk(p,wrong,model,async()=>false,12)
    await p.keyboard.down('d');await p.clock.runFor(200);await p.keyboard.press('Space')
    await p.clock.runFor(450);await p.keyboard.up('d')
    assert.ok((await frame(p)).player.x<MINT_GATE.x-MINT_GATE.half)
    assert.equal(await phase(p),4)
    await shot(p,'opposite-gate-closed')
    for(const n of [4,5]){
      model=new CampaignGame(await state(p))
      await walk(p,model.target,model,async()=>await phase(p)>n,5)
      assert.equal(await phase(p),n+1)
      await shot(p,'south-gate-'+n)
    }
    await p.close()
    p=await open({campaign:{chapter:7,layout:2,beat:1,mint:{phase:4,branch:-1,cleared:true}}},true)
    const touch=await touchControls(p),o=-MINT_CART.lane
    const near=async(x,off)=>touch({x,y:yAt(x)+off},async()=>iso((await frame(p)).player,{x,y:yAt(x)+off})<13)
    await near(MINT_CART.end-50,o-60)
    await near(MINT_GATE.x-60,o-60)
    await touch({x:MINT_GATE.x-40,y:yAt(MINT_GATE.x-40)+o},async()=>await phase(p)===5)
    await shot(p,'north-gate-opening')
    await touch({x:MINT_GATE.x+60,y:yAt(MINT_GATE.x+60)+o},async()=>await phase(p)===6)
    await shot(p,'north-gate-crossed')
    assert.deepEqual(errors,[])
    console.log('Both weighted gate openings tested and wrong gate blocks Flash Step.')
  }else{
  let p=await open(root)
  await guard(p)
  for(let n=0;n<3;n++){
    const game=new CampaignGame(await state(p)),goal=game.target
    console.log('Mint phase',n,goal.name)
    const done=async()=>await phase(p)>n
    if(goal.action==='fight'){
      await walk(p,goal,game,done,90);await shot(p,'tally-fight')
      await fight(p,goal,game,done)
    }else await walk(p,goal,game,done,5)
    assert.ok(await done())
  }
  let game=new CampaignGame(await state(p))
  const lever={x:MINT_SWITCH.x,y:yAt(MINT_SWITCH.x)+MINT_SWITCH.offset}
  await walk(p,lever,game,async()=>false,14)
  assert.match(await prompt(p).textContent(),/Set the south rail/)
  await p.keyboard.press('f');await p.clock.runFor(120)
  assert.equal((await state(p)).mint.branch,1)
  game=new CampaignGame(await state(p))
  await shot(p,'south-points')
  // Push, reverse the actual weight and reselect the branch before the fork.
  await push(p,game,MINT_CART.start+85,1)
  const forward=await cart(p);assert.ok(forward.x>MINT_CART.start+70)
  await push(p,game,MINT_CART.start+15,-1)
  assert.ok((await cart(p)).x<forward.x-60)
  await shot(p,'reversed-trolley')
  console.log('Real forward and reverse bumper push passed.')
  await walk(p,lever,game,async()=>false,14)
  assert.match(await prompt(p).textContent(),/Set the north rail/)
  await p.keyboard.press('f');await p.clock.runFor(120)
  assert.equal((await state(p)).mint.branch,-1)
  await p.keyboard.press('f');await p.clock.runFor(120)
  assert.equal((await state(p)).mint.branch,1)
  game=new CampaignGame(await state(p))
  await push(p,game,MINT_CART.fork+10,1,true)
  assert.ok((await cart(p)).x>MINT_CART.fork)
  const actual=await save(p)
  assert.equal(actual.campaign.mint.branch,1)
  assert.ok(actual.campaign.mint.cartX>=MINT_CART.fork)
  await shot(p,'committed-fork')
  console.log('Fork committed; reopening the exact cart checkpoint.')
  await p.close()
  p=await open(actual);await guard(p)
  game=new CampaignGame(await state(p))
  assert.equal(game.mint.branch,1)
  assert.ok(Math.abs((await cart(p)).x-game.mint.cartX)<2)
  // Real bow sentries and rod guard. Walk around the trolley to fight,
  // then return to the same cart; the cleared encounter is saved.
  await p.clock.runFor(120)
  await shot(p,'rail-sentries')
  const railOff=mintRailOffset(game.mint.cartX,game.mint.branch)
  // Flank the physical trolley via its north side rather than attempting
  // to walk directly through the loaded box toward the rod bearer.
  const rearX=game.mint.cartX-52,frontX=game.mint.cartX+75
  await walk(p,{x:rearX,y:yAt(rearX)+railOff-65},game,async()=>false,15)
  await walk(p,{x:frontX,y:yAt(frontX)+railOff-65},game,async()=>false,15)
  console.log('Cart flank reached.')
  await fight(p,{x:MINT_CART.fork+70,y:yAt(MINT_CART.fork+70)},game,async()=>(await state(p)).mint?.cleared===true)
  console.log('Actual rail sentries cleared.')
  game=new CampaignGame(await state(p))
  await push(p,game,MINT_CART.end,1)
  await p.clock.runFor(100)
  assert.equal(await phase(p),4)
  await shot(p,'seated-south')
  console.log('South weight seated; reopening the produced gate checkpoint.')
  const parkedSave=await save(p)
  assert.equal(parkedSave.campaign.mint.branch,1)
  assert.equal(parkedSave.campaign.mint.cartX,MINT_CART.end)
  await p.close();p=await open(parkedSave);await guard(p)

  for(let n=4;n<MINT_END;n++){
    game=new CampaignGame(await state(p))
    const goal=game.target,done=async()=>await phase(p)>n
    console.log('Mint phase',n,goal.name)
    if(goal.action==='fight'){
      await walk(p,goal,game,done,90);await shot(p,'account-court')
      await fight(p,goal,game,done)
    }else if(goal.action==='use'){
      await walk(p,goal,game,async()=>false,14)
      assert.match(await prompt(p).textContent(),/Release the final tally shutter/)
      await p.keyboard.press('f');await p.clock.runFor(150)
    }else await walk(p,goal,game,done,5)
    assert.ok(await done(),JSON.stringify({n,save:await save(p)}))
  }
  assert.equal((await state(p)).beat,2)
  assert.equal((await state(p)).mintBranch,1)
  await shot(p,'exit-desktop');await p.close()

  // A legitimate checkpoint near the north plate: actual joystick contact
  // pushes the last span, then the north gate admits the actor.
  p=await open({campaign:{chapter:7,layout:2,beat:1,mint:{phase:3,branch:-1,cartX:MINT_CART.end-70,cleared:true}}},true)
  const touch=await touchControls(p),o=-MINT_CART.lane
  await touch({x:MINT_CART.end+30,y:yAt(MINT_CART.end+30)+o},async()=>await phase(p)===4)
  assert.equal((await state(p)).mint.branch,-1)
  await shot(p,'seated-north-touch')
  const near=async(x,off)=>touch({x,y:yAt(x)+off},async()=>iso((await frame(p)).player,{x,y:yAt(x)+off})<13)
  // Move clear of the actual cart before approaching the weighted gate.
  await near(MINT_CART.end-50,o-60)
  await near(MINT_GATE.x-60,o-60)
  await touch({x:MINT_GATE.x-40,y:yAt(MINT_GATE.x-40)+o},async()=>await phase(p)===5)
  await touch({x:MINT_GATE.x+60,y:yAt(MINT_GATE.x+60)+o},async()=>await phase(p)===6)
  await shot(p,'north-gate-touch')
  assert.deepEqual(errors,[])
  console.log('Mint transfer: real desktop push/reverse, points, combat and both exact saves, north touch weight plate and gate crossing passed.')
  }
}finally{await browser.close()}
