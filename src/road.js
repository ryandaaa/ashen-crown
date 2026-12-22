import { startShelter, stepShelter, shelterDone, shelterCount, shelterGoal } from './emberfallShelter.js'
import { BANK_ENTRY,BANK_POST,STORES_ENTRY,STORES_POST,BREACH_ENTRY,BARRIER,BREACH_EXIT,isOutworkStage,outworkBlocks,clipOutworkBolt,canBreach,outworkGoal } from './outworks.js'
import { EASTWATCH_STAGES, WATCH_POST, GATE, CART_START, cartApproach, cartBlocks, fenceBlocks, pushCart, isEastwatchStage } from './eastwatch.js'
import { Game } from './engine.js'
import { scout, storyAt } from './story.js'
import { blocked, river, onBridge } from './world.js'
import { updateWarden, shieldHit } from './warden.js'
import { createCrossbowman } from './harbor.js'

export const courier = { x: -350, y: 103 }
export const bell = { x: 155, y: 116 }
// The sixth house. The courier was bandaged with its linen, and its door stays shut until Kael knocks.
export const bakehouse = { x: -511, y: 80 }
// Door centre at ground on the 208x232 narrative_house sprite (82, 214) with anchor (104, 232).
export const bakehouseDoor = { x: bakehouse.x - 22, y: bakehouse.y - 18 }
// The village well, matching the prop placed in world.js.
const well = { x: -110, y: 140 }
export const wardRadius = 160
export const chargeTime = 16
const checkpoints = {
  mira: [0, 0],
  rescue: [-155, 48],
  courier: [-266, 73],
  doors: [-400, 120],
  bell: [45, 82],
  bridge: [282, 67],
  'eastwatch-bank':[BANK_ENTRY.x,BANK_ENTRY.y],
  'eastwatch-stores':[STORES_ENTRY.x,STORES_ENTRY.y],
  'eastwatch-breach':[BREACH_ENTRY.x,BREACH_ENTRY.y],
  'eastwatch-open':[BARRIER.x-38,BARRIER.y],
  'eastwatch-watch': [728, -67],
  'eastwatch-cart': [805, 137],
  'eastwatch-enter': [965, 52],
  captain: [845, -20],
  orders: [967, 10],
}
const dist = (p, q) => Math.hypot(p.x - q.x, (p.y - q.y) * 1.55)
const warning = [
  ['Mira', 'Kael! A courier just rode in from the capital, barely upright in his saddle.'],
  ['Kael', 'Who followed him, and how many?'],
  [
    'Mira',
    'Men in royal colors. I hid him behind the apple cart, west of the well, with a warm loaf in his hands.',
  ],
  ['Kael', 'When the storm bell rings, get everyone indoors. I’ll cover the bridge.'],
]
const account = [
  ['Courier', 'They took the royal orders. The captain holds them across the bridge.'],
  ['Kael', 'That’s bakehouse linen. Press it hard against the wound.'],
  ['Courier', 'Two swords on one back. Expecting company?'],
  ['Kael', 'One of them is going home.'],
  ['Courier', 'Coming in, I counted six doors. Mira only knocked on five.'],
  ['Kael', 'Then I check the sixth before the bell.'],
  [
    'Courier',
    'Ring the storm bell to break the seal. Stay in its circle for sixteen seconds. Watch for arrow marks.',
  ],
]
const knockArmed = [
  ['Kael', 'Three knocks with the hilt. Open up.'],
  ['Voice behind the door', 'Only one man knocks like that. They said he died in the south.'],
  ['Kael', 'They were lied to. Open the door.'],
  ['Voice behind the door', 'Bread first. Then we see who else is out there.'],
]
// Without Guard the door still opens, after a harder conversation.
const knockBare = [
  ['Voice behind the door', 'Nobody opens to a drawn blade. Not with Crown steel in the street.'],
  ['Kael', 'Then I knock with the hilt.'],
  ['Voice behind the door', 'Bread first. Then we see who else is out there.'],
]
// Overheard at the well while the sixth door is still in play. Optional, and it can be repeated.
const wellTalk = [
  ['Voice at the well', 'Bucket’s heavy today. Half the street has bolted their shutters.'],
  ['Voice at the well', 'The tavern shut at dusk. Nobody pours for royal men anymore.'],
  [
    'Voice at the well',
    'They say a knight of the Guard died in the south. My boy swears he saw the same banner on the bridge.',
  ],
]
const shutterTalk = [
  ['Voice at the window', 'Kael! Up here, behind the shutter. Did the bell hold?'],
  ['Kael', 'It held. Keep the shutter closed a while longer.'],
  [
    'Voice at the window',
    'The courier is awake and asking who rang it. I told him a stubborn man.',
  ],
]
const revisit = [
  [
    'Voice behind the door',
    'We know that royal coat. Everyone on this street has seen it at a door.',
  ],
  ['Kael', 'Now I know what it meant to them.'],
  ['Voice behind the door', 'Go east by the main road. The back lanes are full of royal men.'],
]
const leaveSwordLines = [
  ['Kael', 'Your sister carried this to the west gate. It should come home.'],
]

export class RoadGame extends Game {
  constructor(stage = 'mira') {
    super(blocked, (x, y) => x > river(y))
    this.road = Object.hasOwn(checkpoints, stage) ? stage : 'mira'
    this.bakehouseRevisited = false
    this.swordLeft = false
    this.blocked = (x, y) => blocked(x, y) || (!this.open && onBridge(x, y) && x >= 430) ||
      fenceBlocks(this.road,x,y) || cartBlocks(this.cart,x,y) || outworkBlocks(this.road,x,y)
    this.checkpoint()
  }
  get open() {
    return ['bridge', ...EASTWATCH_STAGES, 'captain', 'orders'].includes(this.road)
  }
  get savedRoad() {
    return this.road === 'defend' ? 'bell' : this.road
  }
  checkpoint() {
    this.road = this.savedRoad
    this.wave = this.road === 'orders' ? 3 : isEastwatchStage(this.road) ? -1 : 0
    this.watchStarted = false
    this.outworkStarted = false
    this.cart = this.road === 'eastwatch-cart' ? { ...CART_START } : null
    const [x, y] = checkpoints[this.road]
    Object.assign(this.player, { x, y })
    this.charge = 0
    this.pulse = 0
    this.shelter = null
  }
  _respawn(events) {
    super._respawn(events)
    this.checkpoint()
    Object.assign(events.at(-1), { x: this.player.x, y: this.player.y })
  }
  crossbowCover(e,tx,ty){return e.outworkBow?clipOutworkBolt(this.road,e,tx,ty):null}
  _updateEnemy(e, m, h, events) {
    if (e.warden) updateWarden(this, e, m, h, events)
    else super._updateEnemy(e, m, h, events)
  }
  _hitEnemy(e, damage, knock, dir, events) {
    if (e.warden) {
      damage = shieldHit(this, e, damage, events)
      if (!damage) return
      knock = 0
    }
    super._hitEnemy(e, damage, knock, dir, events)
  }
  _beginWave(n, events) {
    if (this.road === 'captain') {
      this.wave = 2
      this._spawnEnemy(1110, 6)
      Object.assign(this.enemies.at(-1), { warden: true, hp: 14, maxHp: 14, shield: 3, shielded: true })
      this._spawnEnemy(1155, -64)
      this._spawnEnemy(1155, 64)
      events.push({ type: 'captain' })
    } else if (n === 1 && this.road === 'bridge') {
      this.road = 'eastwatch-bank'
      this.outworkStarted=false
      this.wave = -1
      this.watchStarted = false
      events.push({type:'checkpoint'}, {type:'notice',text:'The riverbank pickets bar the road. Use the stone cover.'})
    } else if (n === 2) {
      // Keep the original ambush, then give the captain a separate checkpoint.
      this.road = 'captain'
      this._beginWave(2, events)
    } else super._beginWave(n, events)
  }
  takeAction(action) {
    if (action === 'rescue') this.road = 'rescue'
    if (action === 'bandage') {
      this.road = 'doors'
      this.player.hp = this.player.mana = 100
    }
    if (action === 'knock') this.road = 'bell'
    if (action === 'revisit') this.bakehouseRevisited = true
    if (action === 'leaveSword') this.swordLeft = true
    if (action === 'ring') {
      this.road = 'defend'
      this.shelter = startShelter()
      this.charge = 0
      this.pulse = 0
    }
  }
  _defend(dt, events) {
    const p = this.player
    if (dist(p, bell) <= wardRadius) this.charge = Math.min(chargeTime, this.charge + dt)
    if (this.pulse < 3 && this.charge >= this.pulse * 5.5) {
      // Bridge pickets have fixed firing positions. The third chime sends the last
      // two swords from the road, rather than repeating another mixed pack.
      const packs = [
        [[-44, 32], [262, -21]],
        [[-37, 83], [0, -37]],
        [[21, 156], [290, 34]],
      ]
      const wave = this.pulse++
      for (const [x, y] of packs[wave]) this._spawnEnemy(x, y)
      const position = [[376, 54], [216, 14]][wave]
      if (position) {
        const archer = createCrossbowman(...position)
        archer.wardBow = true
        this.enemies.push(archer)
        this._meta(archer).cool = wave === 0 ? 0.85 : 0.45
      }
      events.push({ type: 'chime', ...bell })
    }
    stepShelter(this, dt, events)
    if (this.charge >= chargeTime && this.pulse === 3 && !this.enemies.length && shelterDone(this.shelter)) {
      this.road = 'bridge'
      p.mana = 100
      p.hp = Math.min(100, p.hp + 22)
      events.push({ type: 'unseal', ...bell })
    }
  }
  step(dt, input) {
    const wasFighting = this.enemies.length > 0
    const events = super.step(dt, input)
    if (events.some((e) => e.type === 'respawn')) return events
    if (this.road === 'rescue') {
      if (wasFighting && !this.enemies.length) {
        this.road = 'courier'
        events.push({ type: 'rescued' })
      } else if (!wasFighting && dist(this.player, courier) < 150) {
        for (const [x, y] of [
          [-410, 96],
          [-390, 143],
          [-303, 71],
          [-270, 103],
        ])
          this._spawnEnemy(x, y)
        events.push({ type: 'raid' })
      }
    }
    if (this.road === 'defend') {
      // A return shot carries charge back into the ward only if Kael is still inside.
      if (dist(this.player, bell) <= wardRadius && events.some((e) => e.type === 'wardReturn'))
        this.charge = Math.min(chargeTime, this.charge + 2.25)
      this._defend(dt, events)
    }
    else if(this.open && this.shelter && !this.shelter.mira.returned) stepShelter(this, dt, events)
    if(this.road==='eastwatch-bank'||this.road==='eastwatch-stores'){
      const bank=this.road==='eastwatch-bank'
      const post=bank?BANK_POST:STORES_POST
      if(!this.outworkStarted&&dist(this.player,post)<116){
        this.outworkStarted=true
        const foot=bank?[[613,-204],[703,-186],[748,-125]]:[[595,-367],[682,-378],[741,-451]]
        const bows=bank?[[760,-171],[690,-245]]:[[610,-414],[767,-397]]
        for(const [x,y] of foot)this._spawnEnemy(x,y)
        for(const [x,y] of bows){
          const archer=createCrossbowman(x,y)
          archer.outworkBow=true
          archer.wardBow=true
          this.enemies.push(archer)
        }
        events.push({type:'eastwatchCombat'})
      }else if(this.outworkStarted&&wasFighting&&!this.enemies.length){
        this.road=bank?'eastwatch-stores':'eastwatch-breach'
        this.outworkStarted=false
        events.push({type:'eastwatchClear'},{type:'checkpoint'},{type:'notice',text:bank?'The bank is clear. Follow the old supply track.':'The stockade is cracked. Flash Step through it.'})
      }
    }else if(this.road==='eastwatch-breach'&&canBreach(this.player,this._s.dashDir)){
      this.road='eastwatch-open'
      events.push({type:'checkpoint'},{type:'notice',text:'The timber gives way.'},{type:'spark',x:BARRIER.x,y:BARRIER.y,amount:8})
    }else if(this.road==='eastwatch-open'&&this.player.x>BREACH_EXIT.x-10&&Math.abs(this.player.y-BARRIER.y)<BARRIER.gap-8){
      this.road='eastwatch-watch'
      this.watchStarted=false
      events.push({type:'checkpoint'},{type:'notice',text:'Follow the track to the watchyard.'})
    }
    if (this.road === 'eastwatch-watch') {
      if (!this.watchStarted && dist(this.player,WATCH_POST)<146) {
        this.watchStarted=true
        for(const [x,y] of [[794,-82],[843,-31],[896,-75],[900,-147]])
          this._spawnEnemy(x,y)
        this.enemies.push(createCrossbowman(935,-112))
        events.push({type:'eastwatchCombat'})
      } else if (this.watchStarted && wasFighting && !this.enemies.length) {
        this.road='eastwatch-cart'
        this.cart={...CART_START}
        events.push({type:'eastwatchClear'}, {type:'checkpoint'},
          {type:'notice',text:'The watch is clear. Push the weighted cart onto the gate plate.'})
      }
    } else if (this.road === 'eastwatch-cart') {
      if (pushCart(this.cart,this.player,input||{},dt,blocked)) {
        this.cart=null
        this.road='eastwatch-enter'
        events.push({type:'checkpoint'}, {type:'notice',text:'The gate rises. The captain is inside.'})
      }
    } else if (this.road === 'eastwatch-enter' &&
        this.player.x>GATE.x+18 && Math.abs(this.player.y-GATE.y)<GATE.gap-8) {
      this.road='captain'
      this.wave=0
      events.push({type:'checkpoint'})
    }
    if (this.wave === 3) this.road = 'orders'
    return events
  }
}

export function roadAction(g) {
  if (g.enemies.length || g.road === 'defend') return null
  const atHouse = dist(g.player, bakehouse) < 105
  if (g.road === 'mira' && dist(g.player, scout) < 102)
    return { name: 'Talk to Mira', lines: warning, action: 'rescue' }
  if (g.road === 'courier' && dist(g.player, courier) < 105)
    return { name: 'Help the courier', lines: account, action: 'bandage' }
  if (g.road === 'doors' && atHouse) {
    const armed = !!g.player.guard
    return {
      name: armed ? 'Knock with the hilt' : 'Knock on the sixth door',
      lines: armed ? knockArmed : knockBare,
      action: 'knock',
      effect: { type: 'knock', x: bakehouseDoor.x, y: bakehouseDoor.y, row: 0 },
    }
  }
  if ((g.road === 'doors' || g.road === 'bell') && dist(g.player, well) < 105)
    return { name: 'Listen at the well', lines: wellTalk }
  if (g.road === 'bell' && dist(g.player, bell) < 110)
    return { name: 'Ring the storm bell', action: 'ring' }
  if ((g.road === 'bridge' || isEastwatchStage(g.road)) && atHouse) return { name: 'Answer the window', lines: shutterTalk }
  if (g.road === 'orders' && g.finished && atHouse) {
    if (g.swordLeft) return null
    if (g.bakehouseRevisited) {
      return {
        name: 'Leave the sword at the door',
        lines: leaveSwordLines,
        action: 'leaveSword',
      }
    }
    return { name: 'Knock on the bakehouse door', lines: revisit, action: 'revisit' }
  }
  if (g.road === 'orders') return storyAt(g.player, g.wave, g.finished)
  return null
}
export function roadGoal(g) {
  if(isOutworkStage(g.road))return outworkGoal(g)
  switch (g.road) {
    case 'mira':
      return ['Speak to Mira', scout]
    case 'rescue':
      return ['Find the wounded courier', courier]
    case 'courier':
      return ['Help the wounded courier', courier]
    case 'doors':
      return ['Find out who is behind the sixth door', bakehouse]
    case 'bell':
      return ['Ring the storm bell', bell]
    case 'eastwatch-watch':
      return g.enemies.length
        ? ['Clear the Eastwatch sentries · '+g.enemies.length,g.enemies.reduce((a,b)=>dist(g.player,a)<dist(g.player,b)?a:b)]
        : ['Reach the watchyard',WATCH_POST]
    case 'eastwatch-cart':
      return ['Push the weighted cart onto the plate',cartApproach(g.cart)]
    case 'eastwatch-enter':
      return ['Enter the opened watch gate',{x:GATE.x+37,y:GATE.y}]
    case 'defend': {
      const remaining = Math.ceil(chargeTime - g.charge)
      if (!remaining) {
        if (g.enemies.length) return ['Clear the remaining guards · ' + g.enemies.length, g.enemies[0]]
        if (!shelterDone(g.shelter)) return ['Keep the lane clear · ' + shelterCount(g.shelter) + '/2 sheltered', shelterGoal(g.shelter)]
      }
      const outside = dist(g.player, bell) > wardRadius
      return [
        (outside ? 'Return to the circle' : 'Hold the circle') + ' · ' + remaining + 's',
        outside ? bell : null,
      ]
    }
  }
}
