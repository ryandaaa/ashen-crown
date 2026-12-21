import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { pathY } from "../src/campaign.js";
import { BEACON_CAMPAIGN } from '../src/beaconCathedral.js'
import { SIGNAL_STOPS,SIGNAL_HANDLE } from '../src/signalOptic.js'
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const url = new URL("../dist/Ashen-Crown.html", import.meta.url).href;
const yAt = (x) => pathY(BEACON_CAMPAIGN.path, x);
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
          f = (window.opticFrame ??= { shadows: [] });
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
const frame = (p) => p.evaluate(() => window.opticFrame);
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
  if (process.env.ASHEN_OPTIC_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_OPTIC_SHOTS + "-" + name + ".png",
      timeout: 90000,
    });
}


const seed={campaign:{chapter:5,layout:2,beat:10}}
const phase=async p=>(await save(p)).campaign.optic||0
const stage=async p=>(await save(p)).campaign.beat
const point=n=>({...SIGNAL_STOPS[n],y:yAt(SIGNAL_STOPS[n].x)+SIGNAL_STOPS[n].offset})
const end={x:SIGNAL_HANDLE.x,y:yAt(SIGNAL_HANDLE.x)+SIGNAL_HANDLE.to}
const interact=p=>p.locator('#interact')
const mission=p=>p.locator('#mission span').textContent()
async function enableGuard(p){await p.keyboard.down('k');await p.clock.runFor(100)}
async function use(p,n){
  await walk(p,point(n),7,async()=>await interact(p).isVisible())
  assert.match(await interact(p).textContent(),new RegExp(point(n).name))
  await p.keyboard.press('f')
  await p.clock.runFor(100)
}
let leverSeed
try{
  let p=await open(seed)
  await enableGuard(p)
  await use(p,0)
  assert.equal(await phase(p),1)
  await walk(p,point(1),7,async()=>await interact(p).isVisible())
  await shot(p,'seaward')
  await p.keyboard.press('f')
  await p.clock.runFor(100)
  assert.equal(await phase(p),2)
  const blank=await save(p)
  await p.close()
  p=await open(blank)
  await enableGuard(p)
  await shot(p,'blanked')
  await use(p,2)
  assert.equal(await phase(p),3)
  leverSeed=await save(p)
  await use(p,3)
  assert.match(await mission(p),/Hold Guard and walk/)
  // Holding Guard or repeatedly pressing F without motion doesn't turn it.
  await p.clock.runFor(1000)
  await p.keyboard.press('f')
  await p.clock.runFor(100)
  assert.equal(await phase(p),3)
  await p.keyboard.up('k')
  await p.keyboard.down('s')
  await p.clock.runFor(300)
  await p.keyboard.up('s')
  await enableGuard(p)
  assert.match(await mission(p),/Take the mirror lever/)
  assert.equal(await phase(p),3)
  await use(p,3)
  assert.match(await mission(p),/Hold Guard and walk/)
  await walk(p,end,4,async()=>await phase(p)===4)
  assert.equal(await phase(p),4)
  const locked=await save(p)
  await shot(p,'locked-blanked')
  await p.close()
  p=await open(locked)
  await enableGuard(p)
  await use(p,4)
  assert.equal(await phase(p),5)
  await shot(p,'uphill')
  await walk(p,point(5),6,async()=>await stage(p)===11)
  assert.equal(await stage(p),11)
  await p.close()

  // Touch shoulder keeps the real Guard active while the joystick slides the
  // handle. Start with the exact checkpoint created above.
  p=await open(leverSeed,true)
  const cdp=await p.context().newCDPSession(p),stick=await p.locator('#joystick').boundingBox()
  const center={id:2,x:stick.x+stick.width/2,y:stick.y+stick.height/2}
  const guard=await p.getByRole('button',{name:'Guard / parry'}).boundingBox()
  const g={id:1,x:guard.x+guard.width/2,y:guard.y+guard.height/2}
  const touch=(type,touchPoints)=>cdp.send('Input.dispatchTouchEvent',{type,touchPoints})
  async function touchWalk(target,done){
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
  await touchWalk(point(3),async()=>await interact(p).isVisible())
  await interact(p).tap()
  await p.clock.runFor(100)
  assert.match(await mission(p),/Hold Guard and walk/)
  await touchWalk(end,async()=>await phase(p)===4)
  await touchWalk(point(4),async()=>await interact(p).isVisible())
  await interact(p).tap()
  await p.clock.runFor(100)
  assert.equal(await phase(p),5)
  await shot(p,'touch-uphill')
  await p.close()
  assert.deepEqual(errors,[])
  console.log('Signal mirror: actual blanking, releasable lever, guarded travel, uphill ray, exact reload and touch passed.')
}finally{await browser.close()}
