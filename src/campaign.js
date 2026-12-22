import {WATCH_MIN,WATCH_WIDE,WATCH_END,WATCH_RING,WATCH_CROSS,WATCH_EXIT,watchWidth,watchBlocked,readWatch,watchPoint,watchSide,watchPost,watchInvestigation,watchCheckpoint} from './watchBell.js'
import {MENDER_MIN,MENDER_END,menderWidth,readMender,menderBlocked,menderPoint,menderSide,menderContact,menderCheckpoint,shiftMender} from './menderYard.js'
import {REDOUBT_MIN,REDOUBT_WIDE,REDOUBT_END,REDOUBT_HIDE,REDOUBT_GATE,REDOUBT_CHARGE,redoubtWidth,redoubtBlocked,readRedoubt,redoubtPoint,redoubtSide,redoubtCheckpoint} from './fieldRedoubt.js'
import {GRANARY_MIN,GRANARY_WIDE,GRANARY_END,granaryWidth,granaryBlocked,readGranary,granaryPoint,granarySide,granaryCheckpoint,newGranaryGlide,stepGranaryGlide} from './granaryYard.js'
import {ARCADE_MIN,ARCADE_WIDE,ARCADE_END,arcadeWidth,arcadeBlocked,arcadeSeen,readArcade,arcadePoint,arcadeSide,arcadeCheckpoint} from './marketArcade.js'
import {NAVE_MIN,NAVE_WIDE,NAVE_END,NAVE_PIVOT_PHASE,NAVE_FINISHED,naveWidth,readNave,navePoint,naveCheckpoint,naveBlocked,naveHandleNear,turnNave} from './naveScreen.js'
import {PUBLIC_MIN,PUBLIC_WIDE,PUBLIC_END,publicWidth,readPublicApproach,publicPoint,publicCheckpoint,publicBlocked} from './publicApproach.js'
import { MINT_BEAT,MINT_END,MINT_INITIAL,MINT_WIDE,MINT_CART,MINT_RAIL_SQUAD,mintWidth,readMint,mintFinished,mintBlocked,mintSwitchPrompt,mintPoint,mintCheckpoint,mintParked,pushMintCart } from './mintTransfer.js'
import { TEXTILE_BEAT, TEXTILE_END, textileWidth, textileBlocked, readTextile, textilePoint, textileCheckpoint, textileSide } from './textileQuarter.js'
import { ROYAL_STAIR_BEAT, ROYAL_STOPS, ROYAL_ACTION_NOTES, royalPoint, readRoyalStair, royalStairBlocked, royalTarget } from './royalStair.js'
import { STAIR_FIGHT, STAIR_PAN, STAIR_LOAD, STAIR_EXIT, STAIR_GATE, stairPoint, stairBlocked, stairWeight, readStairBalance, stairInteraction, useStairBalance } from './stairBalance.js'
import { FORD_STOPS, FORD_NEAR, FORD_HADDA_END, fordPoint, fordBlocked, fordChannel, fordDrift, stepFordCarrier, readFord } from './bannerFord.js'
import { FIELD_ENTRY, FIELD_MIN, FIELD_STOPS, OPENING_CHARGES, CAPTAIN_CHARGES, fieldPoint, fieldBlocked, readField, chargeFrame, chargeContact } from './fieldCharge.js'
import { SIGNAL_STOPS, signalPoint, signalCheckpoint, readSignal, makeSignalLever, signalGrip, stepSignalLever } from './signalOptic.js'
import { DRAFT_OPEN, DRAFT_STOPS, draftPoint, draftBlocked, readDraft, draftDisplacement } from './draftPass.js'
import { RIVER_POINTS, ICE_BREAK, readRiver, riverPoint, riverCheckpoint, riverBlocked, iceStress } from './frozenRiver.js'
import { CISTERN_STOPS, cisternPoint, cisternBlocked, readCistern, ropeCut } from './cistern.js'
import {
  westEntry, westLaneTarget, westGeometryBlocked, clipWestShot,
  readWestLane, chainRatchet, portcullisExit,
  makeWestChain, chainPrompt, chainTarget, stepWestChain,
} from './westPass.js'
import { MARKET_STOPS, WATER_CART, readMarketCrossing, marketPoint, marketCart, cartHandle, crossingTarget, marketBlocked, pushWaterCart, marketSeen } from './marketCrossing.js'
import { OSSUARY_STOPS, ossuaryBlocked, ossuaryPoint, ossuaryLamp, lampCarried, readOssuary } from './ossuary.js'
import { northBlocked, northPoint, readNorthPass } from './northPass.js'
import { readLashes, makeRolls, nearestLoad, lashable, tickRoll } from './rollingCargo.js'
import { BANNER_STOPS, bannerPoint, bannerStatus, stepBanner } from './fieldBanner.js'
import { VAULT_FLOOR, VAULT_LIP, crossSpan, spanGeometry } from './vaultFloor.js'
import { LOWER_BEACON, emberPrompt, emberTarget, heatAfterCrossing } from './beaconEmber.js'
import { WEST_WINCH, WEST_BRACED, bracePrompt, nearestBrace, readBraceMask } from './gateBraces.js'
import { CHOIR_LATCH, CHOIR_MIRRORS, relayTarget, relayTurn } from './choirRelay.js'
import { MARKET_AWNINGS, awningTarget, crossAwning } from './marketAwnings.js'
import { capstanTarget, tickCapstan } from './capstan.js'
import { GRAIN_STOPS, makeGrainSled, grainPrompt, tickGrainSled, withinGrainStop } from './grainSled.js'
import { Game } from './engine.js'
import {
  createCrossbowman,
  createHookman,
  createNetter,
  createRodbearer,
  createSergeant,
  createTarshield,
} from './harbor.js'
import { CAMPAIGN, INTERLUDES, ROMAN } from './campaignData.js'
import { LEGACY_SHIP_BEATS } from './chapterFour.js'
import { Tide } from './tide.js'
import { stepWestGateDuel, musterBlocked } from './westGateDuel.js'
import { MOVE_STYLES, SETPIECES, circuitKey } from './setpieces.js'

const SPECIAL = {
  hook: createHookman,
  net: createNetter,
  rod: createRodbearer,
  tar: createTarshield,
}
const protectedShipZone = (b) => ['Bilge passage', 'Chart room'].includes(b?.zone)
const clamp = (x, a, b) => Math.max(a, Math.min(b, x))
const distance = (a, b) => Math.hypot(a.x - b.x, (a.y - b.y) * 1.4)
const validMemory = (id) =>
  (typeof id === 'number' && Number.isInteger(id) && id >= 2 && id <= 12) || id === 'chapel'

export function readCampaignSave(raw) {
  if (!raw || !Number.isInteger(raw.chapter) || !CAMPAIGN[raw.chapter]) return null
  const memory = validMemory(raw.memory) ? raw.memory : null
  if (
    memory &&
    !(memory === 'chapel' && raw.chapter === 12) &&
    memory !== raw.chapter &&
    !(raw.chapter === 4 && memory >= 2 && memory <= 3)
  )
    return null
  const data = memory ? INTERLUDES[memory] : CAMPAIGN[raw.chapter]
  const layout = data.layout
  if (raw.layout !== undefined && raw.layout !== layout) return null
  const beat =
    layout === 2 && raw.layout === undefined
      ? (data.legacy || LEGACY_SHIP_BEATS)[raw.beat]
      : raw.beat
  if (!Number.isInteger(beat) || beat < 0 || beat > data.beats.length) return null
  const key = circuitKey(raw.chapter, beat)
  const markers = !memory && SETPIECES[key]
  const circuit =
    markers && Number.isInteger(raw.circuit) ? clamp(raw.circuit, 0, markers.length - 1) : 0
  const relay = data.beats[beat]?.kind === 'relay'
    ? Number.isInteger(raw.relay) && raw.relay >= 0 && raw.relay < 9
      ? raw.relay
      : raw.circuit === 2 ? 5 : raw.circuit === 1 ? 2 : 0
    : 0
  const lash = data.beats[beat]?.kind === 'rolling-cargo' ? readLashes(raw.lash) : null
  const rally = data.beats[beat]?.kind === 'banner-escort' && raw.rally === 1 ? 1 : 0
  const vault = data.beats[beat]?.kind === 'vault-floor' && Number.isInteger(raw.vault)
    ? clamp(raw.vault, 0, 3) : 0
  const braces = data.beats[beat]?.kind === 'brace-gate' ? readBraceMask(raw.braces) : 0
  const westLane = data.beats[beat]?.kind === 'west-passage' ? readWestLane(raw.westLane) : 0
  const portcullis = data.beats[beat]?.kind === 'portcullis' && raw.portcullis === true
  const market = data.beats[beat]?.kind === 'market-crossing' ? readMarketCrossing(raw.market) : 0
  const ossuary = data.beats[beat]?.kind === 'ossuary' ? readOssuary(raw.ossuary) : 0
  const optic=data.beats[beat]?.kind==='signal-optic'?readSignal(raw.optic,raw.circuit):0
  const ford=data.beats[beat]?.kind==='banner-ford'?readFord(raw.ford):0
  const field=data.beats[beat]?.kind==='field-line'?readField(raw.field):0
  const redoubt=raw.chapter===8&&!memory&&beat===0?
    field>0?readRedoubt({phase:REDOUBT_END,lane:raw.redoubt?.lane===1?1:-1}):readRedoubt(raw.redoubt,raw.field===0):null
  const draft = data.beats[beat]?.kind==='draft-pass' ? readDraft(raw.draft) : 0
  const river = data.beats[beat]?.kind === 'frozen-river' ? readRiver(raw.river) : 0
  const riverBroken = raw.chapter === 9 && !memory && beat >= 10 && raw.riverBroken === true
  const riverBowDown = data.beats[beat]?.kind === 'frozen-river' && raw.riverBowDown === true
  const royal = data.beats[beat]?.kind === 'royal-stair' ? readRoyalStair(raw.royal) : 0
  const stair = data.beats[beat]?.kind === 'stair-balance' ? readStairBalance(raw.stair) : null
  const granary=raw.chapter===9&&!memory&&beat===0?readGranary(raw.granary):null
  const arcade=data.beats[beat]?.kind==='market-arcade'?readArcade(raw.arcade):null
  const nave=data.beats[beat]?.kind==='nave-screen'?readNave(raw.nave):null
  const approach=data.beats[beat]?.kind==='public-approach'?readPublicApproach(raw.approach,raw.circuit):0
  const mint=data.beats[beat]?.kind==='mint-transfer'?readMint(raw.mint):null
  const mintBranch=raw.chapter===7&&!memory&&beat>MINT_BEAT&&raw.mintBranch===1?1:-1
  const watch=raw.chapter===5&&!memory&&beat===0?readWatch(circuit>0?{phase:WATCH_END,bell:raw.watch?.bell===1?1:-1,mask:3}:raw.watch):null
  const mender=raw.chapter===10&&!memory&&beat===0?readMender(circuit>0?{phase:MENDER_END,lane:raw.mender?.lane===1?1:-1}:raw.mender):null
  const textile=data.beats[beat]?.kind==='textile-yard'?readTextile(raw.textile):null
  const cistern = data.beats[beat]?.kind === 'cistern' ? readCistern(raw.cistern) : 0
  const north = data.beats[beat]?.kind === 'north-pass' ? readNorthPass(raw.north) : 0
  const cargo =
    data.beats[beat]?.kind === 'haul' && Number.isInteger(raw.cargo)
      ? clamp(raw.cargo, 0, GRAIN_STOPS.length - 1)
      : 0
  return {
    chapter: raw.chapter,
    memory,
    beat,
    ...(layout ? { layout } : {}),
    ...(circuit ? { circuit } : {}),
    ...(cargo ? { cargo } : {}),
    ...(north ? { north } : {}),
    ...(royal ? { royal } : {}),
    ...(stair?.phase ? { stair } : {}),
    ...(cistern ? { cistern } : {}),
    ...(watch?.phase?{watch}:{}),
    ...(mender?.phase?{mender}:{}),
    ...(textile?.phase ? { textile } : {}),
    ...(mint?.phase ? { mint } : {}),
    ...(approach?{approach}:{}),
    ...(nave?.phase?{nave}:{}),
    ...(arcade?.phase?{arcade}:{}),
    ...(granary?.phase?{granary}:{}),
    ...(mintBranch===1?{mintBranch}:{}),
    ...(field ? { field } : {}),
    ...(redoubt?.phase?{redoubt}:{}),
    ...(ford ? { ford } : {}),
    ...(draft ? { draft } : {}),
    ...(optic ? { optic } : {}),
    ...(river ? { river: riverBroken&&river===2?1:river } : {}),
    ...(riverBroken ? { riverBroken } : {}),
    ...(riverBowDown ? { riverBowDown } : {}),
    ...(ossuary ? { ossuary } : {}),
    ...(market ? { market } : {}),
    ...(westLane ? { westLane } : {}),
    ...(portcullis ? { portcullis } : {}),
    ...(relay ? { relay } : {}),
    ...(braces ? { braces } : {}),
    ...(vault ? { vault } : {}),
    ...(rally ? { rally } : {}),
    ...(lash?.some(v => v !== null) ? { lash } : {}),
  }
}

export function nextCampaignSegment(s) {
  if (s.memory === 2) return { chapter: 4, memory: 3, beat: 0 }
  if (s.memory === 3) return { chapter: 4, memory: null, beat: 0 }
  if (s.memory === 'chapel') return { chapter: 12, memory: null, beat: 0 }
  if (s.memory === 11) return { chapter: 12, memory: 'chapel', beat: 0 }
  if (s.memory === 12) return null
  if (s.memory) return { chapter: s.chapter + 1, memory: null, beat: 0 }
  return { chapter: s.chapter, memory: s.chapter, beat: 0 }
}

export function pathY(path, x) {
  for (let i = 1; i < path.length; i++) {
    const [ax, ay] = path[i - 1],
      [bx, by] = path[i]
    if (x <= bx) return ay + (by - ay) * clamp((x - ax) / (bx - ax), 0, 1)
  }
  return path.at(-1)[1]
}
export const pointAt = (path, x) => ({ x, y: pathY(path, x) })
export function corridorWidth(style) {
  return {
    ship: 103,
    beacon: 122,
    cathedral: 101,
    vault: 106,
    field: 171,
    snow: 111,
    ash: 123,
    market: 106,
    gate: 143,
  }[style]
}

export class CampaignGame extends Game {
  constructor(raw = { chapter: 4, memory: 2, beat: 0 }) {
    const s = readCampaignSave(raw)
    if (!s) throw new RangeError('Invalid Ashen Crown campaign checkpoint')
    const data = s.memory ? INTERLUDES[s.memory] : CAMPAIGN[s.chapter]
    const minX = s.chapter===5&&!s.memory?WATCH_MIN:s.chapter===10&&!s.memory?MENDER_MIN:s.chapter===9&&!s.memory?GRANARY_MIN:s.chapter===11&&!s.memory?ARCADE_MIN:s.chapter===6&&!s.memory?NAVE_MIN:s.chapter===12&&!s.memory?PUBLIC_MIN:s.chapter===8&&!s.memory?REDOUBT_MIN:data.path[0][0]-192,
      maxX = data.path.at(-1)[0] + 168
    const wide = corridorWidth(data.style)
    const widthAt=s.chapter===5&&!s.memory?watchWidth:s.chapter===8&&!s.memory?redoubtWidth:s.chapter===9&&!s.memory?granaryWidth:s.chapter===11&&!s.memory?arcadeWidth:s.chapter===6&&!s.memory?naveWidth:s.chapter===12&&!s.memory?publicWidth:s.chapter===10&&!s.memory?x=>menderWidth(x,textileWidth):s.chapter===7&&!s.memory?mintWidth:()=>wide
    super(
      (x, y) => x < minX || x > maxX || Math.abs(y - pathY(data.path, x)) > widthAt(x),
      () => false,
      {
        sky:
          data.style === 'ship' && protectedShipZone(data.beats[s.beat])
            ? 'indoors'
            : data.stormBeat !== undefined && s.beat > data.stormBeat
              ? 'storm'
              : data.sky,
        lightningDisabled: data.unarmed,
        tide: data.style === 'ship' && !data.memory ? new Tide() : null,
      },
    )
    this.campaign = true
    this.wave = 3
    this.data = data
    this.chapter = s.chapter
    this.memory = s.memory
    this.index = s.beat
    this.circuitIndex = s.circuit || 0
    this.cargo = s.cargo || 0
    this.north = s.north || 0
    this.cistern = s.cistern || 0
    this.textile=readTextile(s.textile)
    this.mender=readMender(s.mender)
    this.watch=readWatch(s.watch)
    this.watchBellAt=this.watch.rung?0:null
    this.watchSpawned=false
    this.granary=readGranary(s.granary)
    this.granaryGlide=newGranaryGlide()
    this.arcade=readArcade(s.arcade)
    this.arcadeNotice=0
    this.nave=readNave(s.nave)
    this.naveEngaged=false
    this.approach=s.approach||0
    this.mint=readMint(s.mint)
    this.mintBranch=s.mintBranch===1?1:-1
    this.stair = readStairBalance(s.stair)
    this.royal = s.royal || 0
    this.river = s.river || 0
    this.draft=s.draft||0
    this.field=s.field||0
    this.redoubt=readRedoubt(s.redoubt,s.field>0)
    this.redoubtStart=this.redoubt.phase===REDOUBT_HIDE&&!this.redoubt.open?0:null
    this.ford=s.ford||0
    this.chargeHits=new Map()
    this.chargeCues=new Map()
    this.optic=s.optic||0
    this.signalLever=makeSignalLever()
    this.draftNotice=0
    this.riverBroken=!!s.riverBroken
    this.riverBowDown=!!s.riverBowDown
    this.riverScout=false
    this.riverStress=0
    this.ossuary = s.ossuary || 0
    this.market = s.market || 0
    this.waterCart = marketCart(s.beat>7?1:this.market)
    this.marketNotice=0
    this.ossuaryScout = false
    this.westLane = s.westLane || 0
    this.portcullis = !!s.portcullis
    this.westChain = null
    if (s.chapter === 12 && !s.memory) {
      const old = this.blocked
      this.blocked = (x, y) => old(x,y) || westGeometryBlocked(x, y-pathY(data.path,x),
        this.index < 3 || (this.index === 3 && !this.portcullis)) ||
        royalStairBlocked(x,y-pathY(data.path,x),this.royalPhase)||
        publicBlocked(x,y-pathY(data.path,x),this.approachPhase)||musterBlocked(x,y,px=>pathY(data.path,px))
      this.crossbowCover = (e, x, y) => clipWestShot(e,x,y,
        (px,py) => this.blocked(px,py))
    }
    if (s.chapter === 10 && !s.memory) {
      const old=this.blocked
      this.blocked=(x,y)=>old(x,y)||menderBlocked(x,y-pathY(data.path,x),this.menderState)||textileBlocked(x,y-pathY(data.path,x),this.textilePhase)||cisternBlocked(x,y-pathY(data.path,x),this.index<8?0:this.index===8?this.cistern:CISTERN_STOPS.length)
      this.crossbowCover=(e,x,y)=>clipWestShot(e,x,y,(px,py)=>this.blocked(px,py))
    }
    if(s.chapter===7&&!s.memory){
      const old=this.blocked
      this.blocked=(x,y)=>old(x,y)||mintBlocked(x,y-pathY(data.path,x),this.mintState)||stairBlocked(x,y-pathY(data.path,x),this.stairOpen)
      this.crossbowCover=(e,x,y)=>clipWestShot(e,x,y,(px,py)=>this.blocked(px,py))
    }
    if(s.chapter===8&&!s.memory){
      const old=this.blocked
      this.blocked=(x,y)=>old(x,y)||fieldBlocked(x,y-pathY(data.path,x))||fordBlocked(x,y-pathY(data.path,x))||redoubtBlocked(x,y-pathY(data.path,x),this.redoubtOpen)
      this.crossbowCover=(e,x,y)=>clipWestShot(e,x,y,(px,py)=>this.blocked(px,py))
    }
    if (s.chapter === 5 && !s.memory) {
      const old=this.blocked
      this.blocked=(x,y)=>old(x,y)||watchBlocked(x,y-pathY(data.path,x))||draftBlocked(x,y-pathY(data.path,x),this.index<7?0:this.index===7?this.draft:DRAFT_STOPS.length)
      this.crossbowCover=(e,x,y)=>clipWestShot(e,x,y,(px,py)=>this.blocked(px,py))
    }
    if (s.chapter === 9 && !s.memory) {
      const old = this.blocked
      this.blocked = (x,y) => old(x,y) || northBlocked(x, y - pathY(data.path,x), this.index <= 1) || riverBlocked(x,y-pathY(data.path,x),this.riverBroken)||granaryBlocked(x,y-pathY(data.path,x),this.granaryPhase)
      this.crossbowCover=(e,x,y)=>e.x<-1440||x<-1440?clipWestShot(e,x,y,(px,py)=>this.blocked(px,py)):null
    }
    if (s.chapter === 6 && !s.memory) {
      const old = this.blocked
      this.blocked = (x,y) => old(x,y) || ossuaryBlocked(x, y-pathY(data.path,x),
        this.index < 2 ? 0 : this.index === 2 ? this.ossuary : OSSUARY_STOPS.length)||naveBlocked(x,y-pathY(data.path,x),this.naveState)
      this.crossbowCover = (e,x,y) => clipWestShot(e,x,y,(px,py)=>this.blocked(px,py))
    }
    if (s.chapter === 11 && !s.memory) {
      const old=this.blocked
      this.blocked=(x,y)=>old(x,y)||marketBlocked(x,y-pathY(data.path,x),
        this.waterCart.x,this.index>7||(this.index===7&&this.market>=4))||arcadeBlocked(x,y-pathY(data.path,x),this.arcadePhase)
    }
    this.relay = s.relay || 0
    this.braces = s.braces || 0
    this.vault = s.vault || 0
    this.rally = s.rally || 0
    this.lash = readLashes(s.lash)
    this.rollNotice = 0
    this.vaultNotice = 0
    this.heat = 1
    this.sled = null
    this.hazardCycle = -1
    this.mirrorDuel = null
    this.mirrorSweep = null
    this.conductor = null
    this.escort = null
    this.elapsed = 0
    this.held = 0
    this.squadStarted = false
    this.warning = null
    this.flare = 0
    this.grace = 0
    this.patrol = null
    this.minX = minX
    this.maxX = maxX
    this.width = wide
    this.widthAt=widthAt
    this.maxGroundWidth=s.chapter===5&&!s.memory?WATCH_WIDE:s.chapter===8&&!s.memory?REDOUBT_WIDE:s.chapter===9&&!s.memory?GRANARY_WIDE:s.chapter===11&&!s.memory?ARCADE_WIDE:s.chapter===6&&!s.memory?NAVE_WIDE:s.chapter===12&&!s.memory?PUBLIC_WIDE:s.chapter===10&&!s.memory?285:s.chapter===7&&!s.memory?MINT_WIDE:wide
    this.locked = false
    this.items = new Set()
    for (const beat of data.beats.slice(0, s.beat)) {
      if (beat.kind === 'collect') this.items.add(beat.item)
      if (beat.kind === 'deliver' || beat.kind === 'ember') this.items.delete(beat.item)
    }
    this.player.fx = 1
    this.player.fy = 0
    Object.assign(this.player, this.checkpoint())
    this.resetAwnings()
    this.resetWestChain()
    this.resetSled()
    this.resetCapstan()
    this.resetRolls()
    this.restoreWatch()
  }
  get beat() {
    return this.data.beats[this.index]
  }
  get stage() {
    return this.beat?.kind ?? 'complete'
  }
  get segmentTitle() {
    return this.memory
      ? this.data.title
      : 'Chapter ' + ROMAN[this.chapter] + ' · ' + this.data.title
  }
  get circuit() {
    return this.memory || this.beat?.kind==='public-approach' ? null : (SETPIECES[circuitKey(this.chapter, this.index)] ?? null)
  }
  grainStop(index) {
    const mark = GRAIN_STOPS[index]
    return { x: mark.x, y: pathY(this.data.path, mark.x) + mark.offset }
  }
  resetSled() {
    if (this.beat?.kind !== 'haul') {
      this.sled = null
      return
    }
    const start = this.cargo > 0
      ? this.grainStop(this.cargo - 1)
      : pointAt(this.data.path, this.data.path[this.index - 1][0] + 47)
    this.sled = makeGrainSled(start.x, start.y)
  }
  resetCapstan() {
    this.capstan = this.beat?.kind === 'capstan'
      ? { ...pointAt(this.data.path, this.data.path[this.index][0]), engaged: false, turn: 0, previous: null }
      : null
  }
  resetAwnings() {
    this.awningIndex = 0
    this.awningNotice = 0
  }
  get awningRow() {
    if (this.beat?.kind !== 'awnings') return null
    const row = MARKET_AWNINGS[this.awningIndex]
    return { ...row, y: pathY(this.data.path, row.x) }
  }
  get vaultSpan() {
    return this.beat?.kind === 'vault-floor' ? VAULT_FLOOR[this.vault >> 1] : null
  }
  get vaultGeometry() {
    const span = this.vaultSpan
    return span && spanGeometry(span, pathY(this.data.path, span.x), !!(this.vault & 1))
  }
  bannerStop(index = this.rally) {
    const mark = BANNER_STOPS[index]
    return bannerPoint(mark, pathY(this.data.path, mark.x))
  }
  get bannerState() {
    return this.escort && this.beat?.kind === 'banner-escort'
      ? bannerStatus(this.escort, this.player, this.enemies, this.bannerStop())
      : null
  }
  resetRolls() {
    this.rollingCargo = this.beat?.kind === 'rolling-cargo'
      ? makeRolls(this.lash, x => pathY(this.data.path,x)) : null
  }
  resetWestChain() {
    this.westChain = this.beat?.kind === 'portcullis'
      ? makeWestChain(this.portcullis) : null
  }
  get westPassTarget() {
    return this.beat?.kind === 'west-passage'
      ? westLaneTarget(this.westLane,this.player,x=>pathY(this.data.path,x)) : null
  }
  get fordStop(){
    return this.beat?.kind==='banner-ford'?fordPoint(FORD_STOPS[this.ford],x=>pathY(this.data.path,x)):null
  }
  get redoubtOpen(){return this.chapter===8&&!this.memory&&(this.index>0||this.redoubt.open)}
  get redoubtStop(){
    if(this.chapter!==8||this.memory||this.index!==0||this.redoubt.phase>=REDOUBT_END)return null
    const yAt=x=>pathY(this.data.path,x)
    return redoubtPoint(this.redoubt,redoubtSide(this.player,yAt),yAt)
  }
  get fieldStop(){
    return this.beat?.kind==='field-line'&&!this.redoubtStop?fieldPoint(FIELD_STOPS[this.field],x=>pathY(this.data.path,x)):null
  }
  get chargeLanes(){
    if(this.chapter!==8||this.memory)return []
    if(this.redoubtStop&&this.redoubtStart!==null&&this.redoubt.phase<=9)return [{...REDOUBT_CHARGE,delay:this.redoubtStart}]
    if(this.fieldStop)return OPENING_CHARGES
    if(this.index===12&&this.squadStarted)return CAPTAIN_CHARGES
    return []
  }
  get fieldRiders(){
    return this.chargeLanes.map(lane=>chargeFrame(lane,this.elapsed)).filter(f=>f?.kind==='rider').map(f=>({
      ...f, y:pathY(this.data.path,f.x)+f.lane.offset, fieldRider:true,
    }))
  }
  get opticStop(){
    return this.beat?.kind==='signal-optic'?signalPoint(this.optic,this.signalLever,x=>pathY(this.data.path,x)):null
  }
  get draftStop() {
    return this.beat?.kind==='draft-pass'?draftPoint(this.draft,x=>pathY(this.data.path,x)):null
  }
  get riverStop() {
    return this.beat?.kind==='frozen-river'?riverPoint(this.river,this.player,this.riverBroken,x=>pathY(this.data.path,x)):null
  }
  get royalPhase() {
    return this.index > ROYAL_STAIR_BEAT ? ROYAL_STOPS.length : this.index === ROYAL_STAIR_BEAT ? this.royal : 0
  }
  get royalStop() {
    return this.beat?.kind === 'royal-stair'
      ? royalTarget(this.royal,this.player,x=>pathY(this.data.path,x)) : null
  }
  get stairOpen() { return this.index > 3 || this.index === 3 && this.stair.phase === 2 }
  get stairStop() {
    if(this.beat?.kind !== 'stair-balance')return null
    const yAt=x=>pathY(this.data.path,x)
    if(this.stair.phase===0)return {...stairPoint(STAIR_FIGHT,yAt),name:'Clear the assay landing'}
    if(this.stair.phase===2){
      const gate=stairPoint(STAIR_GATE,yAt)
      const point=this.player.x<gate.x-24&&Math.abs(this.player.y-gate.y)>24
        ? {x:gate.x-29,y:gate.y} : stairPoint(STAIR_EXIT,yAt)
      return {...point,name:'Pass under the raised stair gate'}
    }
    return {...stairPoint(STAIR_PAN,yAt),name:'Balance the gate scale · '+stairWeight(this.stair.mask)+' / '+STAIR_LOAD}
  }
  get granaryPhase(){return this.index===0?this.granary.phase:GRANARY_END}
  get granaryStop(){
    if(this.chapter!==9||this.memory||this.index!==0)return null
    const yAt=x=>pathY(this.data.path,x)
    return granaryPoint(this.granary,granarySide(this.player,yAt),yAt)
  }
  get arcadePhase(){return this.index===0?this.arcade.phase:ARCADE_END}
  get arcadeStop(){
    if(this.beat?.kind!=='market-arcade')return null
    const yAt=x=>pathY(this.data.path,x)
    return arcadePoint(this.arcade,arcadeSide(this.player,yAt),yAt)
  }
  arcadeOccluded(x,y){return arcadeBlocked(x,y-pathY(this.data.path,x),this.arcadePhase)}
  get naveState(){return this.index===0?this.nave:NAVE_FINISHED}
  get naveStop(){return this.beat?.kind==='nave-screen'?navePoint(this.nave,this.naveEngaged,x=>pathY(this.data.path,x)):null}
  get approachPhase(){return this.index===0?this.approach:PUBLIC_END}
  get approachStop(){return this.beat?.kind==='public-approach'?publicPoint(this.approach,x=>pathY(this.data.path,x)):null}
  get carryingTimber(){return !!this.approachStop&&this.approach===4}
  get mintState(){return this.index<MINT_BEAT?MINT_INITIAL:this.index===MINT_BEAT?this.mint:mintFinished(this.mintBranch)}
  get mintStop(){
    if(this.beat?.kind!=='mint-transfer')return null
    if(this.mint.phase===3&&mintParked(this.mint)&&this.enemies.length)
      return {...this.enemies[0],name:'Clear the rail sentries',action:'rail'}
    return mintPoint(this.mint,x=>pathY(this.data.path,x))
  }
  get watchStop(){
    if(this.chapter!==5||this.memory||this.index!==0||this.watch.phase>=WATCH_END)return null
    const yAt=x=>pathY(this.data.path,x)
    return watchPoint(this.watch,watchSide(this.player,yAt),yAt)
  }
  get watchSentries(){return this.enemies.filter(e=>e.watchSentry)}
  get watchReady(){return this.watchSentries.every(e=>!e.watchAlerted&&e.watchArrived)}
  restoreWatch(){
    this.watchSpawned=false
    if(!this.watchStop||this.watch.phase<WATCH_RING||this.watch.phase>WATCH_EXIT)return
    const yAt=x=>pathY(this.data.path,x)
    for(let id=0;id<2;id++)if(!(this.watch.mask&(1<<id))){
      const arrived=this.watch.phase===WATCH_EXIT&&this.watch.rung
      const p=arrived?watchInvestigation(this.watch.bell,id,yAt):watchPost(id,yAt)
      this._spawnEnemy(p.x,p.y)
      Object.assign(this.enemies.at(-1),{watchSentry:id+1,watchAlerted:false,watchArrived:arrived})
    }
    this.watchSpawned=true
  }
  _updateEnemy(e,m,h,events){
    if(this.chapter===12&&!this.memory&&e.campaignBoss&&!m.dead&&stepWestGateDuel(this,h,events,e))return
    if(e.watchSentry&&!e.watchAlerted&&!m.dead){
      // These are ordinary attackable foes; notice or damage switches them
      // to the original melee AI. Otherwise they really walk to the bell.
      const p=this.player
      if(e.hp<e.maxHp||distance(e,p)<72&&!this.crossbowCover(e,p.x,p.y)?.covered){
        e.watchAlerted=true
        e.watchArrived=false
        events.push({type:'notice',text:'A watchman has seen you.'},{type:'campaignCombat'})
      }else{
        e.hit=Math.max(0,e.hit-h)
        e.moving=false
        if(this.watch.rung){
          const goal=watchInvestigation(this.watch.bell,e.watchSentry-1,x=>pathY(this.data.path,x))
          const dx=goal.x-e.x,dy=goal.y-e.y,len=Math.hypot(dx,dy)
          if(len>2){
            const step=Math.min(len,110*h)
            e.moving=this.moveBody(e,dx/len*step,dy/len*step,6)>.001
            e.fx=dx/len;e.fy=dy/len
          }
          e.watchArrived=distance(e,goal)<7
        }
        return
      }
    }
    super._updateEnemy(e,m,h,events)
  }
  get menderState(){return this.index===0?this.mender:readMender({phase:MENDER_END,lane:-1})}
  get menderStop(){
    if(this.chapter!==10||this.memory||this.index!==0||this.mender.phase>=MENDER_END)return null
    const yAt=x=>pathY(this.data.path,x)
    return menderPoint(this.mender,menderSide(this.player,yAt),yAt,menderContact(this.mender,this.player,yAt)?this.player.y-yAt(this.player.x)-this.mender.offset:false)
  }
  get textilePhase(){return this.index<TEXTILE_BEAT?0:this.index===TEXTILE_BEAT?this.textile.phase:TEXTILE_END}
  get textileStop(){
    if(this.beat?.kind!=='textile-yard')return null
    const yAt=x=>pathY(this.data.path,x)
    return textilePoint(this.textile,textileSide(this.player,yAt),yAt)
  }
  get cisternStop() {
    return this.beat?.kind === 'cistern' ? cisternPoint(this.cistern,x=>pathY(this.data.path,x)) : null
  }
  get northStop() {
    return this.beat?.kind === 'north-pass' ? northPoint(this.north, x => pathY(this.data.path,x)) : null
  }
  get marketCrossing() {
    return this.beat?.kind === 'market-crossing'
      ? crossingTarget(this.market,this.waterCart,x=>pathY(this.data.path,x)) : null
  }
  get marketClothDown() {
    return this.index>7||(this.index===7&&this.market>=4)
  }
  marketOccluded(x,y) {
    return marketBlocked(x,y-pathY(this.data.path,x),this.waterCart.x,this.marketClothDown)
  }
  get ossuaryStop() {
    return this.beat?.kind === 'ossuary' ? ossuaryPoint(this.ossuary,x=>pathY(this.data.path,x)) : null
  }
  get carriedLamp() {
    return this.ossuaryStop && lampCarried(this.ossuary)
  }
  get cryptLamp() {
    return this.ossuaryStop ? ossuaryLamp(this.ossuary,this.player,x=>pathY(this.data.path,x)) : null
  }
  get target() {
    if (this.fordStop) return this.fordStop
    if (this.redoubtStop) return this.redoubtStop
    if (this.fieldStop) return this.fieldStop
    if (this.opticStop) return this.opticStop
    if (this.draftStop) return this.draftStop
    if (this.riverStop) return this.riverStop
    if (this.royalStop) return this.royalStop
    if (this.stairStop) return this.stairStop
    if (this.granaryStop) return this.granaryStop
    if (this.arcadeStop) return this.arcadeStop
    if (this.naveStop) return this.naveStop
    if (this.approachStop) return this.approachStop
    if (this.mintStop) return this.mintStop
    if(this.watchStop)return this.watchStop
    if(this.menderStop)return this.menderStop
    if (this.textileStop) return this.textileStop
    if (this.cisternStop) return this.cisternStop
    if (this.marketCrossing) return this.marketCrossing
    if (this.ossuaryStop) return this.ossuaryStop
    if (this.westPassTarget) return this.westPassTarget
    if (this.westChain) return chainTarget(this.westChain,x=>pathY(this.data.path,x))
    if (this.northStop) return this.northStop
    if (this.rollingCargo) return nearestLoad(this.rollingCargo, this.player)
    if (this.beat?.kind === 'banner-escort') {
      if (['separated', 'blocked'].includes(this.bannerState)) return this.escort
      return this.bannerStop()
    }
    if (this.vaultSpan) {
      const span = this.vaultSpan, deck = this.vaultGeometry
      const aligned = Math.abs(this.player.y - deck.y) < 7
      return {
        x: aligned || this.player.x > span.x - VAULT_LIP
          ? span.x + VAULT_LIP + 22 : span.x - VAULT_LIP - 16,
        y: deck.y,
      }
    }
    if (this.beat?.kind === 'ember') return emberTarget(this.heat)
    if (this.beat?.kind === 'brace-gate')
      return nearestBrace(this.player, this.braces) ?? WEST_WINCH
    if (this.beat?.kind === 'relay') return relayTarget(this.relay)
    if (this.awningRow) return awningTarget(this.awningRow)
    if (this.capstan) return capstanTarget(this.capstan)
    if (this.beat?.kind === 'haul') return this.grainStop(this.cargo)
    const p = this.data.path[this.index]
    if (!p) return null
    const mark = this.circuit?.[this.circuitIndex]
    const x = p[0] + (mark?.x || 0)
    return { x, y: pathY(this.data.path, x) + (mark?.y || 0) }
  }
  get location() {
    if(this.watchStop)return 'The twin watch bells'
    if(this.menderStop)return 'The burnt repair yard'
    return this.beat?.zone || this.data.place
  }
  get bossName() {
    return this.beat?.boss ?? null
  }
  checkpoint() {
    if(this.chapter===5&&!this.memory&&this.index===0&&!this.circuitIndex)return watchCheckpoint(this.watch,x=>pathY(this.data.path,x))
    if(this.chapter===10&&!this.memory&&this.index===0&&!this.circuitIndex)return menderCheckpoint(this.mender,x=>pathY(this.data.path,x))
    if(this.granaryStop)return granaryCheckpoint(this.granary,x=>pathY(this.data.path,x))
    if(this.arcadeStop)return arcadeCheckpoint(this.arcade,x=>pathY(this.data.path,x))
    if(this.naveStop)return naveCheckpoint(this.nave,x=>pathY(this.data.path,x))
    if(this.approachStop)return publicCheckpoint(this.approach,x=>pathY(this.data.path,x))
    if(this.mintStop&&this.mint.phase)return mintCheckpoint(this.mint,x=>pathY(this.data.path,x))
    if(this.textileStop&&this.textile.phase)return textileCheckpoint(this.textile,x=>pathY(this.data.path,x))
    if(this.fordStop&&this.ford){
      const {x,y}=fordPoint(FORD_STOPS[this.ford-1],x=>pathY(this.data.path,x))
      return {x,y}
    }
    if(this.redoubtStop)return redoubtCheckpoint(this.redoubt,x=>pathY(this.data.path,x))
    if(this.fieldStop){
      const p=fieldPoint(this.field?FIELD_STOPS[this.field-1]:FIELD_ENTRY,x=>pathY(this.data.path,x))
      return {x:p.x,y:p.y}
    }
    if(this.opticStop&&this.optic){
      const {x,y}=signalCheckpoint(this.optic,x=>pathY(this.data.path,x))
      return {x,y}
    }
    if(this.draftStop&&this.draft){
      const {x,y}=draftPoint(this.draft-1,x=>pathY(this.data.path,x))
      return {x,y}
    }
    if(this.riverStop&&this.river)return riverCheckpoint(this.river,this.riverBroken,x=>pathY(this.data.path,x))
    if(this.beat?.kind==='royal-stair'&&this.royal){
      const {x,y}=royalPoint(ROYAL_STOPS[this.royal-1],x=>pathY(this.data.path,x))
      return {x,y}
    }
    if(this.beat?.kind==='stair-balance'&&this.stair.phase){
      const p=stairPoint(STAIR_PAN,x=>pathY(this.data.path,x))
      return {x:p.x-35,y:p.y}
    }
    if(this.cisternStop&&this.cistern){
      const {x,y}=cisternPoint(this.cistern-1,x=>pathY(this.data.path,x))
      return {x,y}
    }
    if(this.marketCrossing&&this.market){
      if(this.market===1)return {x:WATER_CART.end,y:pathY(this.data.path,WATER_CART.end)+WATER_CART.handle}
      const {x,y}=marketPoint(this.market-1,x=>pathY(this.data.path,x))
      return {x,y}
    }
    if (this.ossuaryStop && this.ossuary) {
      const {x,y}=ossuaryPoint(this.ossuary-1,x=>pathY(this.data.path,x))
      return {x,y}
    }
    if (this.beat?.kind === 'west-passage' && this.westLane) {
      const {x,y}=westEntry(this.westLane,x=>pathY(this.data.path,x))
      if (this.westLane >= 3) return {x:-282,y:pathY(this.data.path,-282)+(this.westLane===3?-96:96)}
      return {x,y}
    }
    if (this.beat?.kind === 'portcullis' && this.portcullis) return chainRatchet(x=>pathY(this.data.path,x))
    if (this.northStop && this.north) {
      const { x, y } = northPoint(this.north - 1, x => pathY(this.data.path, x))
      return { x, y }
    }
    if (this.beat?.kind === 'banner-escort' && this.rally === 1)
      return this.bannerStop(0)
    if (this.beat?.kind === 'vault-floor' && this.vault >= 2) {
      const last = VAULT_FLOOR[0]
      return pointAt(this.data.path, last.x + VAULT_LIP + 38)
    }
    if (this.beat?.kind === 'relay' && this.relay)
      return CHOIR_MIRRORS[this.target === CHOIR_LATCH ? 1 : 0]
    if (this.beat?.kind === 'haul' && this.cargo) return this.grainStop(this.cargo - 1)
    if (this.circuit && this.circuitIndex) {
      const previous = this.circuit[this.circuitIndex - 1],
        p = this.data.path[this.index]
      const x = p[0] + previous.x
      return { x, y: pathY(this.data.path, x) + previous.y }
    }
    const p = this.data.path[this.index - 1],
      q = this.data.path[0]
    return p ? pointAt(this.data.path, p[0] + 13) : { x: q[0] - 128, y: q[1] }
  }
  checkpointState() {
    return {
      chapter: this.chapter,
      memory: this.memory,
      beat: this.index,
      ...(this.data.layout ? { layout: this.data.layout } : {}),
      ...(this.circuitIndex ? { circuit: this.circuitIndex } : {}),
      ...(this.cargo ? { cargo: this.cargo } : {}),
      ...(this.north ? { north: this.north } : {}),
      ...(this.royal ? { royal:this.royal } : {}),
      ...(this.stair.phase ? { stair:{...this.stair} } : {}),
      ...(this.cistern ? { cistern: this.cistern } : {}),
      ...(this.chapter===5&&!this.memory&&this.index===0&&this.watch.phase?{watch:{...this.watch}}:{}),
      ...(this.chapter===10&&!this.memory&&this.index===0&&this.mender.phase?{mender:{...this.mender}}:{}),
      ...(this.textile.phase ? {textile:{...this.textile}} : {}),
      ...(this.approach?{approach:this.approach}:{}),
      ...(this.nave.phase?{nave:{...this.nave}}:{}),
      ...(this.arcade.phase?{arcade:{...this.arcade}}:{}),
      ...(this.granary.phase?{granary:{...this.granary}}:{}),
      ...(this.mint.phase ? {mint:{...this.mint}} : {}),
      ...(this.mintBranch===1?{mintBranch:1}:{}),
      ...(this.field ? { field:this.field } : {}),
      ...(this.chapter===8&&!this.memory&&this.index===0&&this.redoubt.phase?{redoubt:{...this.redoubt}}:{}),
      ...(this.ford ? { ford:this.ford } : {}),
      ...(this.draft ? { draft: this.draft } : {}),
      ...(this.optic ? { optic:this.optic } : {}),
      ...(this.river ? { river: this.river } : {}),
      ...(this.riverBroken ? { riverBroken:true } : {}),
      ...(this.riverBowDown ? { riverBowDown:true } : {}),
      ...(this.ossuary ? { ossuary: this.ossuary } : {}),
      ...(this.market ? { market: this.market } : {}),
      ...(this.westLane ? { westLane: this.westLane } : {}),
      ...(this.portcullis ? { portcullis: true } : {}),
      ...(this.relay ? { relay: this.relay } : {}),
      ...(this.braces ? { braces: this.braces } : {}),
      ...(this.vault ? { vault: this.vault } : {}),
      ...(this.rally ? { rally: this.rally } : {}),
      ...(this.rollingCargo && this.lash.some(v => v !== null) ? { lash: [...this.lash] } : {}),
    }
  }
  prompt() {
    if (!this.beat || this.locked) return null
    if(this.watchStop)return this.watchStop.action==='ring'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.menderStop)return null
    if(this.granaryStop)return ['use','collect'].includes(this.granaryStop.action)&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.arcadeStop)return this.arcadeStop.action==='use'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.naveStop)return this.nave.phase===NAVE_PIVOT_PHASE?!this.naveEngaged&&naveHandleNear(this.nave,this.player,x=>pathY(this.data.path,x))?{name:this.naveStop.name}:null:this.naveStop.action==='use'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.fordStop)return this.fordStop.action==='use'&&distance(this.player,this.target)<25?{name:this.target.name}:null
    if(this.redoubtStop||this.fieldStop)return null
    if(this.opticStop)return this.optic<5&&!this.signalLever.engaged&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.draftStop)return this.draftStop.action==='latch'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.riverStop)return null
    if(this.royalStop)return this.royalStop.use&&distance(this.player,this.royalStop)<25?{name:this.royalStop.name}:null
    if(this.stairStop)return stairInteraction(this.stair,this.player,x=>pathY(this.data.path,x))
    if(this.approachStop)return this.approachStop.action==='use'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if(this.mintStop)return this.mint.phase===3?mintSwitchPrompt(this.mint,this.player,x=>pathY(this.data.path,x)):
      this.mintStop.action==='use'&&distance(this.player,this.target)<26?{name:this.target.name}:null
    if(this.textileStop)return this.textileStop.action==='use'&&distance(this.player,this.target)<26?{name:this.target.name}:null
    if(this.cisternStop)return this.cisternStop.action==='turn'&&distance(this.player,this.target)<24?{name:this.target.name}:null
    if (this.marketCrossing) {
      if ((this.market===0&&!this.waterCart.engaged||this.market===3)&&distance(this.player,this.target)<23)
        return {name:this.target.name}
      return null
    }
    if (this.ossuaryStop) return ['take','hang'].includes(this.ossuaryStop.action) &&
      distance(this.player,this.target)<24 ? {name:this.target.name} : null
    if (this.westPassTarget) return null
    if (this.westChain) return chainPrompt(this.westChain,this.player,x=>pathY(this.data.path,x))
    if (this.northStop) return this.northStop.latch && distance(this.player,this.target) < 32
      ? { name: this.northStop.name } : null
    if (this.sled) return grainPrompt(this.player, this.sled, this.target, this.cargo === GRAIN_STOPS.length - 1)
    if (this.rollingCargo) return lashable(this.rollingCargo, this.player)
    if (this.vaultSpan) return !(this.vault & 1) &&
      distance(this.player, this.vaultGeometry.lever) < 23
      ? { name: 'Swing the wide trestle' } : null
    if (this.beat.kind === 'ember') return emberPrompt(this.heat, this.player)
    if (this.beat.kind === 'brace-gate')
      return this.squadStarted ? bracePrompt(this.player, this.braces) : null
    if (this.beat.kind === 'relay')
      return distance(this.player, this.target) < 46 ? { name: this.target.name } : null
    if (this.capstan)
      return !this.capstan.engaged && distance(this.player, this.target) < 23
        ? { name: 'Take the capstan bar' }
        : null
    if (distance(this.player, this.target) > 74) return null
    if (this.circuit) return { name: this.circuit[this.circuitIndex].name }
    if (['use', 'talk', 'collect', 'deliver'].includes(this.beat.kind))
      return { name: this.beat.name }
    return null
  }
  objective() {
    const b = this.beat,
      p = this.target
    if (!b)
      return [
        this.memory
          ? 'Memory complete'
          : this.chapter === 12
            ? 'The oath is ended'
            : 'Chapter complete',
        null,
      ]
    if (this.fordStop) {
      if(p.action==='escort'&&this.escort&&Math.hypot(this.escort.x-this.player.x,this.escort.y-this.player.y)>142)return ['Stay close to Hadda',this.escort]
      return [p.name,p]
    }
    if (this.redoubtStop||this.fieldStop) return [p.name,p]
    if (this.opticStop) return [p.name,p]
    if (this.draftStop) return [p.name,p]
    if (this.riverStop) return [this.river===1&&this.riverBroken?'The ice broke. Follow the stone causeway':p.name,p]
    if (this.royalStop) return [p.name,p]
    if (this.stairStop) return [p.name,p]
    if (this.granaryStop) return [p.name,p]
    if (this.arcadeStop) return [p.name,p]
    if (this.naveStop) return [p.name,p]
    if (this.approachStop) return [p.name,p]
    if (this.mintStop) return [p.name,p]
    if(this.watchStop)return [this.watchSentries.some(e=>e.watchAlerted)&&this.watch.phase>=WATCH_RING&&this.watch.phase<=WATCH_EXIT?'Clear the pursuing watchmen':p.name,p]
    if(this.menderStop)return [p.name,p]
    if (this.textileStop) return [p.name,p]
    if (this.cisternStop) return [p.name,p]
    if (this.marketCrossing) return [p.name,p]
    if (this.ossuaryStop) return [p.name,p]
    if (this.westPassTarget) return [p.name,p]
    if (this.westChain) return [p.name,p]
    if (this.northStop) return [this.northStop.name, p]
    if (this.sled) return this.sled.hitched
      ? [GRAIN_STOPS[this.cargo].name, p]
      : ['Hitch the grain sled', this.sled]
    if (this.rollingCargo) return [p?.name ?? b.name, p]
    if (b.kind === 'banner-escort') {
      if (this.bannerState === 'blocked') return ['Clear the banner’s path', p]
      if (this.bannerState === 'separated') return ['Stay beside Hadda', p]
      if (this.rally === 1 && this.bannerState === 'arrived' && this.enemies.length)
        return ['Clear the wagon shelter', p]
      return [this.bannerStop().name, p]
    }
    if (this.vaultSpan) return [this.vaultSpan.name, p]
    if (b.kind === 'ember') return [p.name, p]
    if (b.kind === 'brace-gate') return [p.name ?? 'Clear the inner winch', p]
    if (this.beat.kind === 'relay') return [p.name, p]
    if (this.awningRow) return [this.awningRow.name, p]
    if (this.capstan)
      return [this.capstan.engaged ? 'Walk clockwise with the bar' : 'Take the capstan bar', p]
    if (this.circuit) return [this.circuit[this.circuitIndex].name, p]
    if (b.kind === 'conductor' && this.conductor?.charged) return ['Clear the mast deck', p]
    if (b.kind === 'hold' && this.squadStarted)
      return [b.name + ' · ' + Math.ceil(Math.max(0, b.seconds - this.held)) + 's', p]
    return [b.name, p]
  }
  _respawn(events) {
    this.granaryGlide=newGranaryGlide()
    this.naveEngaged=false
    if(this.redoubtStop){
      this.redoubtStart=this.redoubt.phase===REDOUBT_HIDE&&!this.redoubt.open?this.elapsed:null
      this.chargeHits.delete('redoubt');this.chargeCues.delete('redoubt')
    }
    super._respawn(events)
    if(this.marketCrossing)this.waterCart=marketCart(this.market)
    Object.assign(this.player, this.checkpoint())
    this.held = 0
    this.squadStarted = false
    this.ossuaryScout = false
    this.riverScout=false
    this.riverStress=0
    this.signalLever=makeSignalLever()
    this.warning = null
    this.mirrorDuel = null
    this.mirrorSweep = null
    this.escort = null
    this.conductor = null
    if (this.tide) this.tide.metals = []
    this.heat = 1
    this.resetAwnings()
    this.resetWestChain()
    this.resetSled()
    this.resetCapstan()
    this.resetRolls()
    this.restoreWatch()
    Object.assign(events.at(-1), this.checkpoint())
  }
  advance(events) {
    const b = this.beat
    if (!b) return
    if (this.index === this.data.stormBeat) {
      this.setSky('storm')
      events.push({ type: 'notice', text: 'The storm answers.' })
    }
    if(b.kind==='mint-transfer')this.mintBranch=this.mint.branch
    this.index++
    if (
      this.data.style === 'ship' &&
      this.beat &&
      protectedShipZone(b) !== protectedShipZone(this.beat)
    ) {
      this.setSky(protectedShipZone(this.beat) ? 'indoors' : 'storm', 0.9)
      events.push({
        type: 'notice',
        text: protectedShipZone(this.beat)
          ? 'The deck muffles the storm.'
          : 'The open sky answers.',
      })
    }
    this.circuitIndex = 0
    this.cargo = 0
    this.north = 0
    this.cistern = 0
    this.textile=readTextile(null)
    this.mender=readMender(null)
    this.watch=readWatch(null)
    this.watchBellAt=null
    this.watchSpawned=false
    this.granary=readGranary(null)
    this.granaryGlide=newGranaryGlide()
    this.arcade=readArcade(null)
    this.nave=readNave(null)
    this.naveEngaged=false
    this.approach=0
    this.mint=readMint(null)
    this.stair = readStairBalance(null)
    this.royal = 0
    this.river=0
    this.draft=0
    this.field=0
    this.redoubt=readRedoubt(null)
    this.redoubtStart=null
    this.ford=0
    this.chargeHits.clear()
    this.chargeCues.clear()
    this.optic=0
    this.signalLever=makeSignalLever()
    this.draftNotice=0
    this.riverScout=false
    this.riverBowDown=false
    this.riverStress=0
    this.ossuary = 0
    this.market = 0
    this.waterCart=marketCart(this.index>7?1:0)
    this.marketNotice=0
    this.ossuaryScout = false
    this.westLane = 0
    this.portcullis = false
    this.relay = 0
    this.braces = 0
    this.vault = 0
    this.rally = 0
    this.lash = readLashes(null)
    this.rollNotice = 0
    this.vaultNotice = 0
    this.heat = 1
    this.resetAwnings()
    this.resetWestChain()
    this.resetSled()
    this.resetCapstan()
    this.resetRolls()
    this.held = 0
    this.squadStarted = false
    this.locked = false
    this.flare = 2
    this.warning = null
    this.mirrorDuel = null
    this.mirrorSweep = null
    this.patrol = null
    this.rods.length = 0
    this.escort = null
    this.conductor = null
    if (this.tide) this.tide.metals = []
    events.push({ type: 'checkpoint' })
    if (!this.beat) events.push({ type: 'campaignComplete' })
  }
  speak() {
    if (!this.prompt() || this.beat.kind !== 'talk') return null
    this.locked = true
    return this.beat.lines
  }
  nextFord(events){
    this.squadStarted=false
    if(++this.ford>=FORD_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  fordEscort(){
    const yAt=x=>pathY(this.data.path,x)
    const spot=this.ford>=7?fordPoint(FORD_HADDA_END,yAt):this.ford>=3?
      fordPoint(FORD_NEAR,yAt):this.checkpoint()
    return {x:spot.x,y:spot.y,fx:1,fy:0,role:'Hadda',hp:100,moving:false,bannerLow:false}
  }
  nextRedoubt(events){
    this.squadStarted=false
    this.warning=null
    if(++this.redoubt.phase===REDOUBT_HIDE){
      this.redoubtStart=this.elapsed
      this.chargeHits.delete('redoubt');this.chargeCues.delete('redoubt')
      events.push({type:'notice',text:'The rider is coming. Step out of its rut.'})
    }
    if(this.redoubt.phase>=REDOUBT_END){
      this.redoubt.open=true;this.redoubtStart=null
      this.chargeHits.delete('redoubt');this.chargeCues.delete('redoubt')
    }
    events.push({type:'checkpoint'})
  }
  nextField(events){
    this.squadStarted=false
    if(++this.field>=FIELD_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  stepFieldCharges(h,events){
    const yAt=x=>pathY(this.data.path,x)
    for(const lane of this.chargeLanes){
      const f=chargeFrame(lane,this.elapsed)
      if(!f)continue
      if(lane.id==='redoubt'&&f.kind==='rider'&&!this.redoubt.open&&f.x<=REDOUBT_GATE.x){
        this.redoubt.open=true
        events.push({type:'notice',text:'The rider has splintered the wooden gap.'},{type:'checkpoint'})
      }
      const p=this.player
      if(f.kind==='warning'&&p.x>lane.to-45&&p.x<lane.from+44&&
         Math.abs(p.y-yAt(p.x)-lane.offset)<59&&this.chargeCues.get(lane.id)!==f.cycle){
        this.chargeCues.set(lane.id,f.cycle)
        events.push({type:'notice',text:'Hooves in the marked rut. Step aside or Guard.'})
      }
      if(this.chargeHits.get(lane.id)===f.cycle||!chargeContact(f,chargeFrame(lane,this.elapsed-h),p,yAt))continue
      this.chargeHits.set(lane.id,f.cycle)
      this._hurtPlayer(p.guard?4:14,events)
      const direction=p.y>=yAt(p.x)+lane.offset?1:-1
      this.moveBody(p,p.guard?-7:-19,direction*(p.guard?7:23),5)
      if(p.hp<=0){this._respawn(events);break}
    }
  }
  nextOptic(events){
    if(++this.optic>=SIGNAL_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextDraft(events) {
    this.squadStarted=false
    this.warning=null
    if(++this.draft>=DRAFT_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextRiver(events,phase=this.river+1) {
    this.river=phase
    this.squadStarted=false
    this.warning=null
    if(this.river>=RIVER_POINTS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextRoyal(events) {
    if(++this.royal>=ROYAL_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextGranary(events){
    this.squadStarted=false
    this.warning=null
    if(++this.granary.phase>=GRANARY_END){this.items.add('flour');this.advance(events)}
    else events.push({type:'checkpoint'})
  }
  nextArcade(events){
    if(++this.arcade.phase>=ARCADE_END)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextNave(events){
    this.squadStarted=false
    this.warning=null
    this.naveEngaged=false
    if(++this.nave.phase>=NAVE_END)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextApproach(events){
    this.squadStarted=false
    this.warning=null
    if(++this.approach>=PUBLIC_END)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextMint(events){
    this.squadStarted=false
    this.warning=null
    if(++this.mint.phase>=MINT_END)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextWatch(events){
    this.squadStarted=false
    this.warning=null
    this.watch.phase++
    if(this.watch.phase===WATCH_RING)this.restoreWatch()
    if(this.watch.phase>WATCH_EXIT){
      // Surviving distracted guards are far behind the player at the exit.
      // Alerted ones must be dealt with before the crossing can finish.
      this.enemies=this.enemies.filter(e=>!e.watchSentry)
      this.watchSpawned=false
    }
    events.push({type:'checkpoint'})
  }
  nextMender(events){
    this.squadStarted=false
    this.warning=null
    this.mender.phase++
    events.push({type:'checkpoint'})
  }
  nextTextile(events){
    this.squadStarted=false
    this.warning=null
    if(++this.textile.phase>=TEXTILE_END)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextCistern(events) {
    this.squadStarted=false
    this.warning=null
    if(++this.cistern>=CISTERN_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextMarket(events) {
    if(++this.market>=MARKET_STOPS.length)this.advance(events)
    else events.push({type:'checkpoint'})
  }
  nextOssuary(events) {
    this.squadStarted=false
    this.warning=null
    if (++this.ossuary >= OSSUARY_STOPS.length) this.advance(events)
    else events.push({type:'checkpoint'})
  }
  act() {
    const events = []
    if (!this.prompt() || this.beat.kind === 'talk') return events
    const b = this.beat
    if(this.watchStop){
      this.watch.bell=watchSide(this.player,x=>pathY(this.data.path,x))
      this.watch.rung=true
      this.watchBellAt=this.elapsed
      this.nextWatch(events)
      events.push({type:'watchBell'},{type:'notice',text:'The watchmen turn toward the ringing bell. Take the other lane.'})
      return events
    }
    if(this.fordStop){
      this.nextFord(events)
      events.push({type:'notice',text:this.ford===4?'Keep Guard held through the deeper water. Hadda will hold the near end.':'The guide rope holds. Hadda can cross now.'})
      return events
    }
    if(this.opticStop){
      if(this.optic===3){
        signalGrip(this.signalLever,this.player)
        events.push({type:'notice',text:'Keep Guard held and walk the lever down its guide.'})
      }else{
        const notices=['The fifth notch has chalk in it.','The seaward beam is blanked.','The mirror hangs on the last loop.',null,'The reflection runs uphill instead of out to sea.']
        events.push({type:'notice',text:notices[this.optic]})
        this.nextOptic(events)
      }
      return events
    }
    if(this.draftStop){
      this.nextDraft(events)
      events.push({type:'notice',text:this.draft===DRAFT_OPEN?'The pinned hood breaks the wind. The east descent is open.':'The lower hinge is free. Seat the upper pin.'})
      return events
    }
    if(this.royalStop){
      events.push({type:'notice',text:ROYAL_ACTION_NOTES[this.royal]})
      this.nextRoyal(events)
      return events
    }
    if(this.stairStop){
      const action=stairInteraction(this.stair,this.player,x=>pathY(this.data.path,x))
      useStairBalance(this.stair,action)
      const sum=stairWeight(this.stair.mask)
      if(this.stairOpen) events.push({type:'notice',text:'The beam levels. The stair gate catches overhead.'})
      else if(action.kind==='place')events.push({type:'notice',text:sum>STAIR_LOAD?'Too heavy. Lift a weight off the pan.':'The gate still wants more weight.'})
      events.push({type:'checkpoint'})
      return events
    }
    if(this.granaryStop){
      if(this.granaryStop.action==='use')events.push({type:'notice',text:'The bar lifts clear of its icy socket.'})
      this.nextGranary(events)
      return events
    }
    if(this.arcadeStop){
      this.nextArcade(events);events.push({type:'notice',text:'The wicker gate folds back into the covered passage.'})
      return events
    }
    if(this.naveStop){
      if(this.nave.phase===NAVE_PIVOT_PHASE){this.naveEngaged=true;events.push({type:'notice',text:'Hold Guard and walk the screen around its hinge.'})}
      else{this.nextNave(events);events.push({type:'notice',text:'The main grille opens into the nave.'})}
      return events
    }
    if(this.approachStop){
      const notice={3:'Carry the door to the stone socket.',4:'The door rests on both banks.',8:'The lower postern is open.',12:'The old gate moves one tooth at a time.'}[this.approach]
      this.nextApproach(events)
      if(notice)events.push({type:'notice',text:notice})
      return events
    }
    if(this.mintStop){
      if(this.mint.phase===3){
        this.mint.branch*=-1
        events.push({type:'checkpoint'},{type:'notice',text:this.mint.branch<0?'The points lead to the north plate.':'The points lead to the south plate.'})
      }else{
        this.nextMint(events)
        events.push({type:'notice',text:'The tally shutter rises.'})
      }
      return events
    }
    if(this.textileStop){
      this.nextTextile(events)
      events.push({type:'notice',text:'The bar catches in the raised shutter.'})
      return events
    }
    if(this.cisternStop){
      this.nextCistern(events)
      events.push({type:'notice',text:'Water spills down the north channel. The hearth goes dark.'})
      return events
    }
    if (this.marketCrossing) {
      if(this.market===0){
        this.waterCart.engaged=true
        this.waterCart.grip=this.player.x-this.waterCart.x
        events.push({type:'notice',text:'Keep Guard held and walk beside the cart. Its casks block the lantern.'})
      }else if(this.market===3){
        this.nextMarket(events)
        events.push({type:'notice',text:'The cloth cuts off the far lantern.'})
      }
      return events
    }
    if (this.ossuaryStop) {
      if (this.ossuaryStop.action === 'take')
        events.push({type:'notice',text:'Carry the lamp. Hang it before fighting.'})
      else events.push({type:'notice',text:'The bracket takes the lamp. Your hands are free.'})
      this.nextOssuary(events)
      return events
    }
    if (this.westChain) {
      this.westChain.engaged = true
      events.push({type:'notice',text:'Hold Guard and walk the chain back to the floor ratchet.'})
      return events
    }
    if (this.northStop?.latch) {
      events.push({ type: 'notice', text: 'The bar lifts. The mill road is open.' })
      this.advance(events)
      return events
    }
    if (this.rollingCargo) {
      const load = lashable(this.rollingCargo, this.player)
      if (!load) return events
      load.tied = true
      load.braced = false
      load.velocity = 0
      this.lash[load.id] = Math.round(load.y - load.center)
      if (this.lash.every(v => v !== null)) {
        events.push({ type: 'notice', text: 'The cargo holds. The chart room is clear.' })
        this.advance(events)
      } else {
        events.push({ type: 'checkpoint' }, { type: 'notice', text: 'The lash holds against the swell.' })
      }
      return events
    }
    if (this.vaultSpan) {
      this.vault |= 1
      events.push({ type: 'checkpoint' }, { type: 'notice', text: 'The wide trestle locks over the chute.' })
      return events
    }
    if (b.kind === 'ember') {
      if (this.target === LOWER_BEACON) {
        this.items.delete('coals')
        events.push({ type: 'notice', text: b.text })
        this.advance(events)
      } else {
        this.heat = 1
        events.push({ type: 'notice', text: 'Cup the coals with Guard, or carry them along the lee wall.' })
      }
      return events
    }
    if (b.kind === 'brace-gate') {
      const brace = bracePrompt(this.player, this.braces)
      this.braces |= brace.id
      events.push({ type: 'checkpoint' })
      if (this.braces === WEST_BRACED) {
        this.warning = null
        events.push({ type: 'notice', text: 'The braces will keep the gate open.' })
        if (!this.enemies.length) this.advance(events)
      }
      return events
    }
    if (b.kind === 'relay') {
      if (this.target === CHOIR_LATCH) {
        events.push({ type: 'notice', text: 'A door between the burial slots.' })
        this.advance(events)
      } else {
        this.relay = relayTurn(this.relay)
        events.push({ type: 'checkpoint' })
      }
      return events
    }
    if (this.capstan) {
      this.capstan.engaged = true
      events.push({ type: 'notice', text: 'Follow the brass shoe around the wheel.' })
      return events
    }
    if (this.sled) {
      if (!this.sled.hitched) {
        this.sled.hitched = true
        events.push({ type: 'notice', text: 'The load slides in crosswind. Guard to steady it.' })
      } else {
        events.push({ type: 'notice', text: 'Enough for a week of bread.' })
        this.advance(events)
      }
      return events
    }
    if (this.circuit) {
      events.push({ type: 'notice', text: this.circuit[this.circuitIndex].detail })
      if (++this.circuitIndex === this.circuit.length) this.advance(events)
      else events.push({ type: 'checkpoint' })
      return events
    }
    if (b.kind === 'collect') this.items.add(b.item)
    if (b.kind === 'deliver' && !this.items.delete(b.item)) return events
    if (this.beat.text) events.push({ type: 'notice', text: this.beat.text })
    this.advance(events)
    return events
  }
  spawnSquad(b, target, events) {
    this.squadStarted = true
    b.squad.forEach((kind, i) => {
      const x = target.x + 38 + i * 26
      const y = pathY(this.data.path, x) + (i % 2 ? -1 : 1) * (39 + i * 7)
      if (SPECIAL[kind]) this.enemies.push(SPECIAL[kind](x, y))
      else this._spawnEnemy(x, y)
    })
    if (b.boss) {
      const x = target.x + 150
      const createBoss =
        {
          4: createHookman,
          5: createTarshield,
          6: createRodbearer,
          7: createSergeant,
          8: createTarshield,
          12: createSergeant,
        }[this.chapter] || createSergeant
      const boss = createBoss(x, pathY(this.data.path, x))
      boss.campaignBoss = true
      boss.maxHp = boss.hp = this.chapter === 12 ? 19 : 10
      this.enemies.push(boss)
    }
    events.push({ type: 'campaignCombat' })
  }
  patrolAt(target) {
    const t = this.elapsed * (this.data.memory ? 1.06 : 1.46) + this.index
    return {
      x: target.x - 25 + Math.sin(t) * 58,
      y: target.y + Math.cos(t * 0.68) * 63,
      radius: this.data.memory ? 24 : 33,
    }
  }
  step(dt, input = {}) {
    const b = this.beat,
      point = this.target
    const h = clamp(Number.isFinite(dt) ? dt : 0, 0, 0.1)
    this.elapsed += h
    this.grace = Math.max(0, this.grace - h)
    this.flare = Math.max(0, this.flare - h)
    if (this.locked || !b) return []
    let controls = this.data.unarmed
      ? {
          ...input,
          attack: false,
          q: false,
          e: false,
          r: false,
          shift: false,
          space: false,
        }
      : input
    if (this.data.memory)
      controls = {
        ...controls,
        x: (controls.x || 0) * 0.63,
        y: (controls.y || 0) * 0.63,
      }
    if (this.sled?.hitched) controls = {
      ...controls,
      x: (controls.x || 0) * 0.87,
      y: (controls.y || 0) * 0.87,
      shift: false,
      space: false,
    }
    if(this.stair.carry>=0) controls={...controls,shift:false,space:false}
    if(this.carryingTimber)controls={...controls,attack:false,q:false,e:false,r:false,shift:false,space:false,x:(controls.x||0)*.78,y:(controls.y||0)*.78}
    if (this.carriedLamp) controls = {
      ...controls, attack:false, q:false, e:false, r:false, shift:false, space:false,
    }
    if (this.westChain?.engaged && !this.portcullis) controls = {
      ...controls, shift:false, space:false,
    }
    if(this.opticStop&&this.signalLever.engaged)controls={...controls,space:false,shift:false}
    if(this.naveEngaged)controls={...controls,shift:false,space:false,attack:false,q:false,e:false,r:false}
    if(this.menderStop?.action==='slide'&&controls.guard)controls={...controls,shift:false,space:false}
    const before = (this.menderStop?.action==='slide'||this.chapter===9&&!this.memory||this.naveEngaged||this.vaultSpan||this.marketCrossing||this.riverStop||this.opticStop) && { x: this.player.x, y: this.player.y }
    const events = super.step(h, controls)
    if(this.mirrorSweep&&!this.enemies.some(e=>e.campaignBoss&&e.hp>0))this.mirrorSweep=null
    if (events.some((e) => e.type === 'respawn')) return events
    if(this.chapter===9&&!this.memory){
      const drift=stepGranaryGlide(this.granaryGlide,this.player,before,controls,h,x=>pathY(this.data.path,x),(...args)=>this.moveBody(...args))
      if(drift>.05)this.player.moving=true
    }
    if(this.chargeLanes.length){
      this.stepFieldCharges(h,events)
      if(events.some(e=>e.type==='respawn'))return events
    }
    if(this.draftStop){
      const push=(actor,scale=1)=>{
        const dy=draftDisplacement(actor.x,actor.y-pathY(this.data.path,actor.x),this.draft,this.elapsed,h,!!actor.guard,!!actor.dash)*scale
        if(dy>0)this.moveBody(actor,0,dy,actor===this.player?5:6)
        return dy
      }
      const drift=push(this.player)
      for(const enemy of this.enemies)if(!enemy.wardBow)push(enemy,.45)
      if(drift>1.7&&this.elapsed>=this.draftNotice){
        this.draftNotice=this.elapsed+3
        events.push({type:'notice',text:'The ridge wind pushes south. Guard or use the lee wall.'})
      }
    }
    if (this.sled?.hitched) {
      tickGrainSled(this, this.sled, h, pathY(this.data.path, this.sled.x))
      if (this.cargo < GRAIN_STOPS.length - 1 && withinGrainStop(this.sled, point)) {
        this.cargo++
        events.push({ type: 'checkpoint' })
      }
    }
    if (this.capstan?.engaged && tickCapstan(this.capstan, this.player)) {
      events.push({ type: 'notice', text: 'The chain clears the passage. Brask is beyond it.' })
      this.advance(events)
      return events
    }
    if (this.rollingCargo) {
      for (const load of this.rollingCargo) {
        const state = tickRoll(load, this.player, h)
        if (state === 'bump' && this.elapsed >= this.rollNotice) {
          this.rollNotice = this.elapsed + .65
          this.moveBody(this.player, 0, Math.sign(load.velocity)*28, 11)
          events.push({ type: 'notice', text: 'Brace with Guard, or catch the load as the deck levels.' })
        }
      }
      return events
    }
    if (this.vaultSpan) {
      const result = crossSpan(this.vaultSpan, this.vaultGeometry, this.player, before,
        !!input.guard && !input.shift && !input.space, !!(this.vault & 1))
      if (result === 'across') {
        if (this.vault >= 2) this.advance(events)
        else {
          this.vault = 2
          events.push({ type: 'checkpoint' })
        }
      } else if (result === 'blocked' && this.elapsed >= this.vaultNotice) {
        this.vaultNotice = this.elapsed + 2
        events.push({ type: 'notice', text: 'Guard across the narrow spine, or swing the wide trestle.' })
      }
      return events
    }
    if (b.kind === 'awnings') {
      const outcome = crossAwning(this.awningRow, this.player)
      if (outcome === 'clear') {
        if (++this.awningIndex === MARKET_AWNINGS.length) this.advance(events)
      } else if (outcome === 'lit' && this.elapsed >= this.awningNotice) {
        this.awningNotice = this.elapsed + 1.8
        events.push({ type: 'notice', text: 'Stay out of the light. Follow the cloth shadow.' })
      }
      return events
    }
    if (b.kind === 'ember') {
      const oldHeat = this.heat
      this.heat = heatAfterCrossing(oldHeat, this.player, pathY(this.data.path, this.player.x), h)
      if (oldHeat === 1 && this.heat < 1)
        events.push({ type: 'notice', text: 'Cup the coals with Guard, or carry them along the lee wall.' })
      if (oldHeat > 0 && this.heat === 0)
        events.push({ type: 'notice', text: 'The coals went dark. The lee brazier still burns.' })
      return events
    }
    if (events.some((e) => ['thunder', 'bolt', 'storm'].includes(e.type))) this.flare = 0.82
    const d = distance(this.player, point)
    if (b.kind === 'sneak') {
      this.patrol = this.patrolAt(point)
      const cover = Math.abs(this.player.y - pathY(this.data.path, this.player.x)) > 33
      if (
        !this.grace &&
        distance(this.player, this.patrol) < this.patrol.radius &&
        !(input.guard && (this.data.memory || cover))
      ) {
        this.grace = 1.45
        this.moveBody(this.player, -29, 0, 11)
        events.push({
          type: 'notice',
          text: 'Lantern sweep · keep to the shadow',
        })
      }
    }
    if(this.fordStop){
      const yAt=x=>pathY(this.data.path,x)
      const carrier=this.escort??=this.fordEscort()
      const dy=fordDrift(this.player,this.ford,yAt,this.elapsed,h)
      if(dy)this.moveBody(this.player,0,dy,5)
      const carry=(goal,maxGap=142)=>{
        const arrived=stepFordCarrier(carrier,this.player,goal,h,(...args)=>this.moveBody(...args),maxGap)
        const drift=fordDrift(carrier,this.ford,yAt,this.elapsed,h)
        if(drift&&!arrived)this.moveBody(carrier,0,drift*.58,8)
        if(!arrived&&fordChannel(carrier.x))carrier.bannerLow=true
        return arrived
      }
      if(point.action==='escort'){
        if(carry(point)&&distance(this.player,point)<45)this.nextFord(events)
      }else if(point.action==='walk'){
        if(distance(this.player,point)<17)this.nextFord(events)
      }else if(point.action==='shelter'){
        if(!this.squadStarted&&this.player.x>2045){
          this.squadStarted=true
          for(const [kind,x,o] of [['guard',2129,14],['hook',2172,-69],['net',2220,-9]]){
            const y=yAt(x)+o
            if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.enemies.some(e=>distance(e,carrier)<66)){
          carrier.moving=false
          carrier.bannerLow=true
        }else if(carry(fordPoint(FORD_HADDA_END,yAt),270)&&this.squadStarted&&!this.enemies.length){
          this.nextFord(events)
        }
      }else{
        carrier.moving=false
        carrier.bannerLow=false
      }
    } else if(this.redoubtStop){
      if(point.action==='fight'){
        if(!this.squadStarted&&d<112){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextRedoubt(events)
      }else if(point.action==='hide'){
        if(this.redoubt.open&&d<22)this.nextRedoubt(events)
      }else if(d<18){
        if(point.action==='choose')this.redoubt.lane=redoubtSide(this.player,x=>pathY(this.data.path,x))
        this.nextRedoubt(events)
      }
    } else if(this.fieldStop){
      if(point.squad){
        if(!this.squadStarted&&d<101){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='crossbow'){
              const bow=createCrossbowman(x,y)
              bow.wardBow=true
              this.enemies.push(bow)
            }else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextField(events)
      }else if(d<17)this.nextField(events)
    } else if(this.opticStop){
      if(this.optic===3&&this.signalLever.engaged){
        const result=stepSignalLever(this.signalLever,this.player,before,x=>pathY(this.data.path,x),!!controls.guard)
        if(result==='released')events.push({type:'notice',text:'The lever slipped. Retake it and keep Guard held.'})
        if(result==='locked'){
          this.signalLever.engaged=false
          this.signalLever.progress=1
          this.nextOptic(events)
          events.push({type:'notice',text:'The uphill notch holds the mirror.'})
        }
      }else if(this.optic===5&&d<17)this.nextOptic(events)
    } else if(this.draftStop){
      if(point.action==='fight'){
        if(!this.squadStarted&&d<102){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='crossbow'){
              const bow=createCrossbowman(x,y)
              bow.wardBow=true
              this.enemies.push(bow)
            }else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextDraft(events)
      }else if(point.action==='walk'&&d<17)this.nextDraft(events)
    } else if(this.riverStop){
      const yAt=x=>pathY(this.data.path,x)
      // The same sentry shoots at the crossing and then joins the far-bank
      // encounter if still alive. A reflected arrow can clear him early.
      if(this.river>=1&&this.river<=8&&this.player.x>2330&&!this.riverScout&&!this.riverBowDown){
        const bow=createCrossbowman(2738,yAt(2738)-54)
        bow.wardBow=true
        this.riverScout=bow
        this.enemies.push(bow)
        events.push({type:'campaignCombat'},{type:'notice',text:'A bow on the far bank. Guard across the ice or take the stones.'})
      }
      if(this.riverScout&&!this.enemies.includes(this.riverScout)&&!this.riverBowDown){
        this.riverBowDown=true
        events.push({type:'checkpoint'})
      }
      if(this.river>=1&&this.river<=7&&!this.riverBroken){
        const previous=this.riverStress
        this.riverStress=iceStress(previous,before,this.player,yAt,!!controls.guard,!!this.player.dash,!!this.player.sprinting)
        if(previous<ICE_BREAK*.42&&this.riverStress>=ICE_BREAK*.42)
          events.push({type:'notice',text:'The ice cracks. Hold Guard to spread your weight.'})
        if(this.riverStress>=ICE_BREAK){
          this.riverBroken=true
          this.riverStress=0
          this.nextRiver(events,1)
          // The edge breaks under Kael. He scrambles back to the near bank,
          // never loses the treaty and can use the stable causeway instead.
          Object.assign(this.player,riverCheckpoint(1,true,yAt),{dash:0,invuln:1.1})
          this.player.mana=Math.max(0,this.player.mana-12)
          events.push({type:'notice',text:'The ice gave way. The stone causeway is still solid.'})
          return events
        }
      }
      if(point.action==='fight'){
        if(!this.squadStarted&&d<111){
          this.squadStarted=true
          const squad=this.river===0?[['hook',2172,-42],['guard',2220,30],['tar',2258,-17]]:
            [['net',2825,42],['guard',2872,-35],['hook',2910,34]]
          for(const [kind,x,offset] of squad){
            const y=yAt(x)+offset
            if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextRiver(events)
      }else if(this.river===1&&d<20){
        this.nextRiver(events,this.riverBroken||point.offset>0?3:2)
      }else if(this.river===2&&d<18)this.nextRiver(events,8)
      else if(this.river!==1&&this.river!==2&&d<15)this.nextRiver(events)
    } else if(this.royalStop){
      if(!point.use&&!point.align&&d<16)this.nextRoyal(events)
    } else if(this.stairStop){
      if(this.stair.phase===0){
        if(!this.squadStarted&&d<115){
          this.squadStarted=true
          for(const [kind,x,offset] of [['hook',-431,-39],['guard',-336,54],['net',-309,-62]]){
            const y=pathY(this.data.path,x)+offset
            if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length){
          this.stair.phase=1
          this.squadStarted=false
          events.push({type:'checkpoint'},{type:'notice',text:'The gate needs five marks. Read the weights in their sockets.'})
        }
      }else if(this.stair.phase===2&&this.player.x>STAIR_GATE.x+STAIR_GATE.half+8)this.advance(events)
    } else if(this.watchStop){
      if(this.watchSpawned){
        for(let id=0;id<2;id++)if(!this.watchSentries.some(e=>e.watchSentry===id+1))this.watch.mask|=1<<id
      }
      if(point.action==='ring'){
        if(this.watch.mask===3){
          this.watch.bell=-watchSide(this.player,x=>pathY(this.data.path,x))
          this.watch.rung=false
          this.nextWatch(events)
          events.push({type:'notice',text:'The watch is clear. Either lane is open.'})
        }
      }else if(point.action==='fight'){
        if(!this.squadStarted&&d<112){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextWatch(events)
      }else if(d<18){
        if(this.watch.phase===WATCH_CROSS||this.watch.phase===WATCH_EXIT){
          if(this.watchReady)this.nextWatch(events)
        }else this.nextWatch(events)
      }
    } else if(this.menderStop){
      if(point.action==='slide'){
        const prev=this.mender.offset
        if(shiftMender(this.mender,this.player,before,!!controls.guard,x=>pathY(this.data.path,x))){
          this.nextMender(events)
          events.push({type:'notice',text:'The bridge seats against the stone landing.'})
        }else if(Math.floor(prev/8)!==Math.floor(this.mender.offset/8))events.push({type:'checkpoint'})
      }else if(point.action==='fight'){
        if(!this.squadStarted&&d<112){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextMender(events)
      }else if(d<18){
        if(point.action==='choose')this.mender.lane=menderSide(this.player,x=>pathY(this.data.path,x))
        this.nextMender(events)
      }
    } else if(this.granaryStop){
      if(point.action==='fight'){
        if(!this.squadStarted&&d<112){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextGranary(events)
      }else if(['walk','choose','ice'].includes(point.action)&&d<18){
        if(point.action==='choose')this.granary.lane=granarySide(this.player,x=>pathY(this.data.path,x))
        this.nextGranary(events)
      }
    } else if(this.arcadeStop){
      const yAt=x=>pathY(this.data.path,x)
      if(arcadeSeen(this.player,this.elapsed,yAt,(x,y)=>this.arcadeOccluded(x,y))){
        Object.assign(this.player,arcadeCheckpoint(this.arcade,yAt))
        if(this.elapsed>=this.arcadeNotice){
          this.arcadeNotice=this.elapsed+1.5
          events.push({type:'notice',text:'The inspector sends you back. Keep the stock between you and the lantern.'})
        }
      }else if(point.action!=='use'&&d<18){
        if(point.action==='choose')this.arcade.lane=arcadeSide(this.player,yAt)
        this.nextArcade(events)
      }
    } else if(this.naveStop){
      if(this.nave.phase===NAVE_PIVOT_PHASE&&this.naveEngaged){
        const prev=this.nave.turn,result=turnNave(this.nave,this.player,before,!!controls.guard,x=>pathY(this.data.path,x))
        if(result==='latched'){this.nextNave(events);events.push({type:'notice',text:'The leaf rests in the wall recess.'})}
        else if(result==='released'){this.naveEngaged=false;events.push({type:'checkpoint',},{type:'notice',text:'Take the handle again to turn the screen.'})}
        else if(Math.floor(prev*8)!==Math.floor(this.nave.turn*8))events.push({type:'checkpoint'})
      }else if(point.action==='fight'){
        if(!this.squadStarted&&d<115){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextNave(events)
      }else if(point.action==='walk'&&d<18)this.nextNave(events)
    } else if(this.approachStop){
      if(point.action==='fight'){
        if(!this.squadStarted&&d<115){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextApproach(events)
      }else if(point.action==='walk'&&d<18)this.nextApproach(events)
    } else if(this.mintStop){
      const phase=this.mint.phase,yAt=x=>pathY(this.data.path,x)
      if(phase===3){
        const previous=this.mint.cartX,wasParked=mintParked(this.mint)
        pushMintCart(this.mint,this.player,controls,h,yAt)
        if((previous<MINT_CART.fork&&this.mint.cartX>=MINT_CART.fork)||
          (previous>=MINT_CART.fork&&this.mint.cartX<MINT_CART.fork)||
          wasParked!==mintParked(this.mint))events.push({type:'checkpoint'})
        if(!this.mint.cleared&&!this.squadStarted&&(this.player.x>MINT_CART.fork||this.mint.cartX>MINT_CART.fork)){
          this.squadStarted=true
          for(const [kind,x,offset] of MINT_RAIL_SQUAD){
            const y=yAt(x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else this.enemies.push(SPECIAL[kind](x,y))
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length){
          this.mint.cleared=true
          this.squadStarted=false
          events.push({type:'checkpoint'})
        }
        if(mintParked(this.mint)&&this.mint.cleared){
          this.nextMint(events)
          events.push({type:'notice',text:'The gold seats on the plate. Its gate rises.'})
        }
      }else if(point.action==='fight'){
        if(!this.squadStarted&&d<115){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=yAt(x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextMint(events)
      }else if(point.action==='walk'&&d<18)this.nextMint(events)
    } else if(this.textileStop){
      if(point.action==='choose'&&d<22){
        const side=textileSide(this.player,x=>pathY(this.data.path,x))
        if(this.textile.phase===0)this.textile.lane=side
        else this.textile.dyeLane=side
        this.nextTextile(events)
      }else if(point.action==='fight'){
        if(!this.squadStarted&&d<115){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(kind==='bow')this.enemies.push(Object.assign(createCrossbowman(x,y),{groundPicket:true}))
            else if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextTextile(events)
      }else if(point.action==='walk'&&d<18)this.nextTextile(events)
      else if(point.action==='cut'&&events.some(e=>ropeCut(e,point))){
        this.nextTextile(events)
        events.push({type:'notice',text:'The loaded sling falls; the drying shutter lifts.'})
      }
    } else if(this.cisternStop){
      if(point.action==='fight'){
        if(!this.squadStarted&&d<106){
          this.squadStarted=true
          for(const [kind,x,offset] of point.squad){
            const y=pathY(this.data.path,x)+offset
            if(SPECIAL[kind])this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted&&!this.enemies.length)this.nextCistern(events)
      }else if(point.action==='walk'&&d<15)this.nextCistern(events)
      else if(point.action==='cut'&&events.some(e=>ropeCut(e,point))){
        this.nextCistern(events)
        events.push({type:'notice',text:'The cut rope releases the second sluice. The dye trench cools.'})
      }
    } else if (this.marketCrossing) {
      const yAt=x=>pathY(this.data.path,x)
      const result=this.market===0?pushWaterCart(this.waterCart,this.player,before,!!controls.guard,yAt):'idle'
      if(result==='released')events.push({type:'notice',text:'Retake the cart handle and keep Guard held.'})
      const seen=marketSeen(this.player,yAt,(x,y)=>this.marketOccluded(x,y))
      if(seen) {
        // A guard stops an exposed passerby at the lit edge. No health loss,
        // combat or lost checkpoint; returning to cover always works.
        this.moveBody(this.player,Math.min(0,seen.from-5-this.player.x),0,5)
        if(this.market===0&&this.waterCart.x>WATER_CART.start+1){
          // The inspector returns an exposed cart to its waiting position.
          // The passerby retains their chapter checkpoint and health.
          this.waterCart=marketCart(0)
        }
        if(this.elapsed>=this.marketNotice){
          this.marketNotice=this.elapsed+1.6
          events.push({type:'notice',text:'Lantern inspection. Stay behind the cart or cloth.'})
        }
      } else if(result==='parked'){
        this.waterCart.x=WATER_CART.end
        this.waterCart.engaged=false
        this.nextMarket(events)
      }else if(this.market!==0&&this.market!==3&&d<16)this.nextMarket(events)
    } else if (this.ossuaryStop) {
      // The far sentry sights Kael before the second lamp is hung. The screen
      // stops the actual arrow; carrying the lamp leaves Guard and movement.
      if (this.ossuary >= 6 && this.ossuary <= 8 && !this.ossuaryScout &&
          this.player.x > -1070) {
        this.ossuaryScout=true
        const bow=createCrossbowman(-510,pathY(this.data.path,-510)-53)
        bow.wardBow=true
        this.enemies.push(bow)
        events.push({type:'campaignCombat'},{type:'notice',text:'A bow beyond the stone screen. Keep the lamp behind cover.'})
      }
      if (point.action==='walk' && d<16) this.nextOssuary(events)
      if (point.action==='fight') {
        if (!this.squadStarted && d<105) {
          this.squadStarted=true
          for (const [kind,x,offset] of point.squad) {
            const y=pathY(this.data.path,x)+offset
            if (kind==='crossbow') {
              if (this.ossuaryScout) continue
              this.ossuaryScout=true
              const bow=createCrossbowman(x,y)
              bow.wardBow=true
              this.enemies.push(bow)
            } else if (SPECIAL[kind]) this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if (this.squadStarted && !this.enemies.length) this.nextOssuary(events)
      }
    } else if (this.westPassTarget) {
      if (!this.westLane && d < 22) {
        this.westLane = point.lane
        events.push({type:'checkpoint'})
      } else if (this.westLane === 1 || this.westLane === 2) {
        if (!this.squadStarted && d < 144) {
          this.squadStarted = true
          const sign=this.westLane===1?-1:1
          const squad=this.westLane===1
            ? [['guard',-352],['guard',-292],['crossbow',-168]]
            : [['tar',-346],['net',-285],['hook',-220],['guard',-166]]
          for (const [kind,x] of squad) {
            const y=pathY(this.data.path,x)+sign*96
            if(kind==='crossbow') {
              const bow=createCrossbowman(x,y)
              bow.wardBow=true
              this.enemies.push(bow)
            } else if(SPECIAL[kind]) this.enemies.push(SPECIAL[kind](x,y))
            else this._spawnEnemy(x,y)
          }
          events.push({type:'campaignCombat'})
        }
        if(this.squadStarted && !this.enemies.length) {
          this.westLane+=2
          this.squadStarted=false
          this.warning=null
          events.push({type:'checkpoint'})
        }
      } else if (this.westLane>=3 && d<22) this.advance(events)
    } else if (this.westChain) {
      const result=stepWestChain(this.westChain,this.player,x=>pathY(this.data.path,x),!!controls.guard)
      if(result==='released') events.push({type:'notice',text:'The chain slipped. Take it again and keep Guard held.'})
      if(result==='latched') {
        this.portcullis=true
        events.push({type:'checkpoint'},{type:'notice',text:'The ratchet holds the portcullis above the passage.'})
      }
      if(this.portcullis && distance(this.player,portcullisExit(x=>pathY(this.data.path,x)))<24)
        this.advance(events)
    } else if (this.northStop) {
      // The two groups are stationed on opposite sides of the washout.
      // No new enemies appear just because the player waits or retreats.
      if (point.squad && !this.squadStarted && d < 112) {
        this.squadStarted = true
        point.squad.forEach((kind,i) => {
          const x = point.x + (i % 2 ? 40 : 8) + Math.floor(i / 2) * 12
          const y = pathY(this.data.path,x) + (i % 2 ? -39 : 39)
          if (SPECIAL[kind]) this.enemies.push(SPECIAL[kind](x,y))
          else this._spawnEnemy(x,y)
        })
        events.push({ type: 'campaignCombat' })
      }
      const cleared = point.squad ? this.squadStarted && !this.enemies.length : !point.latch && d < 17
      if (cleared) {
        this.squadStarted = false
        this.north++
        this.warning = null
        events.push({ type: 'checkpoint' })
      }
    } else if (['reach', 'sneak'].includes(b.kind) && d < 35) this.advance(events)
    else if (b.kind === 'escort') {
      if (!this.escort) {
        const from = this.checkpoint()
        this.escort = { ...from, role: b.role, moving: false, fx: 1, fy: 0, attack: 0, hp: 100 }
      }
      const companion = this.escort
      const distanceToPlayer = distance(this.player, companion)
      companion.moving = distanceToPlayer > 52
      if (companion.moving) {
        const dx = this.player.x - companion.x,
          dy = this.player.y - companion.y
        const len = Math.max(1, Math.hypot(dx, dy))
        companion.fx = dx / len
        companion.fy = dy / len
        this.moveBody(companion, (dx / len) * 155 * h, (dy / len) * 155 * h, 8)
      }
      if (d < 52 && distance(companion, point) < 77) this.advance(events)
    } else if (b.kind === 'banner-escort') {
      if (!this.escort)
        this.escort = { ...this.checkpoint(), role: 'Hadda', moving: false,
          fx: 1, fy: 0, attack: 0, hp: 100, bannerLow: false }
      const stop = this.bannerStop()
      if (this.rally === 1 && !this.squadStarted)
        this.spawnSquad(b, this.bannerStop(1), events)
      const status = stepBanner(this.escort, this.player, this.enemies, stop, h,
        (actor, dx, dy, radius) => this.moveBody(actor, dx, dy, radius))
      if (status === 'arrived' && distance(this.player, stop) < 66) {
        if (this.rally === 0) {
          this.rally = 1
          events.push({ type: 'checkpoint' }, { type: 'notice', text: 'Hadda has the furrow. Keep the banner with you.' })
        } else if (this.squadStarted && !this.enemies.length) {
          events.push({ type: 'notice', text: 'The standard is through the broken line.' })
          this.advance(events)
        }
      }
    } else if (b.kind === 'conductor') {
      if (!this.squadStarted && d < 146) {
        this.spawnSquad(b, point, events)
        this.conductor = this.tide.addMetal({
          id: b.metal,
          x: point.x,
          y: point.y,
          radius: 140,
          damage: 2,
        })
      }
      if (events.some((e) => e.type === 'metal' && e.id === b.metal)) this.conductor.charged = true
      if (this.squadStarted && !this.enemies.length && this.conductor?.charged) this.advance(events)
    } else if (b.kind === 'brace-gate') {
      if (!this.squadStarted && distance(this.player, WEST_WINCH) < 176)
        this.spawnSquad(b, WEST_WINCH, events)
      if (this.squadStarted && this.braces === WEST_BRACED && !this.enemies.length) {
        this.advance(events)
        return events
      }
    } else if (['clash', 'hold'].includes(b.kind)) {
      if (!this.squadStarted && d < 120) this.spawnSquad(b, point, events)
      if (this.squadStarted && b.kind === 'hold' && d < 80)
        this.held = Math.min(b.seconds, this.held + h)
      if (
        this.squadStarted &&
        !this.enemies.length &&
        (b.kind === 'clash' || this.held >= b.seconds)
      )
        this.advance(events)
    }
    const threat =
      b.kind !== 'banner-ford' &&
      b.kind !== 'field-line' &&
      !(this.chapter === 8 && !this.memory && this.index === 12) &&
      b.kind !== 'draft-pass' &&
      b.kind !== 'textile-yard' &&
      b.kind !== 'mint-transfer' &&
      b.kind !== 'public-approach' &&
      b.kind !== 'nave-screen' &&
      !this.granaryStop && !this.menderStop && !this.watchStop &&
      !(b.kind === 'brace-gate' && this.braces === WEST_BRACED) &&
      !this.memory &&
      !this.data.unarmed &&
      !(this.data.style === 'ship' && protectedShipZone(b)) &&
      MOVE_STYLES[this.data.style]
    if (
      threat &&
      (this.squadStarted ||
        (this.circuitIndex > 0 && ['ship', 'vault', 'gate'].includes(this.data.style)))
    ) {
      const cycle = Math.floor(this.elapsed / threat.cadence)
      const phase = this.elapsed % threat.cadence
      if (cycle !== this.hazardCycle && phase >= threat.cadence - 1.8) {
        this.hazardCycle = cycle
        this.warning = { x: this.player.x, y: this.player.y, life: 0.92, radius: threat.radius }
        events.push({ type: 'notice', text: threat.cue })
      }
    }
    if (this.warning) {
      this.warning.life -= h
      if (this.warning.life <= 0) {
        if (distance(this.player, this.warning) < this.warning.radius && this.player.invuln <= 0)
          this._dealCampaignHazard(events)
        this.warning = null
        this.flare = 0.25
      }
    }
    return events
  }
  _dealCampaignHazard(events) {
    this.player.hp = Math.max(0, this.player.hp - 10)
    this.player.invuln = 0.4
    this._s.sinceHurt = 0
    events.push({
      type: 'hurt',
      x: this.player.x,
      y: this.player.y,
      amount: 10,
    })
  }
}
