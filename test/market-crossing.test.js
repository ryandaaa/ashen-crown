import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, readCampaignSave, pathY } from '../src/campaign.js'
import { WATER_CART, FISH_STALL, DYE_CLOTH, MARKET_STOPS, MARKET_LAMPS, marketPoint,
  marketLight, marketSeen, marketBlocked, clipMarketRay, cartHandle } from '../src/marketCrossing.js'
import { encodeBackup, decodeBackup } from '../src/releaseSave.js'
const seed={chapter:11,beat:7,layout:2}
const at=market=>new CampaignGame({...seed,market})
const yAt=g=>x=>pathY(g.data.path,x)
const locate=(g,x,offset)=>Object.assign(g.player,{x,y:yAt(g)(x)+offset})

test('the loaded cart casts a real moving shadow across the inspection fan',()=>{
 const g=at(0),y=yAt(g),lamp=marketLight(MARKET_LAMPS[0],y)
 const player={x:lamp.x,y:y(lamp.x)-43}
 assert.ok(marketSeen(player,y,(x,v)=>marketBlocked(x,v-y(x),WATER_CART.start,false)))
 assert.equal(marketSeen(player,y,(x,v)=>marketBlocked(x,v-y(x),lamp.x,false)),null)
 const result=clipMarketRay(lamp,player,(x,v)=>marketBlocked(x,v-y(x),lamp.x,false))
 assert.equal(result.covered,true)
 assert.ok(result.y>player.y)
})

test('the cart moves only while attached, walking with Guard; actual movement parks it',()=>{
 const g=at(0),y=yAt(g)
 locate(g,WATER_CART.start,WATER_CART.handle)
 assert.match(g.prompt().name,/water cart/)
 g.act()
 for(let i=0;i<60;i++)g.step(1/60,{guard:true})
 assert.equal(g.waterCart.x,WATER_CART.start)
 g.step(.1,{x:1})
 assert.equal(g.waterCart.engaged,false)
 assert.equal(g.waterCart.x,WATER_CART.start)
 locate(g,WATER_CART.start,WATER_CART.handle)
 g.act()
 const steer=v=>Math.max(-1,Math.min(1,v/30))
 for(let i=0;i<1200&&g.market===0;i++){
  const t=g.target
  g.step(1/60,{x:steer(t.x-g.player.x),y:steer(t.y-g.player.y),guard:true})
 }
 assert.equal(g.market,1)
 assert.equal(g.waterCart.x,WATER_CART.end)
 assert.equal(g.player.hp,100)
 const restored=new CampaignGame(decodeBackup(encodeBackup({campaign:g.checkpointState()})).campaign)
 assert.equal(restored.market,1)
 assert.equal(restored.waterCart.x,WATER_CART.end)
 assert.equal(restored.waterCart.engaged,false)
})

test('the fish stall and cloth block their real footprints; lowering the cloth cuts the far lantern',()=>{
 const g=at(3),y=yAt(g),lamp=marketLight(MARKET_LAMPS[1],y)
 const player={x:lamp.x,y:y(lamp.x)+63}
 assert.ok(g.blocked((FISH_STALL.left+FISH_STALL.right)/2,y((FISH_STALL.left+FISH_STALL.right)/2)))
 assert.ok(marketSeen(player,y,(x,v)=>g.marketOccluded(x,v)))
 Object.assign(g.player,{x:g.target.x,y:g.target.y})
 assert.match(g.prompt().name,/dye cloth/)
 g.act()
 assert.equal(g.market,4)
 assert.equal(marketSeen(player,y,(x,v)=>g.marketOccluded(x,v)),null)
 assert.ok(g.blocked(lamp.x,y(lamp.x)+DYE_CLOTH.low+2))
 assert.ok(g.canStand(lamp.x,player.y,5))
 const restored=new CampaignGame(g.checkpointState())
 assert.equal(restored.marketClothDown,true)
 assert.equal(restored.market,4)
})

test('an exposed approach is stopped with no combat, damage or checkpoint loss',()=>{
 const g=at(0),lamp=MARKET_LAMPS[0]
 locate(g,lamp.x,-67)
 const events=g.step(1/60,{x:1,attack:true,q:true,r:true,space:true})
 assert.ok(events.some(e=>e.type==='notice'&&e.text.includes('inspection')))
 assert.ok(g.player.x<lamp.x-50)
 assert.equal(g.market,0)
 assert.equal(g.player.hp,100)
 assert.equal(g.player.mana,100)
 assert.equal(g.enemies.length,0)
})

test('all completed market segments restore safe coordinates without replaying later legacy saves',()=>{
 for(let phase=0;phase<MARKET_STOPS.length;phase++){
  const g=at(phase),r=new CampaignGame(g.checkpointState())
  assert.equal(r.market,phase)
  assert.ok(r.canStand(r.player.x,r.player.y,5),JSON.stringify(r.checkpoint()))
  assert.equal(r.marketClothDown,phase>=4)
 }
 assert.equal(readCampaignSave({...seed,market:99}).market,undefined)
 const later=new CampaignGame({...seed,beat:9,market:4})
 assert.equal(later.market,0)
 assert.equal(later.marketClothDown,true)
 assert.equal(later.waterCart.x,WATER_CART.end)
 assert.equal(later.awningIndex,0)
})
