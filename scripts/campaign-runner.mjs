import {watchPoint,WATCH_RING} from '../src/watchBell.js'
import {menderPoint} from '../src/menderYard.js'
import {redoubtPoint} from '../src/fieldRedoubt.js'
import {granaryPoint} from '../src/granaryYard.js'
import { arcadePoint } from '../src/marketArcade.js'
import { MINT_SWITCH,mintSwitchFree,mintParked,mintContact,mintRailOffset } from '../src/mintTransfer.js'
import { textilePoint } from '../src/textileQuarter.js'
import { nextWaypoint } from '../src/guidance.js'
import { STAIR_WEIGHTS, stairPoint } from '../src/stairBalance.js'
import { CampaignGame, nextCampaignSegment, pathY } from '../src/campaign.js'
import { pathToFileURL } from 'node:url'

const dist = (a, b) => Math.hypot(a.x - b.x, a.y - b.y)
const between = (a, b) => Math.max(-1, Math.min(1, (b - a) / 34))
export function runCampaign(seed = { chapter: 4, memory: 2, beat: 0 }, options={}) {
  const segments = []
  let state = seed
  for (let index = 0; state; index++) {
    const game = new CampaignGame(state)
    const actualTextileSides=[0,0]
    let actualWatchBell=0,actualWatchRung=false,actualWatchMask=0,actualMenderLane=0,actualArcadeLane=0,actualGranaryLane=0,actualRedoubtLane=0
    let ticks = 0,
      deaths = 0,
      bound = 0,
      last = -1
    for (; game.beat && ticks < 60 * 360; ticks++) {
      const p = game.player,
        pick=game.stairStop&&game.stair.phase===1&&game.stair.carry<0
          ? STAIR_WEIGHTS[(game.stair.mask&1)?1:0] : null,
        rail=game.mintStop?.action==='rail'&&!mintParked(game.mint),
        wantSwitch=rail&&mintSwitchFree(game.mint)&&options.mintBranch&&game.mint.branch!==options.mintBranch,
        watchBell=game.watchStop?.action==='ring'?options.watchBell:null,
        menderSide=game.menderStop?.action==='choose'?options.menderSide:null,
        redoubtSide=game.redoubtStop?.action==='choose'?options.redoubtSide:null,
        granarySide=game.granaryStop?.action==='choose'?options.granarySide:null,
        arcadeSide=game.arcadeStop?.action==='choose'?options.arcadeSide:null,
        selectedSide=game.textileStop?.action==='choose'?options.textileSides?.[game.textile.phase===0?0:1]:null,
        t = watchBell?watchPoint(game.watch,watchBell,x=>pathY(game.data.path,x)):menderSide?menderPoint(game.mender,menderSide,x=>pathY(game.data.path,x)):redoubtSide?redoubtPoint(game.redoubt,redoubtSide,x=>pathY(game.data.path,x)):granarySide?granaryPoint(game.granary,granarySide,x=>pathY(game.data.path,x)):arcadeSide?arcadePoint(game.arcade,arcadeSide,x=>pathY(game.data.path,x)):wantSwitch?{x:MINT_SWITCH.x,y:pathY(game.data.path,MINT_SWITCH.x)+MINT_SWITCH.offset}:selectedSide?textilePoint(game.textile,selectedSide,x=>pathY(game.data.path,x)):pick ? stairPoint(pick,x=>pathY(game.data.path,x)) : game.sled ? game.objective()[1] : game.target
      if (game.index !== last) {
        bound = 0
        last = game.index
      }
      bound++
      if (bound > 60 * 110)
        throw Error(
          game.segmentTitle +
            ': ' +
            game.objective()[0] +
            ' stuck for ' +
            Math.round(bound / 60) +
            's; player=' +
            JSON.stringify({ x: p.x, y: p.y, t, enemy: game.enemies.map((e) => [e.x, e.y, e.hp]) }),
        )
      if (game.prompt()&&!(options.watchFight&&game.watchStop?.action==='ring')&&(!game.stairStop||dist(p,t)<21)&&(!rail||wantSwitch)) {
        if (game.speak()) game.advance([])
        else game.act()
        continue
      }
      const e = game.carriedLamp || (game.riverStop && game.river>0&&game.river<8) ? null : game.enemies.filter(e=>!e.watchSentry||e.watchAlerted||options.watchFight&&game.watch.phase===WATCH_RING).reduce(
        (best, one) => (!best || dist(p, one) < dist(p, best) ? one : best),
        null,
      )
      let go = t,pushing=false
      if (e && game.beat.kind === 'hold' && game.held < game.beat.seconds && dist(p, t) > 45) go = t
      else if (e) {
        go = { x: e.x + (e.tarshield ? 22 : 0), y: e.y }
      }
      if(!e&&rail&&!wantSwitch&&mintContact(game.mint,p,x=>pathY(game.data.path,x),1)){
        pushing=true
        go={x:game.mint.cartX+40,y:pathY(game.data.path,p.x)+mintRailOffset(game.mint.cartX,game.mint.branch)}
      }
      // Follow the authored centre line around corners, then move away from its edge to interact.
      if (!e && !game.granaryStop && !game.menderStop && !game.watchStop && !['north-pass','west-passage','portcullis','ossuary','market-crossing','cistern','frozen-river','draft-pass','signal-optic','field-line','banner-ford','stair-balance','royal-stair','textile-yard','mint-transfer','public-approach','nave-screen','market-arcade'].includes(game.beat.kind) && Math.abs(p.x - go.x) > 95) {
        const x = p.x + Math.sign(go.x - p.x) * 56
        go = { x, y: pathY(game.data.path, x) }
      }
      if((game.beat.boss==='Aled Fenn'||game.watchStop||game.menderStop||game.textileStop||game.mintStop||game.approachStop||game.naveStop||game.arcadeStop||game.granaryStop||game.redoubtStop)&&!pushing&&dist(p,go)>28)go=nextWaypoint(p,go,(x,y)=>!game.canStand(x,y,5))
      const cutting=game.cisternStop?.action==='cut'||game.textileStop?.action==='cut'
      const guard = game.menderStop?.action==='slide'||game.redoubtStop?.action==='hide'||game.granaryStop?.action==='ice' || !!game.naveEngaged || !!game.fordStop || game.fieldStop&&game.field===4 || !!game.opticStop || !!game.draftStop || game.riverStop && game.river===2 || game.carriedLamp || ['ember', 'vault-floor', 'rolling-cargo', 'portcullis'].includes(game.beat.kind) || game.data.unarmed || (ticks % 24 < 11 && !!e)
      const dx = go.x - p.x,
        dy = go.y - p.y
      const input = {
        x: between(p.x, go.x),
        y: between(p.y, go.y),
        guard,
        attack: !!e || cutting,
        aimX: e?.x ?? (cutting?t.x:undefined),
        aimY: e?.y ?? (cutting?t.y:undefined),
        q: (!!e || game.beat.kind === 'conductor') && ticks % 9 === 0,
        e: !!e && ticks % 11 === 0,
        r: !!e && ticks % 13 === 0,
      }
      if (e&&(!(game.watchStop||game.menderStop||game.mintStop||game.approachStop||game.naveStop||game.granaryStop||game.redoubtStop)||dist(p,e)<45)) {
        if (Math.abs(dx) < 26) input.x = 0
        if (Math.abs(dy) < 21) input.y = 0
      }
      if(pushing){input.x=1;input.y=between(p.y,go.y)}
      const events = game.step(1 / 60, input)
      if(game.watchStop&&game.watch.bell){actualWatchBell=game.watch.bell;actualWatchRung=game.watch.rung;actualWatchMask=game.watch.mask}
      if(game.menderStop&&game.mender.lane)actualMenderLane=game.mender.lane
      if(game.redoubtStop&&game.redoubt.lane)actualRedoubtLane=game.redoubt.lane
      if(game.granaryStop&&game.granary.lane)actualGranaryLane=game.granary.lane
      if(game.arcadeStop&&game.arcade.lane)actualArcadeLane=game.arcade.lane
      if(game.textileStop){
        if(game.textile.lane)actualTextileSides[0]=game.textile.lane
        if(game.textile.dyeLane)actualTextileSides[1]=game.textile.dyeLane
      }
      deaths += events.filter((e) => e.type === 'respawn').length
    }
    if (game.beat) throw Error(game.segmentTitle + ': did not complete')
    const row = {
      segment: game.segmentTitle,
      chapter: game.chapter,
      memory: game.memory,
      seconds: Number((ticks / 60).toFixed(1)),
      deaths,
      ...((options.watchBell||options.watchFight)&&game.chapter===5&&!game.memory?{watchBell:actualWatchBell,watchRung:actualWatchRung,watchMask:actualWatchMask}:{}),
      ...(options.menderSide&&game.chapter===10&&!game.memory?{menderSide:actualMenderLane}:{}),
      ...(options.redoubtSide&&game.chapter===8&&!game.memory?{redoubtSide:actualRedoubtLane}:{}),
      ...(options.granarySide&&game.chapter===9&&!game.memory?{granarySide:actualGranaryLane}:{}),
      ...(options.arcadeSide&&game.chapter===11&&!game.memory?{arcadeSide:actualArcadeLane}:{}),
      ...(options.textileSides&&game.chapter===10&&!game.memory?{textileSides:actualTextileSides}:{}),
      ...(options.mintBranch&&game.chapter===7&&!game.memory?{mintBranch:game.mintBranch}:{}),
    }
    segments.push(row)
    if(options.stopAfterChapter===game.chapter&&!game.memory)break
    state = nextCampaignSegment(game.checkpointState())
    if (index >= 30) throw Error('Campaign transition loop.')
  }
  return segments
}
if (import.meta.url === pathToFileURL(process.argv[1] || '').href) {
  const segments = runCampaign()
  console.log('Simulation with direct engine input; not human playtime.')
  console.table(segments)
}
