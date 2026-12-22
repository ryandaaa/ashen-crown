// The counting house's loaded gold trolley changes the way through the
// transfer gates. No timed hold: contact, wheel position and the rail point
// determine where its weight actually lands.
export const MINT_BEAT=1
export const MINT_END=10
export const MINT_WIDE=235
export const MINT_CART=Object.freeze({start:-2890,fork:-2700,merge:-2490,end:-2170,halfX:36,halfO:21,lane:105,speed:133})
export const MINT_SWITCH=Object.freeze({x:-2850,offset:-76})
export const MINT_GATE=Object.freeze({x:-2070,half:13,gap:105,opening:37})
export const MINT_EXIT_GATE=Object.freeze({x:-1065,half:13,gap:0,opening:36})
export const mintWidth=x=>106+(MINT_WIDE-106)*Math.max(0,Math.min(1,(x+3780)/230,(-820-x)/285))
const box=(x0,x1,o0,o1,kind)=>({x0,x1,o0,o1,kind})
export const MINT_BLOCKS=Object.freeze([
  box(-3480,-3370,-185,-90,'desk'),
  box(-3300,-3200,70,165,'desk'),
  box(-2600,-2560,-220,-155,'pillar'),
  box(-2450,-2410,20,65,'strongbox'),
  box(-1860,-1770,-45,30,'desk'),
  box(-1560,-1410,-100,45,'strongbox'),
  box(-1350,-1290,110,170,'strongbox'),
  box(-1220,-1160,-170,-115,'strongbox'),
])
const clamp=(v,lo,hi)=>Math.max(lo,Math.min(hi,v))
export function readMint(raw){
  const phase=Number.isInteger(raw?.phase)&&raw.phase>=0&&raw.phase<MINT_END?raw.phase:0
  const branch=raw?.branch===1?1:-1
  const cartX=phase<3?MINT_CART.start:phase>3?MINT_CART.end:
    Number.isFinite(raw?.cartX)?clamp(raw.cartX,MINT_CART.start,MINT_CART.end):MINT_CART.start
  return {phase,branch,cartX,cleared:phase>3||phase===3&&raw?.cleared===true}
}
export const MINT_INITIAL=Object.freeze(readMint(null))
const completed=Object.freeze({0:Object.freeze({phase:MINT_END,branch:-1,cartX:MINT_CART.end,cleared:true}),1:Object.freeze({phase:MINT_END,branch:1,cartX:MINT_CART.end,cleared:true})})
export const mintFinished=branch=>completed[branch===1?1:0]
export function mintRailOffset(x,branch){
  return branch*MINT_CART.lane*clamp((x-MINT_CART.fork)/(MINT_CART.merge-MINT_CART.fork),0,1)
}
export const mintCartPoint=(state,yAt)=>({x:state.cartX,y:yAt(state.cartX)+mintRailOffset(state.cartX,state.branch)})
export const mintParked=state=>state.cartX>=MINT_CART.end-.1
export const mintSwitchFree=state=>state.phase===3&&state.cartX<=MINT_CART.fork-MINT_CART.halfX-8
export function mintSwitchPrompt(state,p,yAt){
  if(!mintSwitchFree(state))return null
  if(Math.hypot(p.x-MINT_SWITCH.x,(p.y-yAt(MINT_SWITCH.x)-MINT_SWITCH.offset)*1.4)>29)return null
  return {name:state.branch===-1?'Set the south rail':'Set the north rail'}
}
export function mintCartBlocked(x,o,state){
  return Math.abs(x-state.cartX)<=MINT_CART.halfX&&
    Math.abs(o-mintRailOffset(state.cartX,state.branch))<=MINT_CART.halfO
}
export function mintBlocked(x,o,state){
  if(MINT_BLOCKS.some(b=>x>=b.x0&&x<=b.x1&&o>=b.o0&&o<=b.o1))return true
  if(mintCartBlocked(x,o,state))return true
  if(Math.abs(x-MINT_GATE.x)<=MINT_GATE.half)
    return !mintParked(state)||Math.abs(o-state.branch*MINT_GATE.gap)>=MINT_GATE.opening
  if(Math.abs(x-MINT_EXIT_GATE.x)<=MINT_EXIT_GATE.half)
    return state.phase<9||Math.abs(o)>=MINT_EXIT_GATE.opening
  return false
}
export function mintRear(state,yAt,direction=1){
  const x=state.cartX-direction*(MINT_CART.halfX+10)
  return {x,y:yAt(x)+mintRailOffset(state.cartX,state.branch)}
}
export function mintContact(state,p,yAt,direction){
  const dx=(state.cartX-p.x)*direction
  return dx>=MINT_CART.halfX+3&&dx<=MINT_CART.halfX+18&&
    Math.abs(p.y-yAt(p.x)-mintRailOffset(state.cartX,state.branch))<=MINT_CART.halfO-5
}
// Actual walking input against a physical bumper supplies force. The cart
// cannot move while idle, while pushing from the sides or when dashing.
export function pushMintCart(state,p,input,dt,yAt){
  if(state.phase!==3||p.dash>0)return false
  const dir=Math.sign(input?.x||0)
  if(Math.abs(input?.x||0)<.28||!mintContact(state,p,yAt,dir))return false
  const previous=state.cartX
  state.cartX=clamp(previous+dir*Math.min(1,Math.abs(input.x))*MINT_CART.speed*Math.min(.1,Math.max(0,dt)),MINT_CART.start,MINT_CART.end)
  return state.cartX!==previous
}
const mark=(x,offset,action,name,squad)=>({x,offset,action,name,...(squad?{squad}:{})})
export const MINT_RAIL_SQUAD=Object.freeze([
  ['bow',-2350,-175],['bow',-2280,175],['rod',-2470,0],
])
export function mintMark(state){
  const side=state.branch
  switch(state.phase){
    case 0:return mark(-3600,0,'walk','Enter the counting hall')
    case 1:return mark(-3400,0,'fight','Clear the tally desks',[['tar',-3360,-20],['rod',-3315,-70],['guard',-3440,55]])
    case 2:return mark(-3000,0,'walk','Find the loaded gold trolley')
    case 3:return mark(state.cartX-46,mintRailOffset(state.cartX,side),'rail',mintParked(state)?'Clear the rail sentries':(side<0?'Push the trolley to the north plate':'Push the trolley to the south plate'))
    case 4:return mark(-2110,side*105,'walk','Approach the gate lifted by the gold')
    case 5:return mark(-2010,side*105,'walk','Cross the open transfer gate')
    case 6:return mark(-1740,50,'fight','Clear the sealed-account court',[['bow',-1690,-110],['tar',-1720,70],['guard',-1770,100]])
    case 7:return mark(-1300,0,'walk','Pass around the strongbox tables')
    case 8:return mark(-1120,-35,'use','Release the final tally shutter')
    case 9:return mark(-782,0,'walk','Leave the transfer hall for the stair')
  }
}
export function mintPoint(state,yAt){
  const m=mintMark(state)
  return {...m,y:yAt(m.x)+m.offset}
}
export function mintCheckpoint(state,yAt){
  if(!state.phase)return null
  if(state.phase===3||state.phase===4)return mintRear(state,yAt)
  const p=mintPoint({...state,phase:state.phase-1},yAt)
  return {x:p.x,y:p.y}
}
