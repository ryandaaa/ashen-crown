import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { pathY } from "../src/campaign.js";
import { NORTH_CAMPAIGN } from "../src/campaignSecondAct.js";
import { RIVER_POINTS, ICE_OFFSET, RIVER_LEFT, RIVER_RIGHT, riverPoint, stoneOffset } from '../src/frozenRiver.js'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const url = new URL("../dist/Ashen-Crown.html", import.meta.url).href;
const yAt = (x) => pathY(NORTH_CAMPAIGN.path, x);
const dist = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4);
const errors = [];
async function open(save, mobile = false) {
  const p = await browser.newPage({
    viewport: mobile
      ? { width: 844, height: 390 }
      : { width: 1280, height: 800 },
    ...(mobile ? { isMobile: true, hasTouch: true } : {}),
    offline: true,
    reducedMotion: "reduce",
  });
  p.setDefaultTimeout(90000);
  p.on("pageerror", (e) => errors.push(e.message));
  await p.addInitScript((save) => {
    localStorage.setItem("ashen-v1", JSON.stringify(save));
    const ellipse = CanvasRenderingContext2D.prototype.ellipse;
    CanvasRenderingContext2D.prototype.ellipse = function (
      x,
      y,
      rx,
      ry,
      ...args
    ) {
      if (
        this.canvas.isConnected &&
        ((rx === 22 && ry === 8) || (rx === 43 && ry === 47))
      ) {
        const now = performance.now(),
          f = (window.riverFrame ??= { shadows: [] });
        if (f.now !== now) {
          f.now = now;
          f.shadows = [];
        }
        if (rx === 22) f.shadows.push({ x, y });
        else {
          f.player = { x, y: y + 31 };
          const { e, f: top } = this.getTransform();
          f.camera = { e, top, w: this.canvas.width, h: this.canvas.height };
        }
      }
      return ellipse.call(this, x, y, rx, ry, ...args);
    };
  }, save);
  await p.goto(url);
  try {
    await p.waitForSelector("#hud", { timeout: 120000 });
  } catch (error) {
    // Chromium file:// startup is occasionally slow or loses its local save.
    // Retry the same seed, never synthesize a replacement checkpoint.
    if (errors.length) throw new Error(errors.join("; "), { cause: error });
    console.log("Retrying the exact checkpoint after a slow file:// startup.");
    await p.reload();
    await p.waitForSelector("#hud", { timeout: 120000 });
  }
  await p.clock.install();
  await p.clock.pauseAt(await p.evaluate(() => Date.now() + 5000));
  return p;
}
const frame = (p) => p.evaluate(() => window.riverFrame);
const save = (p) =>
  p.evaluate(() => JSON.parse(localStorage.getItem("ashen-v1")));
async function move(p, goal, extras = []) {
  const pos = (await frame(p)).player,
    dx = goal.x - pos.x,
    dy = goal.y - pos.y;
  const keys = [
    ...(Math.abs(dx) > 3 && Math.abs(dx) >= Math.abs(dy) * 0.48
      ? [dx > 0 ? "d" : "a"]
      : []),
    ...(Math.abs(dy) > 3 && Math.abs(dy) >= Math.abs(dx) * 0.48
      ? [dy > 0 ? "s" : "w"]
      : []),
    ...extras,
  ];
  for (const k of keys) await p.keyboard.down(k);
  await p.clock.runFor(70);
  for (const k of keys) await p.keyboard.up(k);
}
async function walk(p, goal, stop = 14, until = () => false) {
  for (let i = 0; i < 500; i++) {
    if ((await until()) || dist((await frame(p)).player, goal) < stop) return;
    await move(p, goal);
  }
  assert.fail(
    "Cannot reach " + JSON.stringify({ goal, frame: await frame(p) }),
  );
}
async function aim(p, foe) {
  const {
    camera: { e, top, w, h },
  } = await frame(p);
  await p.mouse.move(
    Math.max(1, Math.min(1279, ((foe.x + e) * 1280) / w)),
    Math.max(1, Math.min(799, ((foe.y + top - 28) * 800) / h)),
  );
}
async function shot(p, name) {
  if (process.env.ASHEN_RIVER_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_RIVER_SHOTS + "-" + name + ".png",
      timeout: 90000,
    });
}


const seed={campaign:{chapter:9,layout:2,beat:10}}
const phase=async p=>(await save(p)).campaign.river||0
const stage=async p=>(await save(p)).campaign.beat
const point=(n,offset=0)=>riverPoint(n,{x:2400,y:yAt(2400)+offset},false,yAt)
const iceEntry=point(1,-52),stoneEntry=point(1,65)
async function enableGuard(p){
  await p.keyboard.down('k')
  await p.clock.runFor(100)
}
async function combat(p,n){
  const goal=point(n)
  for(let i=0;i<1000 && await phase(p)===n;i++){
    const f=await frame(p),pos=f.player
    const enemy=f.shadows.filter(s=>dist(s,pos)>13).sort((a,b)=>dist(a,pos)-dist(b,pos))[0]
    if(enemy){
      await p.keyboard.down('j')
      await move(p,dist(enemy,pos)>30?enemy:pos,[
        ...(i%5===0?['q']:[]),...(i%7===0?['e']:[]),...(i%11===0?['r']:[]),
      ])
      await p.keyboard.up('j')
    }else await move(p,goal)
  }
  assert.equal(await phase(p),n+1,JSON.stringify(await frame(p)))
}
async function goPhase(p,n,next){
  await walk(p,point(n),6,async()=>await phase(p)===next)
  assert.equal(await phase(p),next,JSON.stringify(await frame(p)))
}
async function touchControls(p){
  const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
  const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const guard=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
  const g={id:1,x:guard.x+guard.width/2,y:guard.y+guard.height/2}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  return async function touchWalk(target,done){
    await touch('touchStart',[g,center])
    await p.clock.runFor(100)
    for(let i=0;i<500&&!(await done());i++){
      const pos=(await frame(p)).player,dx=target.x-pos.x,dy=target.y-pos.y,len=Math.max(1,Math.hypot(dx,dy))
      await touch('touchMove',[g,{...center,x:center.x+dx/len*stick.width*.38,y:center.y+dy/len*stick.height*.38}])
      await p.clock.runFor(60)
    }
    await touch('touchEnd',[])
    assert.ok(await done(),JSON.stringify(await frame(p)))
  }
}

try{
  let p=await open(seed)
  await enableGuard(p)
  await combat(p,0)
  const bank=await save(p)
  console.log('Western group cleared; exact bank save')
  await p.close()

  p=await open(bank)
  await enableGuard(p)
  // The straight line crosses open water, which the actual movement blocks.
  await walk(p,{x:RIVER_LEFT-42,y:yAt(RIVER_LEFT-42)},7)
  await p.keyboard.down('d')
  await p.clock.runFor(300)
  await p.keyboard.press('Space')
  await p.clock.runFor(450)
  await p.keyboard.up('d')
  assert.ok((await frame(p)).player.x<RIVER_LEFT)
  assert.equal(await phase(p),1)
  await walk(p,iceEntry,7,async()=>await phase(p)===2)
  assert.equal(await phase(p),2)
  await shot(p,'intact')
  // Actual keyboard Guard crosses under the bow. Use an exact produced save
  // for a second attempt later, not an injected state alteration.
  const ice=await save(p)
  await goPhase(p,2,8)
  assert.equal((await save(p)).campaign.riverBroken,undefined)
  await shot(p,'guarded-far-bank')
  const far=await save(p)
  await p.close()
  p=await open(far)
  await enableGuard(p)
  await combat(p,8)
  await walk(p,point(9),6,async()=>await stage(p)===11)
  assert.equal(await stage(p),11)
  console.log('Guarded ice and east-bank encounter clear')
  await p.close()

  // The very same produced ice checkpoint, but move without Guard.
  p=await open(ice)
  await enableGuard(p)
  await p.keyboard.up('k')
  await p.keyboard.down('d')
  for(let i=0;i<100&&!(await save(p)).campaign.riverBroken;i++)await p.clock.runFor(60)
  await p.keyboard.up('d')
  assert.equal((await save(p)).campaign.riverBroken,true)
  assert.equal(await phase(p),1)
  await enableGuard(p)
  assert.ok((await frame(p)).player.x<RIVER_LEFT)
  await shot(p,'broken')
  const destroyed=await save(p)
  await p.close()

  p=await open(destroyed)
  await enableGuard(p)
  await walk(p,stoneEntry,7,async()=>await phase(p)===3)
  assert.equal(await phase(p),3)
  for(const n of [3,4,5,6,7]){
    await goPhase(p,n,n+1)
    if(n===4)await shot(p,'stones')
    if(n===4){
      const actual=await save(p)
      await p.close()
      p=await open(actual)
      await enableGuard(p)
    }
  }
  assert.equal((await save(p)).campaign.riverBroken,true)
  await combat(p,8)
  await walk(p,point(9),6,async()=>await stage(p)===11)
  assert.equal(await stage(p),11)
  assert.equal((await save(p)).campaign.riverBroken,true)
  console.log('Broken ice fallback, exact reload and east bank clear')
  await p.close()

  // Touch joystick with the real Guard control on both physical routes.
  p=await open(ice,true)
  let mobileWalk=await touchControls(p)
  await mobileWalk(point(2),async()=>await phase(p)===8)
  assert.equal((await save(p)).campaign.riverBroken,undefined)
  await shot(p,'touch-ice')
  await p.close()
  p=await open(destroyed,true)
  mobileWalk=await touchControls(p)
  await mobileWalk(stoneEntry,async()=>await phase(p)===3)
  for(const n of [3,4,5,6,7])await mobileWalk(point(n),async()=>await phase(p)===(n+1))
  assert.equal((await save(p)).campaign.riverBroken,true)
  await shot(p,'touch-stones')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Frozen boundary: actual desktop combat, ice failure, both routes, exact saves and touch passed.')
}finally{await browser.close()}
