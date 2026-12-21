import assert from "node:assert/strict";
import { existsSync } from "node:fs";
import { chromium } from "playwright";
import { pathY } from "../src/campaign.js";
import { MENDER_CAMPAIGN } from "../src/campaignFinalAct.js";
import { CISTERN_STOPS, CISTERN_GATES, cisternPoint } from "../src/cistern.js";
const browser = await chromium.launch({
  executablePath:
    process.env.CHROMIUM_PATH ||
    (existsSync("/usr/bin/chromium") ? "/usr/bin/chromium" : undefined),
});
const url = new URL("../dist/Ashen-Crown.html", import.meta.url).href;
const yAt = (x) => pathY(MENDER_CAMPAIGN.path, x);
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
          f = (window.cisternFrame ??= { shadows: [] });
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
const frame = (p) => p.evaluate(() => window.cisternFrame);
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
  if (process.env.ASHEN_CISTERN_SHOTS)
    await p.screenshot({
      path: process.env.ASHEN_CISTERN_SHOTS + "-" + name + ".png",
      timeout: 90000,
    });
}

const initial = { campaign: { chapter: 10, layout: 2, beat: 8 } };
const phase = async (p) => (await save(p)).campaign.cistern || 0;
const point = (n) => cisternPoint(n, yAt);
const interact = (p) => p.locator("#interact");
let firstSluice, secondSluice;
try {
  let p = await open(initial);
  await p.keyboard.down("k");
  await p.clock.runFor(100);
  for (let n = 0; n < CISTERN_STOPS.length; n++) {
    const goal = point(n);
    console.log("Cistern phase " + n + " " + goal.name);
    if (n === 1 || n === 5) {
      const wall = CISTERN_GATES[n === 1 ? 0 : 1];
      // Try traversing the opening before its water is released.
      await walk(p, { x: wall.x - 48, y: yAt(wall.x - 48) + wall.gap }, 8);
      await p.keyboard.down("d");
      await p.clock.runFor(260);
      await p.keyboard.press("Space");
      await p.clock.runFor(500);
      await p.keyboard.up("d");
      assert.ok(
        (await frame(p)).player.x < wall.x - wall.half,
        JSON.stringify(await frame(p)),
      );
      assert.equal(await phase(p), n);
      await shot(p, "fire-" + n);
    }
    if (goal.action === "fight") {
      for (let i = 0; i < 1000 && (await phase(p)) === n; i++) {
        const f = await frame(p),
          pos = f.player;
        const enemy = f.shadows
          .filter((s) => dist(s, pos) > 13)
          .sort((a, b) => dist(a, pos) - dist(b, pos))[0];
        if (enemy) {
          await p.keyboard.down("j");
          await aim(p, enemy);
          await move(p, dist(enemy, pos) > 30 ? enemy : pos, [
            ...(i % 5 === 0 ? ["q"] : []),
            ...(i % 7 === 0 ? ["e"] : []),
            ...(i % 11 === 0 ? ["r"] : []),
          ]);
          await p.keyboard.up("j");
        } else await move(p, goal);
      }
      assert.equal(await phase(p), n + 1, JSON.stringify(await frame(p)));
      const actual = await save(p);
      if (n === 0) firstSluice = actual;
      else secondSluice = actual;
      await p.close();
      p = await open(actual);
      await p.keyboard.down("k");
      await p.clock.runFor(100);
    } else if (goal.action === "walk") {
      await walk(p, goal, 5, async () =>
        n === 8
          ? (await save(p)).campaign.beat === 9
          : (await phase(p)) === n + 1,
      );
      if (n === 8) assert.equal((await save(p)).campaign.beat, 9);
      else assert.equal(await phase(p), n + 1);
      if (n === 2 || n === 6) await shot(p, "quenched-" + n);
      if (n === 3 || n === 7) {
        const actual = await save(p);
        await p.close();
        p = await open(actual);
        await p.keyboard.down("k");
        await p.clock.runFor(100);
      }
    } else if (goal.action === "turn") {
      await walk(p, goal, 9, async () => await interact(p).isVisible());
      assert.match(await interact(p).textContent(), new RegExp(goal.name));
      await p.keyboard.press("f");
      await p.clock.runFor(100);
      assert.equal(await phase(p), n + 1);
    } else {
      await walk(p, { x: goal.x - 23, y: goal.y }, 7);
      await p.keyboard.press("f");
      await p.clock.runFor(100);
      assert.equal(await phase(p), 5);
      // Re-aim with the visible moving camera, just as a player would.
      await p.clock.runFor(500);
      for (let j=0;j<10 && await phase(p)===5;j++){
        await aim(p, goal);
        await p.mouse.down();
        await p.clock.runFor(220);
        await p.mouse.up();
        await p.keyboard.up("k");
        await p.keyboard.down("k");
        await p.clock.runFor(50);
      }
      assert.equal(await phase(p), 6, JSON.stringify(await frame(p)));
    }
  }
  await p.close();
  // A real touch path from the produced intake checkpoint to its sluice;
  // the mobile player can walk the cooled passage without keyboard input.
  p = await open(firstSluice, true);
  async function touchControls(p) {
    const cdp = await p.context().newCDPSession(p),
      stick = await p.locator("#joystick").boundingBox();
    const center = {
      id: 2,
      x: stick.x + stick.width / 2,
      y: stick.y + stick.height / 2,
    };
    const guard = await p
      .getByRole("button", { name: "Guard / parry" })
      .boundingBox();
    const g = {
      id: 1,
      x: guard.x + guard.width / 2,
      y: guard.y + guard.height / 2,
    };
    const touch = (type, touchPoints) =>
      cdp.send("Input.dispatchTouchEvent", { type, touchPoints });
    async function touchWalk(target, done) {
      await touch("touchStart", [g, center]);
      await p.clock.runFor(100);
      for (let i = 0; i < 400 && !(await done()); i++) {
        const pos = (await frame(p)).player,
          dx = target.x - pos.x,
          dy = target.y - pos.y,
          len = Math.max(1, Math.hypot(dx, dy));
        await touch("touchMove", [
          g,
          {
            ...center,
            x: center.x + (dx / len) * stick.width * 0.38,
            y: center.y + (dy / len) * stick.height * 0.38,
          },
        ]);
        await p.clock.runFor(60);
      }
      await touch("touchEnd", []);
      assert.ok(await done(), JSON.stringify(await frame(p)));
    }
    return { walk: touchWalk, touch, center, g, stick };
  }
  let ctl = await touchControls(p);
  await ctl.walk(point(1), async () => await interact(p).isVisible());
  await interact(p).tap();
  await p.clock.runFor(100);
  assert.equal(await phase(p), 2);
  for (const n of [2, 3])
    await ctl.walk(point(n), async () => (await phase(p)) === n + 1);
  await shot(p, "touch");
  await p.close();
  p = await open(secondSluice, true);
  ctl = await touchControls(p);
  const rope = point(5),
    approach = { x: rope.x - 24, y: rope.y };
  await ctl.walk(
    approach,
    async () => dist((await frame(p)).player, approach) < 9,
  );
  // Nudge toward the rope then swing via the real touch action.
  await ctl.touch("touchStart", [ctl.g, ctl.center]);
  await ctl.touch("touchMove", [
    ctl.g,
    { ...ctl.center, x: ctl.center.x + ctl.stick.width * 0.38 },
  ]);
  await p.clock.runFor(65);
  await ctl.touch("touchEnd", []);
  await p.getByRole("button", { name: "Sword combo" }).tap();
  await p.clock.runFor(450);
  assert.equal(await phase(p), 6, JSON.stringify(await frame(p)));
  for (const n of [6, 7])
    await ctl.walk(point(n), async () => (await phase(p)) === n + 1);
  await shot(p, "touch-rope");
  assert.deepEqual(errors, []);
  await p.close();
  console.log(
    "Cistern: real keyboard combat, both closed/open channels, turn and cut, exact restores, touch crossing passed.",
  );
} finally {
  await browser.close();
}
