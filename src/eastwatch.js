import { OUTWORK_STAGES } from './outworks.js'
// A small authored court on the east bank. West Gate revelations remain in the orders.
export const EASTWATCH_STAGES = Object.freeze([...OUTWORK_STAGES,'eastwatch-watch','eastwatch-cart','eastwatch-enter'])
export const WATCH_POST = Object.freeze({x:839,y:-113})
export const GATE = Object.freeze({x:1018,y:25,top:-177,bottom:207,gap:56})
export const CART_START = Object.freeze({x:862,y:137})
export const CART_PLATE = Object.freeze({x:974,y:137})
export const CART_RATE=104
export const isEastwatchStage=stage=>EASTWATCH_STAGES.includes(stage)
export const gateReleased=stage=>['eastwatch-enter','captain','orders'].includes(stage)
export const gateLineX=y=>GATE.x+(y-GATE.y)*.38

export function cartApproach(cart) {
  return {x:cart.x-40,y:cart.y}
}
export function cartBlocks(cart,x,y) {
  return !!cart && Math.abs(x-cart.x)<20 && Math.abs(y-cart.y)<18
}
export function fenceBlocks(stage,x,y) {
  if(!['bridge',...EASTWATCH_STAGES].includes(stage)) return false
  if(Math.abs(x-gateLineX(y))>10 || y<GATE.top || y>GATE.bottom) return false
  return !gateReleased(stage) || Math.abs(y-GATE.y)>GATE.gap
}
export function canPush(cart,player,input) {
  const behind=cart.x-player.x
  return behind>=15 && behind<56 && Math.abs(player.y-cart.y)<25 &&
    (input.x||0)>.2 && !(input.space||input.shift) && !player.dash
}
// Actual position and input move the cart, not a fixed counter or a button press.
export function pushCart(cart,player,input,dt,blocked) {
  if (!canPush(cart,player,input)) return false
  const next=Math.min(CART_PLATE.x,cart.x+CART_RATE*dt)
  if (!blocked(next,cart.y)) cart.x=next
  return cart.x>=CART_PLATE.x-.01
}
