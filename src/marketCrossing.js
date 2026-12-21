// The water cart and the lowered dye cloth are real moving and fixed shadow casters.
export const WATER_CART = { start:-286, end:18, halfX:54, halfY:15, offset:0, handle:-43 }
export const FISH_STALL = { left:110, right:160, low:-34, high:34 }
export const DYE_CLOTH = { left:294, right:524, low:18, high:24 }
export const MARKET_LAMPS = [
  { x:-124, side:1, half:126, from:-251 },
  { x:405, side:-1, half:138, from:267 },
]
const mark=(x,offset,name,action='walk')=>({x,offset,name,action})
export const MARKET_STOPS=[
  mark(WATER_CART.start,WATER_CART.handle,'Take the water cart’s side handle','cart'),
  mark(90,-43,'Walk beyond the cart’s end'),
  mark(90,63,'Go around the fish stall'),
  mark(218,63,'Lower the dye cloth','cloth'),
  mark(565,63,'Cross in the cloth’s shadow'),
  mark(790,0,'Leave the water court'),
]
const clamp=(x,a,b)=>Math.max(a,Math.min(b,x))
export const readMarketCrossing = raw=>Number.isInteger(raw)&&raw>=0&&raw<MARKET_STOPS.length?raw:0
export function marketPoint(phase,yAt){
 const m=MARKET_STOPS[phase]
 return {...m,y:yAt(m.x)+m.offset}
}
export function marketCart(phase){return {x:phase?WATER_CART.end:WATER_CART.start,engaged:false,grip:0}}
export function cartHandle(cart,yAt){
 return {x:cart.x,y:yAt(cart.x)+WATER_CART.handle,name:'Take the water cart’s side handle'}
}
export function crossingTarget(phase,cart,yAt){
 if(phase) return marketPoint(phase,yAt)
 if(!cart.engaged)return cartHandle(cart,yAt)
 const x=WATER_CART.end+cart.grip
 return {x,y:yAt(x)+WATER_CART.handle,name:'Hold Guard and walk the cart across'}
}
export function marketBlocked(x,offset,cartX,lowered){
 const box=(b)=>x>=b.left&&x<=b.right&&offset>=b.low&&offset<=b.high
 return box(FISH_STALL) || (lowered&&box(DYE_CLOTH)) ||
  (Math.abs(x-cartX)<=WATER_CART.halfX&&Math.abs(offset-WATER_CART.offset)<=WATER_CART.halfY)
}
export function pushWaterCart(cart,player,previous,guard,yAt) {
 if(!cart.engaged)return 'idle'
 const dx=player.x-previous.x, dy=player.y-previous.y
 const moving=Math.abs(dx)+Math.abs(dy)>.05
 if((!guard&&moving)||Math.abs(player.y-yAt(player.x)-WATER_CART.handle)>18){
  cart.engaged=false
  return 'released'
 }
 if(!guard)return 'idle'
 cart.x=clamp(cart.x+dx,WATER_CART.start,WATER_CART.end)
 if(Math.abs(player.x-cart.x-cart.grip)>22){
  cart.engaged=false
  return 'released'
 }
 return cart.x>=WATER_CART.end-.1?'parked':'moving'
}
export function marketLight(lamp,yAt){
 const y=yAt(lamp.x)+90*lamp.side
 return {...lamp,y,farY:y-196*lamp.side}
}
export function clipMarketRay(origin,end,blocked){
 const dx=end.x-origin.x,dy=end.y-origin.y,n=Math.max(1,Math.ceil(Math.hypot(dx,dy)/3))
 let last={x:origin.x,y:origin.y}
 for(let j=1;j<=n;j++){
  const t=j/n,x=origin.x+dx*t,y=origin.y+dy*t
  if(blocked(x,y))return {...last,covered:true}
  last={x,y}
 }
 return {...last,covered:false}
}
export function marketSeen(player,yAt,blocked){
 for(const raw of MARKET_LAMPS){
  const lamp=marketLight(raw,yAt),f=(player.y-lamp.y)/(lamp.farY-lamp.y)
  if(f<.05||f>1||Math.abs(player.x-lamp.x)>lamp.half*f)continue
  if(!clipMarketRay(lamp,player,blocked).covered)return lamp
 }
 return null
}
