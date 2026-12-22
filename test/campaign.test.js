import { mintRear } from '../src/mintTransfer.js'
import { STAIR_WEIGHTS, stairPoint } from '../src/stairBalance.js'
import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CAMPAIGN, INTERLUDES } from '../src/campaignData.js'
import { CampaignGame, nextCampaignSegment, readCampaignSave, pathY } from '../src/campaign.js'
import { mirrorPhase, withinSweep, stepWestGateDuel } from '../src/westGateDuel.js'
const at = (chapter, beat, memory = null) =>
  new CampaignGame({
    chapter,
    memory,
    beat,
    ...(!memory && CAMPAIGN[chapter].layout ? { layout: CAMPAIGN[chapter].layout } : {}),
  })

test('legacy and malformed late-campaign saves fall through; valid checkpoints survive', () => {
  for (const s of [
    null,
    { stage: 'complete' },
    { chapter: 13, beat: 0 },
    { chapter: 9, beat: 0, memory: 8 },
    { chapter: 4, beat: 90 },
    { chapter: 4, beat: -1 },
  ])
    assert.equal(readCampaignSave(s), null)
  const s = at(9, 6).checkpointState()
  assert.deepEqual(new CampaignGame(s).checkpointState(), s)
  assert.ok(at(9, 13).items.has('treaty'))
  assert.equal(at(9, 13).items.has('flour'), false)
})

test('the late campaign traverses all nine main chapters and twelve memories before credits', () => {
  let s = { chapter: 4, memory: 2, beat: 0 }
  const main = [],
    memory = []
  while (s) {
    if (s.memory) memory.push(s.memory)
    else main.push(s.chapter)
    s = nextCampaignSegment(s)
  }
  assert.deepEqual(main, [4, 5, 6, 7, 8, 9, 10, 11, 12])
  assert.deepEqual(memory, [2, 3, 4, 5, 6, 7, 8, 9, 10, 11, 'chapel', 12])
})

test('each objective advances to a restorable checkpoint; starting before a trigger does not clear combat', () => {
  for (const [key, data] of Object.entries(CAMPAIGN)) {
    const chapter = Number(key),
      game = at(chapter, 0)
    for (const [i, beat] of data.beats.entries()) {
      assert.equal(game.index, i)
      assert.ok(game.objective()[0].includes(game.granaryStop||game.redoubtStop||game.menderStop||game.watchStop?game.target.name:['west-passage','portcullis','ossuary','market-crossing','cistern','frozen-river','draft-pass','signal-optic','field-line','banner-ford','stair-balance','royal-stair','textile-yard','mint-transfer','public-approach','nave-screen','market-arcade'].includes(beat.kind) ? game.target.name : beat.kind === 'north-pass' ? game.northStop.name : beat.kind === 'haul' ? 'Hitch the grain sled' : beat.kind === 'capstan' ? 'Take the capstan bar' : beat.kind === 'awnings' ? game.awningRow.name : beat.kind === 'vault-floor' ? game.vaultSpan.name : beat.kind === 'banner-escort' ? game.bannerStop().name : beat.kind === 'rolling-cargo' ? game.target.name : beat.kind === 'relay' || beat.kind === 'brace-gate' ? game.target.name : game.circuit?.[0].name ?? beat.name))
      assert.equal(game.blocked(game.target.x, game.target.y), false)
      Object.assign(game.player, game.target)
      if(game.watchStop){
        for(let j=0;j<1500&&game.watchStop;j++){
          const t=game.target
          Object.assign(game.player,t)
          if(game.prompt())game.act()
          else{
            game.step(1/60)
            if(game.squadStarted){assert.ok(game.enemies.length);game.enemies.length=0;game.step(1/60)}
          }
        }
        assert.equal(game.watchStop,null)
        Object.assign(game.player,game.target)
      }
      if(game.menderStop){
        const steer=d=>Math.max(-1,Math.min(1,d/22))
        for(let j=0;j<1000&&game.menderStop;j++){
          const t=game.target
          if(t.action==='slide'){
            game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
          }else{
            Object.assign(game.player,t)
            game.step(1/60)
            if(game.squadStarted){assert.ok(game.enemies.length);game.enemies.length=0;game.step(1/60)}
          }
        }
        assert.equal(game.menderStop,null)
        Object.assign(game.player,game.target)
      }
      if(beat.kind==='market-crossing'){
        const steer=d=>Math.max(-1,Math.min(1,d/34))
        game.act()
        for(let j=0;j<1500&&game.index===i;j++){
          if(game.prompt())game.act()
          const t=game.target
          game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
        }
      } else if(beat.kind==='banner-ford'){
        const steer=d=>Math.max(-1,Math.min(1,d/34))
        for(let j=0;j<3000&&game.index===i;j++){
          if(game.prompt())game.act()
          const t=game.target
          game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
          if(game.squadStarted)game.enemies.length=0
        }
      } else if(beat.kind==='field-line'){
        for(let j=0;j<260&&game.index===i;j++){
          const t=game.target
          Object.assign(game.player,{x:t.x,y:t.y})
          game.step(1/60,{guard:true})
          if(game.squadStarted){
            assert.ok(game.enemies.length)
            game.enemies.length=0
            game.step(1/60)
          }
        }
      } else if(beat.kind==='signal-optic'){
        const steer=d=>Math.max(-1,Math.min(1,d/34))
        for(let j=0;j<1200&&game.index===i;j++){
          if(game.prompt())game.act()
          const t=game.target
          game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
        }
      } else if(beat.kind==='draft-pass'){
        for(let j=0;j<24&&game.index===i;j++){
          const t=game.target
          Object.assign(game.player,{x:t.x,y:t.y,guard:true})
          if(game.prompt())game.act()
          else{
            game.step(1/60,{guard:true})
            if(game.squadStarted){
              assert.ok(game.enemies.length)
              game.enemies.length=0
              game.step(1/60)
            }
          }
        }
      } else if(beat.kind==='frozen-river'){
        for(let j=0;j<24&&game.index===i;j++){
          const t=game.target
          Object.assign(game.player,{x:t.x,y:t.y})
          game.step(1/60,{guard:true})
          if(game.squadStarted){
            assert.ok(game.enemies.length)
            game.enemies.length=0
            game.step(1/60)
          }
        }
      } else if(beat.kind==='royal-stair'){
        for(let j=0;j<10&&game.index===i;j++){
          const t=game.target
          Object.assign(game.player,{x:t.x,y:t.y})
          if(game.prompt())game.act()
          else game.step(1/60)
        }
      } else if(beat.kind==='stair-balance'){
        for(let j=0;j<16&&game.index===i;j++){
          const pick=game.stair.phase===1&&game.stair.carry<0
          const pt=pick?stairPoint(STAIR_WEIGHTS[(game.stair.mask&1)?1:0],x=>pathY(game.data.path,x)):game.target
          Object.assign(game.player,{x:pt.x,y:pt.y})
          if(game.prompt())game.act()
          else{
            game.step(1/60)
            if(game.squadStarted){assert.equal(game.enemies.length,3);game.enemies.length=0;game.step(1/60)}
          }
        }
      } else if(beat.kind==='mint-transfer'){
        for(let j=0;j<700&&game.index===i;j++){
          const t=game.target
          if(game.mint.phase===3){
            Object.assign(game.player,mintRear(game.mint,x=>pathY(game.data.path,x)))
            game.step(1/60,{x:1})
          }else{
            Object.assign(game.player,{x:t.x,y:t.y})
            if(game.prompt())game.act()
            else game.step(1/60)
          }
          if(game.squadStarted){assert.ok(game.enemies.length);game.enemies.length=0;game.step(1/60)}
        }
      } else if(beat.kind==='nave-screen'){
        for(let j=0;j<1600&&game.index===i;j++){
          const t=game.target
          if(game.naveEngaged){
            const steer=d=>Math.max(-1,Math.min(1,d/25))
            game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
          }else{
            Object.assign(game.player,{x:t.x,y:t.y})
            if(game.prompt())game.act()
            else game.step(1/60)
          }
          if(game.squadStarted){assert.ok(game.enemies.length);game.enemies.length=0;game.step(1/60)}
        }
      } else if(game.granaryStop||beat.kind==='market-arcade'||beat.kind==='cistern'||beat.kind==='textile-yard'||beat.kind==='public-approach'){
        for(let j=0;j<32&&game.index===i;j++){
          const t=game.target
          Object.assign(game.player,{x:t.x,y:t.y})
          if(game.prompt())game.act()
          else{
            game.step(1/60,{attack:t.action==='cut',aimX:t.x+1,aimY:t.y})
            if(game.squadStarted){
              assert.ok(game.enemies.length)
              game.enemies.length=0
              game.step(1/60)
            }
          }
        }
      } else if (beat.kind === 'ossuary') {
        for (let j=0;j<20&&game.index===i;j++) {
          Object.assign(game.player, {x:game.target.x,y:game.target.y})
          if (game.prompt()) game.act()
          else {
            game.step(1/60)
            if (game.squadStarted) {
              assert.ok(game.enemies.length)
              game.enemies.length=0
              game.step(1/60)
            }
          }
        }
      } else if (beat.kind === 'west-passage') {
        for (let j=0;j<10&&game.index===i;j++) {
          Object.assign(game.player,{x:game.target.x,y:game.target.y})
          game.step(1/60)
          if(game.squadStarted) {
            assert.ok(game.enemies.length)
            game.enemies.length=0
            game.step(1/60)
          }
        }
      } else if (beat.kind === 'portcullis') {
        assert.ok(game.act().some(e=>e.type==='notice'))
        const steer=d=>Math.max(-1,Math.min(1,d/34))
        for(let j=0;j<900&&game.index===i;j++){
          const t=game.target
          game.step(1/60,{x:steer(t.x-game.player.x),y:steer(t.y-game.player.y),guard:true})
        }
      } else if (beat.kind === 'north-pass') {
        while (game.index === i) {
          Object.assign(game.player, {x:game.target.x,y:game.target.y})
          if (game.target.latch) game.act()
          else {
            game.step(1/60)
            if (game.squadStarted) {
              assert.ok(game.enemies.length)
              game.enemies.length=0
              game.step(1/60)
            }
          }
        }
      } else if (beat.kind === 'haul') {
        Object.assign(game.player, game.sled)
        assert.equal(game.prompt().name, 'Hitch the grain sled')
        game.act()
        for (let j = 0; j < 2; j++) {
          Object.assign(game.player, game.target)
          Object.assign(game.sled, game.target)
          assert.ok(game.step(1 / 60).some(({ type }) => type === 'checkpoint'))
          assert.equal(new CampaignGame(game.checkpointState()).cargo, j + 1)
        }
        Object.assign(game.player, game.target)
        Object.assign(game.sled, game.target)
        assert.equal(game.prompt().name, 'Unload the winter grain')
        game.act()
      } else if (beat.kind === 'capstan') {
        assert.equal(game.prompt().name, 'Take the capstan bar')
        game.act()
        const steer = (d) => Math.max(-1, Math.min(1, d / 34))
        for (let j = 0; j < 600 && game.index === i; j++) {
          const { x, y } = game.target
          game.step(1 / 60, { x: steer(x - game.player.x), y: steer(y - game.player.y) })
        }
      } else if (beat.kind === 'awnings') {
        for (let j = 0; j < 3; j++) {
          Object.assign(game.player, game.target)
          game.step(1 / 60)
        }
      } else if (beat.kind === 'rolling-cargo') {
        for (let j=0; j<3; j++) {
          Object.assign(game.player, {x:game.target.x, y:game.target.y, guard:true})
          assert.ok(game.act().some(e=>e.type==='checkpoint'))
        }
      } else if (beat.kind === 'banner-escort') {
        const steer = d => Math.max(-1, Math.min(1, d/32))
        for (let j = 0; j < 600 && game.index === i; j++) {
          const target = game.target
          game.step(1/60, {x:steer(target.x-game.player.x), y:steer(target.y-game.player.y)})
          if (game.squadStarted) game.enemies.length = 0
        }
      } else if (beat.kind === 'vault-floor') {
        for (let j = 0; j < 2; j++) {
          const { x } = game.vaultSpan
          Object.assign(game.player, { x: x - 22, y: game.vaultGeometry.y })
          for (let k = 0; k < 30 && game.index === i && game.vaultSpan.x === x; k++)
            game.step(1 / 30, { x: 1, guard: true })
        }
      } else if (beat.kind === 'relay') {
        for (let j = 0; j < 7 && game.index === i; j++) {
          Object.assign(game.player, game.target)
          assert.ok(game.act().some((e) => e.type === 'checkpoint'))
        }
      } else if (beat.kind === 'brace-gate') {
        game.step(1 / 60)
        assert.ok(game.enemies.length)
        for (let j = 0; j < 2; j++) {
          Object.assign(game.player, game.target)
          assert.ok(game.act().some((e) => e.type === 'checkpoint'))
        }
        assert.equal(game.index, i)
        game.enemies.length = 0
        game.step(1 / 60)
      } else if (beat.kind === 'ember') {
        assert.equal(game.prompt().name, 'Light the lower beacon')
        assert.ok(game.act().some((e) => e.type === 'checkpoint'))
      } else if (game.circuit) {
        const circuit = game.circuit
        for (let j = 0; j < circuit.length; j++) {
          assert.equal(game.blocked(game.target.x, game.target.y), false)
          Object.assign(game.player, game.target)
          assert.ok(game.act().some((e) => e.type === 'checkpoint'))
          if (j < circuit.length - 1) {
            const restored = new CampaignGame(game.checkpointState())
            assert.deepEqual(restored.target, game.target)
          }
        }
      } else if (beat.kind === 'talk') {
        assert.ok(game.speak().length)
        assert.deepEqual(game.step(1 / 60), [])
        game.advance([])
      } else if (beat.kind === 'escort') {
        for (let n = 0; n < 360 && game.index === i; n++) game.step(1 / 60)
      } else if (beat.kind === 'conductor') {
        game.step(1 / 60)
        assert.ok(game.conductor)
        const m = game.conductor
        for (let n = 0; n < 6; n++) game.step(1 / 60, { q: n === 0, aimX: m.x, aimY: m.y })
        assert.equal(m.charged, true)
        game.enemies.length = 0
        game.step(1 / 60)
      } else if (['clash', 'hold'].includes(beat.kind)) {
        game.step(1 / 60)
        assert.equal(game.index, i)
        assert.ok(game.enemies.length > 0)
        // Resolve encounter state independently of enemy balancing.
        game.enemies.length = 0
        for (let j = 0; j < Math.max(2, (beat.seconds || 0) * 60 + 2) && game.index === i; j++)
          game.step(1 / 60)
      } else if (['use', 'collect', 'deliver'].includes(beat.kind)) game.act()
      else game.step(1 / 60, { guard: true })
      assert.equal(game.index, i + 1, `chapter ${chapter} objective ${beat.name}`)
      const loaded = new CampaignGame(game.checkpointState())
      assert.equal(loaded.index, i + 1)
      assert.equal(loaded.blocked(loaded.player.x, loaded.player.y), false)
    }
  }
})

test('night memories and the market disallow combat without a failure reset', () => {
  for (const k of Object.keys(INTERLUDES)) {
    const id = k === 'chapel' ? k : Number(k)
    const game = at(id === 'chapel' ? 12 : Math.max(4, id), 0, id)
    for (let i = 0; i < game.data.beats.length; i++) {
      Object.assign(game.player, game.target)
      const b = game.beat
      if (b.kind === 'talk') {
        assert.ok(game.speak().length)
        game.advance([])
      } else if (b.kind === 'use') game.act()
      else
        game.step(1 / 60, {
          guard: true,
          attack: true,
          q: true,
          e: true,
          r: true,
        })
      assert.equal(game.index, i + 1)
      assert.equal(game.player.mana, 100)
      assert.equal(game.enemies.length, 0)
    }
  }
  const market = at(11, 0)
  assert.equal(
    market.step(0.016, { q: true, r: true, attack: true }).some((e) => e.type === 'slash'),
    false,
  )
})

test('death restores the current checkpoint and resets only the unfinished encounter', () => {
  const game = at(12, 1)
  Object.assign(game.player, game.target)
  game.step(1 / 60)
  assert.ok(game.enemies.length)
  const events = []
  game._respawn(events)
  assert.equal(game.index, 1)
  assert.deepEqual({ x: game.player.x, y: game.player.y }, game.checkpoint())
  assert.equal(game.enemies.length, 0)
  assert.equal(game.squadStarted, false)
  assert.equal(game.held, 0)
  assert.equal(events[0].type, 'respawn')
})

test('scripted combat clears each late encounter using real engine damage', () => {
  for (const [chapter, data] of Object.entries(CAMPAIGN)) {
    for (const [index, beat] of data.beats.entries()) {
      if (!['clash', 'hold'].includes(beat.kind)) continue
      const g = at(Number(chapter), index)
      for (let turn = 1; turn <= 5400 && g.index === index; turn++) {
        if (!g.squadStarted) Object.assign(g.player, g.target)
        const p = g.player
        const e = g.enemies.reduce(
          (nearest, enemy) =>
            !nearest ||
            Math.hypot(enemy.x - p.x, enemy.y - p.y) < Math.hypot(nearest.x - p.x, nearest.y - p.y)
              ? enemy
              : nearest,
          null,
        )
        const x = e ? e.x + (e.tarshield ? 22 : 0) : g.target.x
        const y = e ? e.y : g.target.y
        g.step(1 / 60, {
          x: Math.abs(x - p.x) > 28 ? Math.sign(x - p.x) : 0,
          y: Math.abs(y - p.y) > 22 ? Math.sign(y - p.y) : 0,
          aimX: e?.x,
          aimY: e?.y,
          attack: true,
          q: turn % 9 === 0,
          e: turn % 11 === 0,
          r: turn % 13 === 0,
          guard: turn % 24 < 13,
        })
      }
      assert.equal(g.index, index + 1, `chapter ${chapter}: ${beat.name}`)
    }
  }
})

test('Chapter IV migrates legacy landmarks without skipping the new required ship work', () => {
  for (const [legacy, expected] of [
    [0, 0],
    [3, 3],
    [4, 4],
    [5, 14],
    [6, 19],
    [7, 20],
  ]) {
    const migrated = readCampaignSave({ chapter: 4, beat: legacy })
    assert.equal(migrated.beat, expected)
    assert.equal(migrated.layout, 2)
    assert.deepEqual(readCampaignSave(migrated), migrated)
  }
})

test('Aled switches stance and telegraphs a directional counter with a timed parry response', () => {
  const game = at(
    12,
    CAMPAIGN[12].beats.findIndex((b) => b.boss === 'Aled Fenn'),
  )
  Object.assign(game.player, game.target)
  game.step(1 / 60)
  const boss = game.enemies.find((e) => e.campaignBoss)
  boss.hp = 10
  assert.equal(mirrorPhase(boss), 2)
  Object.assign(game.player, { x: boss.x - 90, y: boss.y })
  game.mirrorDuel = { phase: 1, cool: 0 }
  const events = []
  stepWestGateDuel(game, 0.016, events)
  assert.ok(game.mirrorSweep)
  assert.equal(withinSweep(game.player, game.mirrorSweep), true)
  assert.equal(withinSweep({ x: boss.x + 90, y: boss.y }, game.mirrorSweep), false)
  game.player.guard = true
  game._s.parryTimer = 0.2
  stepWestGateDuel(game, 1, events)
  // The end of the tell has not yet struck a remote player.
  assert.equal(boss.hp,10)
  for(let i=0;i<30&&game.mirrorSweep;i++)stepWestGateDuel(game,1/60,events)
  assert.equal(boss.hp, 8)
  assert.ok(events.some((e) => e.type === 'parry'))
  assert.equal(game.player.hp, 100)
})

test('legacy terrace and cathedral saves migrate the known location and preserve inventory', () => {
  for (const [chapter, old, next] of [
    [5, 5, 13],
    [5, 7, 15],
    [6, 4, 10],
    [6, 7, 14],
  ]) {
    const save = readCampaignSave({ chapter, beat: old })
    assert.equal(save.beat, next)
    assert.equal(save.layout, 2)
  }
  assert.equal(new CampaignGame({ chapter: 6, beat: 4 }).items.has('order'), true)
})

test('the old Hollow Kingdom waystation checkpoint starts at a real, unhitched sled', () => {
  const old = { chapter: 9, beat: 8, layout: 2 }
  const g = new CampaignGame(old)
  assert.equal(g.stage, 'haul')
  assert.equal(g.sled.hitched, false)
  assert.equal(g.prompt()?.name, 'Hitch the grain sled')
  assert.equal(g.objective()[1], g.sled)
  g.act()
  assert.equal(g.sled.hitched, true)
  assert.match(g.objective()[0], /lee fence/)
  const x = g.sled.x
  for (let i = 0; i < 52; i++) g.step(1 / 60, { x: 1 })
  assert.ok(g.sled.x > x + 15, 'real walking pulls the sled forward')
  assert.equal(g.prompt(), null)
})

test('grain stops store only valid progress and reload the load at the last safe stop', () => {
  const state = { chapter: 9, beat: 8, layout: 2 }
  assert.equal(readCampaignSave({ ...state, cargo: 999 }).cargo, 2)
  assert.equal(readCampaignSave({ ...state, cargo: -2 }).cargo, undefined)
  assert.equal(readCampaignSave({ ...state, beat: 9, cargo: 2 }).cargo, undefined)
  assert.equal(readCampaignSave({ chapter: 8, beat: 8, layout: 2, cargo: 1 }).cargo, undefined)
  const g = new CampaignGame({ ...state, cargo: 1 })
  assert.deepEqual({ x: g.sled.x, y: g.sled.y }, g.grainStop(0))
  assert.equal(g.prompt()?.name, 'Hitch the grain sled')
  assert.equal(g.checkpointState().cargo, 1)
  g.player.hp = 0
  g.step(1 / 60, {})
  assert.equal(g.checkpointState().cargo, 1)
  assert.deepEqual({ x: g.sled.x, y: g.sled.y }, g.grainStop(0))
})

test('arrival without the sled cannot unload the waystation grain', () => {
  const g = new CampaignGame({ chapter: 9, beat: 8, layout: 2, cargo: 2 })
  g.act()
  Object.assign(g.player, g.grainStop(2))
  assert.equal(g.prompt(), null)
  assert.deepEqual(g.act(), [])
  Object.assign(g.sled, g.grainStop(2))
  assert.equal(g.prompt()?.name, 'Unload the winter grain')
  assert.ok(g.act().some(({ type }) => type === 'checkpoint'))
  assert.equal(g.index, 9)
  assert.equal(g.sled, null)
  assert.equal(g.checkpointState().cargo, undefined)
  assert.match(g.objective()[0], /broken treaty/)
})
