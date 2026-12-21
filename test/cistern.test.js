import { test } from "node:test";
import assert from "node:assert/strict";
import { CampaignGame, pathY, readCampaignSave } from "../src/campaign.js";
import { MENDER_CAMPAIGN } from "../src/campaignFinalAct.js";
import {
  CISTERN_GATES,
  CISTERN_STOPS,
  cisternBlocked,
  cisternPoint,
  ropeCut,
} from "../src/cistern.js";
const game = (cistern = 0, beat = 8) =>
  new CampaignGame({ chapter: 10, layout: 2, beat, cistern });
const yAt = (x) => pathY(MENDER_CAMPAIGN.path, x);
test("the two real fire barriers open only after their respective water controls", () => {
  for (const g of CISTERN_GATES) {
    assert.equal(cisternBlocked(g.x, g.gap, g.opens - 1), true);
    assert.equal(cisternBlocked(g.x, g.gap, g.opens), false);
    assert.equal(cisternBlocked(g.x, g.gap + g.opening, g.opens), true);
    const closed = game(g.opens - 1),
      open = game(g.opens);
    assert.equal(closed.blocked(g.x, yAt(g.x) + g.gap), true);
    assert.equal(open.blocked(g.x, yAt(g.x) + g.gap), false);
    Object.assign(closed.player, { x: g.x - 35, y: yAt(g.x - 35) + g.gap });
    for (let i = 0; i < 50; i++) closed.step(1 / 60, { x: 1, space: i === 0 });
    assert.ok(closed.player.x < g.x - g.half);
  }
});
test("the intake group is real, stationary time does not release either sluice", () => {
  const g = game();
  Object.assign(g.player, g.target);
  g.step(1 / 60);
  assert.equal(g.enemies.length, 3);
  g.step(1 / 60);
  assert.equal(g.enemies.length, 3);
  assert.equal(g.cistern, 0);
  g.enemies.length = 0;
  g.step(1 / 60);
  assert.equal(g.cistern, 1);
  Object.assign(g.player, g.target);
  for (let i = 0; i < 180; i++) g.step(1 / 60);
  assert.equal(g.cistern, 1);
  assert.match(g.prompt().name, /north water sluice/);
  assert.ok(g.act().some((e) => e.type === "checkpoint"));
  assert.equal(g.cistern, 2);
});
test("only a sword sweep that reaches and faces the second sluice rope releases it", () => {
  const g = game(5),
    t = g.target;
  const x = t.x - 24,
    y = t.y;
  Object.assign(g.player, { x, y });
  assert.equal(g.prompt(), null);
  assert.deepEqual(g.act(), []);
  assert.equal(ropeCut({ type: "slash", x, y, tx: x - 40, ty: y }, t), false);
  assert.equal(
    ropeCut({ type: "slash", x: x - 100, y, tx: x - 60, ty: y }, t),
    false,
  );
  assert.equal(ropeCut({ type: "thunder", x, y, tx: t.x, ty: t.y }, t), false);
  g.step(1 / 60, { attack: true, aimX: x - 50, aimY: y });
  assert.equal(g.cistern, 5);
  for (let i = 0; i < 90; i++)
    g.step(1 / 60, { attack: true, aimX: t.x, aimY: t.y });
  assert.equal(g.cistern, 6);
});
test("cistern checkpoints restore the exact safe phase; old post-cistern saves stay open", () => {
  for (let phase = 0; phase < CISTERN_STOPS.length; phase++) {
    const g = game(phase),
      s = g.checkpointState(),
      loaded = new CampaignGame(s);
    assert.deepEqual(loaded.checkpointState(), s);
    assert.deepEqual(loaded.target, cisternPoint(phase, yAt));
    assert.equal(loaded.blocked(loaded.player.x, loaded.player.y), false);
    loaded._respawn([]);
    assert.equal(loaded.cistern, phase);
  }
  const old = game(0, 10);
  assert.equal(old.capstan.x, 1647);
  assert.ok(old.items.has("cloth"));
  assert.equal(old.items.has("grate-key"), false);
  for (const gate of CISTERN_GATES)
    assert.equal(old.blocked(gate.x, yAt(gate.x) + gate.gap), false);
  assert.equal(
    readCampaignSave({ chapter: 10, layout: 2, beat: 8, cistern: 999 }).cistern,
    undefined,
  );
  assert.equal(
    readCampaignSave({ chapter: 10, layout: 2, beat: 9, cistern: 2 }).cistern,
    undefined,
  );
});
