import { drawUnarmedKael } from './marketWalker.js'
import { MUSTER_PIERS } from './westGateDuel.js'
import {WATCH_BLOCKS,WATCH_BELLS,watchWidth} from './watchBell.js'
import {MENDER_BLOCKS,MENDER_BRIDGE} from './menderYard.js'
import {REDOUBT_BLOCKS,REDOUBT_GATE,REDOUBT_TRENCH,REDOUBT_CHARGE,redoubtWidth} from './fieldRedoubt.js'
import {GRANARY_BLOCKS,GRANARY_GATE,GRANARY_ICE,granaryWidth} from './granaryYard.js'
import {ARCADE_BLOCKS,ARCADE_GATE,ARCADE_LAMPS,arcadeLamp,arcadeWidth} from './marketArcade.js'
import {NAVE_BLOCKS,NAVE_PIVOT,NAVE_POSTERN,NAVE_PIVOT_PHASE,naveWidth,naveLeaf,naveGrip} from './naveScreen.js'
import {PUBLIC_BLOCKS,PUBLIC_DRAIN,PUBLIC_POSTERN,PUBLIC_TIMBER,PUBLIC_SOCKET,publicWidth} from './publicApproach.js'
import { MINT_BLOCKS,MINT_CART,MINT_SWITCH,MINT_GATE,MINT_EXIT_GATE,mintRailOffset,mintParked,mintSwitchFree } from './mintTransfer.js'
import { TEXTILE_BLOCKS, TEXTILE_GATES } from './textileQuarter.js'
import { ROYAL_SPANS, ROYAL_STOPS, royalPoint, royalSpanDown } from './royalStair.js'
import { STAIR_GATE, STAIR_LOAD, STAIR_WEIGHTS, STAIR_PAN, stairPoint, stairWeight } from './stairBalance.js'
import { FORD_CHANNELS,FORD_NEAR,FORD_FAR,fordPoint } from './bannerFord.js'
import { FIELD_BANKS, OPENING_CHARGES, CAPTAIN_CHARGES, CHARGE_WARNING, chargeFrame } from './fieldCharge.js'
import { SIGNAL_STOPS, SIGNAL_HANDLE, signalBeam } from './signalOptic.js'
import { DRAFT_START, DRAFT_END, DRAFT_GATE, DRAFT_OPEN, DRAFT_STOPS, draftWalls, draftSheltered, draftStrength } from './draftPass.js'
import { RIVER_LEFT, RIVER_RIGHT, ICE_OFFSET, ICE_HALF, STONE_HALF, ICE_BREAK, stoneOffset } from './frozenRiver.js'
import { CISTERN_GATES, CISTERN_STOPS } from './cistern.js'
import { WATER_CART, FISH_STALL, DYE_CLOTH, MARKET_LAMPS, marketLight, clipMarketRay } from './marketCrossing.js'
import { OSSUARY_SCREENS, OSSUARY_GRILLES, OSSUARY_STOPS, ossuaryPoint } from './ossuary.js'
import { WEST_KEEP, WEST_PORTCULLIS, chainHandle, chainRatchet, makeWestChain, westEntry } from './westPass.js'
import { NORTH_CUTS, NORTH_BARRIER } from './northPass.js'
import { SHIP_LOADS, ROLL_AMPLITUDE } from './rollingCargo.js'
import { BANNER_STOPS, bannerPoint } from './fieldBanner.js'
import { VAULT_FLOOR, VAULT_LIP, spanGeometry } from './vaultFloor.js'
import { WIND_REACH, LEE_BRAZIER, LOWER_BEACON } from './beaconEmber.js'
import { WEST_WINCH, WEST_BRACED, WEST_BRACES } from './gateBraces.js'
import { CHOIR_LAMP, CHOIR_LATCH, CHOIR_MIRRORS, DIAL_DESTINATIONS, relayBeams, relayDials } from './choirRelay.js'
import { MARKET_AWNINGS, SHADOW_EDGE } from './marketAwnings.js'
import { CAPSTAN_RADIUS, CAPSTAN_START, capstanPoint, capstanTarget } from './capstan.js'
import { GRAIN_STOPS } from './grainSled.js'
import { pathY } from './campaign.js'

// Ground, route and landmarks are driven by each place rather than a generic overlay.
const PALETTES = {
  ship: [
    '#152e39',
    '#3c3a36',
    '#765d41',
    '#554735',
    '#ac9564',
    ['crate', 'barrel', 'ironhold_notice', 'ironhold_boat'],
  ],
  beacon: [
    '#24313b',
    '#4c503c',
    '#676041',
    '#414335',
    '#f0a762',
    ['tower', 'litbeacon', 'pine', 'rock'],
  ],
  cathedral: [
    '#1c1b26',
    '#303440',
    '#4e515d',
    '#393a48',
    '#9daccf',
    ['pillar', 'shrine', 'brazier', 'standard'],
  ],
  vault: [
    '#282027',
    '#40313b',
    '#6b533f',
    '#4d3f38',
    '#d8ad60',
    ['ironhold_loft', 'crate', 'pillar', 'barrel'],
  ],
  field: [
    '#322e3d',
    '#483c47',
    '#625456',
    '#514250',
    '#bc6b64',
    ['standard', 'stump', 'cart', 'rock'],
  ],
  snow: [
    '#425363',
    '#636b72',
    '#929692',
    '#778186',
    '#f1d394',
    ['pine', 'pine', 'cottage', 'rock'],
  ],
  ash: [
    '#35333e',
    '#4b4950',
    '#68616a',
    '#504950',
    '#daa87a',
    ['cottage', 'lamp', 'ironhold_toll', 'cart'],
  ],
  market: [
    '#302a38',
    '#48444a',
    '#6e6254',
    '#555050',
    '#efce8e',
    ['tavern', 'lamp', 'cart', 'cottage'],
  ],
  gate: [
    '#293447',
    '#353743',
    '#565261',
    '#414453',
    '#c6d6f3',
    ['gate', 'tower', 'standard', 'brazier'],
  ],
}
const TAU = Math.PI * 2
const TILE_W = 768
const internalShip = (game, x) =>
  game.data.style === 'ship' && game.data.layout === 2 && ((x >= 46 && x < 993) || (x >= 2525 && x < 2920))
const fract = (x) => x - Math.floor(x)
const seed = (x, y, n) => fract(Math.sin(x * 14.276 + y * 73.13 + n * 12.412) * 18732.8)
const dot = (c, x, y, rx, ry, fill, stroke = null) => {
  c.beginPath()
  c.ellipse(x, y, rx, ry, 0, 0, TAU)
  c.fillStyle = fill
  c.fill()
  if (stroke) {
    c.strokeStyle = stroke
    c.lineWidth = 2
    c.stroke()
  }
}
const poly = (c, points, fill) => {
  c.fillStyle = fill
  c.beginPath()
  points.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y)))
  c.closePath()
  c.fill()
}
function prop(c, imgs, key, x, y, scale) {
  const im = imgs[key]
  if (!im) return
  const sourceWidth = key === 'ironhold_boat' ? im.width / 4 : im.width
  const w = Math.round(sourceWidth * scale),
    h = Math.round(im.height * scale)
  c.drawImage(
    im,
    0,
    0,
    sourceWidth,
    im.height,
    Math.round(x - w / 2),
    Math.round(y - h * 0.86),
    w,
    h,
  )
}

// Draw the actual continuous royal ship as a cutaway. The walking deck
// keeps exactly the existing corridor boundary; bulkheads, rigging, and the
// raised ends are beyond it. All x coordinates are world-space so cached
// 768px strips meet without resetting plank seams or hull strakes.
function paintRoyalShip(c,game,{left,top,right,bottom},imgs) {
  const path=game.data.path,{minX,maxX,width}=game
  const yAt=x=>pathY(path,x)
  const line=(points,color,w=1)=>{
    c.strokeStyle=color;c.lineWidth=w;c.beginPath()
    points.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y));c.stroke()
  }
  const ribbon=(a,b,lo,hi,color)=>{
    if(b<=a||b<left-3||a>right+3)return
    const xs=[a,...path.filter(([x])=>x>a&&x<b).map(([x])=>x),b]
    const offset=(x,v)=>yAt(x)+(typeof v==='function'?v(x):v)
    poly(c,[...xs.map(x=>[x,offset(x,lo)]),...xs.reverse().map(x=>[x,offset(x,hi)])],color)
  }
  const a=Math.max(minX,left-180),b=Math.min(maxX,right+180)
  // Broken horizontal wave crests catch the lee of the hull, not brown
  // specks in a void. The darker waterline follows the entire vessel.
  for(let x=Math.floor(left/67)*67-67;x<right+67;x+=67){
    for(let y=Math.floor(top/41)*41;y<bottom+41;y+=41){
      const r=seed(x,y,4),xx=x+Math.floor(r*42),yy=y+Math.floor(seed(x,y,6)*27)
      if(r<.29)continue
      const n=14+Math.floor(seed(x,y,9)*40)
      c.fillStyle=r>.88?'#2a4a54':'#1d3945';c.fillRect(xx,yy,n,2)
      if(r>.72){c.fillStyle='#24434e';c.fillRect(xx+5,yy+3,n*.55,1)}
    }
  }
  // Thick projecting clinker strakes and lower dark waterline. Upper deck
  // boundary remains precisely +/-width, even where its route bends.
  ribbon(a,b,width+36,width+79,'#101f2b')
  ribbon(a,b,width+12,width+57,'#34282e')
  ribbon(a,b,width+39,width+55,'#533b36')
  ribbon(a,b,width+37,width+40,'#8c6650')
  ribbon(a,b,width+23,width+36,'#634739')
  ribbon(a,b,width+20,width+23,'#98745a')
  ribbon(a,b,width+4,width+20,'#795544')
  ribbon(a,b,width+2,width+5,'#b28b5e')
  ribbon(a,b,width+56,width+60,'#26505a')
  ribbon(a,b,width+61,width+63,'#36555d')
  for(let x=minX+24+Math.max(0,Math.floor((left-minX-24)/81))*81;x<Math.min(maxX,right+81);x+=81){
    const y=yAt(x)+width
    poly(c,[[x-6,y+7],[x,y+7],[x-5,y+52],[x-11,y+52]],'#35292d')
    line([[x-6,y+10],[x-11,y+49]],'#987354',1)
    if(seed(x,0,5)>.45)c.fillRect(x-1,y+28,3,2)
  }
  // Raised, capped bow and stern extend outside the playable end walls.
  for(const [end,sign] of [[minX,-1],[maxX,1]]){
    if(end<left-180||end>right+180)continue
    const y=yAt(end),tip=end+sign*152
    const outline=[[end,y-width-9],[end+sign*70,y-width+11],[tip,y-6],
      [end+sign*73,y+width-8],[end,y+width+1]]
    poly(c,outline.map(([x,y])=>[x,y+79]),'#101f2b')
    poly(c,outline.map(([x,y])=>[x,y+60]),'#36555d')
    poly(c,outline.map(([x,y])=>[x,y+56]),'#34282e')
    poly(c,outline.map(([x,y])=>[x,y+40]),'#533b36')
    poly(c,outline.map(([x,y])=>[x,y+36]),'#8c6650')
    poly(c,outline.map(([x,y])=>[x,y+23]),'#634739')
    poly(c,outline.map(([x,y])=>[x,y+20]),'#98745a')
    poly(c,outline.map(([x,y])=>[x,y+5]),'#795544')
    poly(c,outline,'#493932')
    for(let j=-66;j<=66;j+=22){
      const dx=sign*(109-Math.abs(j)*.8)
      line([[end,y+j],[end+dx,y+j*.36]],'#85694f',2)
    }
    // A raised timber stem and mooring bitt on the inaccessible end cap.
    const stem=end+sign*94
    poly(c,[[stem-16,y+3],[stem+16,y+3],[stem+10,y+16],[stem-10,y+16]],'#30272a')
    c.fillStyle='#8c674a';c.fillRect(stem-6,y-32,12,40)
    c.fillStyle='#b99565';c.fillRect(stem-18,y-30,36,6)
    for(let i=0;i<3;i++)dot(c,stem-sign*25,y+20,18-i*4,7-i*1.5,'#49392f','#a28967')
    line(outline,'#a58256',5)
    line([[end,y-width],[end,y+width]],'#332a2d',12)
    line([[end-1,y-width],[end-1,y+width]],'#ae8557',3)
    for(let j=-89;j<=89;j+=30){
      c.fillStyle='#29252b';c.fillRect(end-3,y+j-23,6,24)
      c.fillStyle='#b08b61';c.fillRect(end-5,y+j-25,10,3)
    }
  }
  // Long staggered boards across the route. Distinguish pitch-stained
  // bilge and chart room from the rain-washed upper planks, with quieter
  // contrast than the foreground figures/telegraphs. No false obstacle.
  ribbon(a,b,-width,width,'#342b2d')
  const rows=14,step=width*2/rows
  const deck=['#75604a','#796149','#81684d','#6d5948','#705d4b']
  const below=['#51414a','#57464b','#5d4a4b','#514146','#604c4b']
  for(let row=0;row<rows;row++){
    const offset=row*step-width,stagger=(row*47)%146
    const start=minX+stagger-146
    for(let x=start+Math.max(0,Math.floor((left-start-160)/146))*146;x<Math.min(maxX,right+160);x+=146){
      const join=x+Math.floor(seed(x,row,7)*19)
      const next=x+146+Math.floor(seed(x+146,row,7)*19)
      for(const [l,r,inner] of [[minX,46,false],[46,993,true],[993,2525,false],[2525,2920,true],[2920,maxX,false]]){
        const from=Math.max(l,join,minX),to=Math.min(r,next,maxX)
        if(to<=from)continue
        const rand=seed(x,row,9),palette=inner?below:deck
        ribbon(from,to-1,offset,offset+step-1,palette[Math.floor(rand*palette.length)])
        ribbon(from,to-2,offset+1,offset+2,inner?'#79605a70':'#b7986d80')
        if(rand>.32){
          const gx=from+9+Math.floor(rand*12),end=Math.min(to-8,gx+31+rand*63)
          ribbon(gx,end,offset+step*.57,offset+step*.57+1,inner?'#312a3375':'#413a3570')
        }
        if(to-from>28){
          c.fillStyle=inner?'#2c2630':'#4b3a32'
          for(const n of [from+4,to-6])c.fillRect(n,yAt(n)+offset+step*.42,2,2)
        }
      }
    }
  }
  // Far bulkhead rises entirely away from the playable floor. The
  // bilge ribs and shuttered chart-room wall are cut away towards camera.
  for(const [l,r,inner] of [[minX,46,false],[46,993,true],[993,2525,false],[2525,2920,true],[2920,maxX,false]]){
    const from=Math.max(a,l),to=Math.min(b,r)
    if(to<=from)continue
    ribbon(from,to,-width-4,-width+1,'#b18a5f')
    if(inner){
      ribbon(from,to,-width-68,-width-5,'#392e38')
      ribbon(from,to,-width-58,-width-15,'#51404a')
      for(let j=20;j<56;j+=12)ribbon(from,to,-width-j,-width-j+2,'#2a2530')
      ribbon(from,to,-width-71,-width-66,'#796156')
      for(let x=l+24+Math.max(0,Math.floor((left-l-24)/93))*93;x<Math.min(r,right+93);x+=93){
        const y=yAt(x)-width
        poly(c,[[x-10,y-70],[x+2,y-70],[x+9,y-4],[x-5,y-4]],'#251f28')
        line([[x-10,y-68],[x-5,y-6]],'#967762',3)
        if(x>2525){
          c.fillStyle='#b1986a';c.fillRect(x+22,y-54,30,22)
          c.fillStyle='#303943';c.fillRect(x+25,y-51,24,16)
          c.fillStyle='#8b724e';c.fillRect(x+36,y-52,2,18)
        }
      }
      // Low, dark edge stringer stays outside the collision edge.
      ribbon(from,to,width+1,width+9,'#342934')
      ribbon(from,to,width+1,width+3,'#8c7066')
    }else{
      ribbon(from,to,-width-26,-width-2,'#503b35')
      ribbon(from,to,-width-26,-width-22,'#b19062')
      ribbon(from,to,width+1,width+9,'#503830')
      ribbon(from,to,width+1,width+4,'#b18a5f')
      for(let x=minX+18+Math.max(0,Math.floor((left-minX-18)/39))*39;x<Math.min(maxX,right+39);x+=39){
        if(x<l||x>=r)continue
        const y=yAt(x)
        c.fillStyle='#30282b';c.fillRect(x-3,y-width-23,6,23)
        c.fillStyle='#94754d';c.fillRect(x-4,y-width-26,8,3)
        c.fillStyle='#39292b';c.fillRect(x-3,y+width+6,6,16)
        c.fillStyle='#c39a64';c.fillRect(x-4,y+width+6,8,3)
      }
    }
  }
  // Openings mark the existing sheltered zones without implying a closed
  // passage or changing the weather/checkpoint transition.
  for(const x of [46,993,2525,2920]){
    if(x<left-80||x>right+80)continue
    const y=yAt(x)
    ribbon(x-6,x+6,-width,width,'#49393c')
    ribbon(x-6,x-3,-width,width,'#a08467')
    for(const direction of [-1,1]){
      const yy=y+direction*(width+3)
      const h=direction<0?40:3
      c.fillStyle='#2d252c';c.fillRect(x-10,yy-h,20,h+9)
      c.fillStyle='#8d6e53';c.fillRect(x-10,yy-h,5,h+9)
      c.fillStyle='#ae8a62';c.fillRect(x-12,yy-h-3,24,5)
    }
  }
  // Tucked-away masts, shrouds, and a reefed sail. They are on the far
  // bulwark, not new blockers in combat. The interactable copper braid
  // remains the actual conductor rendered by the live game.
  for(const [x,h] of [[1362,155],[1819,184],[3220,142]]){
    if(x<left-220||x>right+220)continue
    const y=yAt(x)-width-11
    line([[x-92,yAt(x-92)-width-24],[x-2,y-h+13],[x+109,yAt(x+109)-width-24]],'#857252',2)
    line([[x-61,yAt(x-61)-width-25],[x+1,y-h+27],[x+70,yAt(x+70)-width-25]],'#55483e',2)
    c.fillStyle='#382b30';c.fillRect(x-10,y-h,21,h)
    c.fillStyle='#a07850';c.fillRect(x-7,y-h,9,h)
    c.fillStyle='#c1a174';c.fillRect(x-7,y-h,3,h)
    line([[x-91,y-h+24],[x+97,y-h+11]],'#402d2d',9)
    poly(c,[[x-86,y-h+21],[x+91,y-h+8],[x+87,y-h+30],[x-77,y-h+39]],'#98846b')
    for(let j=-73;j<90;j+=27){
      const yy=y-h+26-(j+73)*.075
      line([[x+j,yy-5],[x+j+2,yy+13]],'#564a40',2)
    }
    c.fillStyle='#4c3931';c.fillRect(x-12,y-16,24,16)
    c.fillStyle='#bb9362';c.fillRect(x-13,y-17,26,3)
  }
  // Flush gratings at the existing hatch and ladder, with iron rims
  // and shallow descending treads at the actual objective coordinates.
  // These are traversable surfaces; they never advertise a new barrier.
  for(const [x,y,ladder] of [[-72,-132,false],[146,-40,true]]){
    if(x<left-80||x>right+80)continue
    const corners=[[x-33,y-21],[x+31,y-21],[x+41,y+20],[x-23,y+20]]
    poly(c,corners,'#2d272d')
    line([...corners,corners[0]],'#a48768',3)
    for(let j=0;j<6;j++){
      const yy=y-17+j*6
      line([[x-29+j*2,yy],[x+29+j*2,yy]],ladder?'#6a5750':'#7c6854',ladder?3:2)
    }
    if(!ladder)for(const dx of [-12,10])line([[x+dx,y-19],[x+dx+10,y+18]],'#81705d',2)
    else for(const dx of [-23,23])line([[x+dx,y-18],[x+dx+10,y+19]],'#b39368',2)
  }
  // A pump and suction pipe are mounted to the cutaway bilge wall
  // beside the existing handle fitting, with its drain channel inset.
  if(left<689&&right>529){
    const x=609,y=yAt(x)-width-5
    c.fillStyle='#271f29';c.fillRect(x-32,y-21,61,21)
    c.fillStyle='#69594f';c.fillRect(x-31,y-20,60,4)
    c.fillStyle='#3f3836';c.fillRect(x-9,y-53,18,53)
    c.fillStyle='#b18b58';c.fillRect(x-9,y-51,5,47)
    dot(c,x,y-53,12,4,'#927755','#312a2c')
    line([[x+6,y-31],[x+25,y-31],[x+25,y-11],[x+35,y-11]],'#b68e60',5)
    // Visible empty handle socket; the lever is drawn only once fitted.
    c.fillStyle='#2b2630';c.fillRect(x-7,y-59,7,7)
    c.fillStyle='#baa277';c.fillRect(x-7,y-59,7,2)
    const drainY=yAt(x)
    poly(c,[[x-5,y+5],[x+5,y+5],[x+5,drainY-9],[x-5,drainY-9]],'#372f35')
    c.fillStyle='#8c7662';c.fillRect(x-4,y+7,2,drainY-y-18)
    dot(c,x,drainY-7,9,4,'#271f29','#a08768')
    ribbon(x-32,x+33,-width+7,-width+13,'#2e2930')
    for(let n=x-32;n<x+33;n+=9)ribbon(n,n+2,-width+7,-width+13,'#8b7862')
  }
  // Navigator's shelves and chart board sit on the aft wall, not
  // over Danek or the sounding-book pickup in the walkable corridor.
  if(left<2810&&right>2575){
    const x=2728,y=yAt(x)-width-6
    poly(c,[[x-57,y-25],[x+58,y-25],[x+66,y-12],[x-49,y-12]],'#9a7756')
    poly(c,[[x-49,y-12],[x+66,y-12],[x+66,y-4],[x-49,y-4]],'#382f31')
    poly(c,[[x-28,y-24],[x+24,y-24],[x+31,y-14],[x-23,y-14]],'#c1ac7b')
    line([[x-17,y-22],[x-8,y-17],[x+4,y-21],[x+17,y-16]],'#726d59',1)
    line([[x-27,y-18],[x+25,y-18]],'#8a795c',1)
    for(const dx of [-44,39]){
      c.fillStyle='#4e3931';c.fillRect(x+dx,y-30,10,11)
      c.fillStyle='#bda47b';c.fillRect(x+dx+1,y-31,8,3)
    }
  }
  // Only real ship fittings and sparse existing sprite assets at the
  // boundaries: mooring boat, cargo stores, lanterns and stern longboat.
  for(const x of [-840,3838]){
    if(x<left-140||x>right+140)continue
    const yy=yAt(x)-width-50
    dot(c,x,yy,60,14,'#101e2999')
    prop(c,imgs,'ironhold_boat',x,yy,.83)
    line([[x-34,yy-8],[x-12,yAt(x)-width-8]],'#b4986d',2)
    line([[x+35,yy-5],[x+45,yAt(x)-width-8]],'#b4986d',2)
  }
  for(const [x,side,key] of [[-576,-1,'barrel'],[-322,1,'crate'],[374,-1,'barrel'],[609,1,'crate'],[1109,1,'crate'],[1578,-1,'barrel'],[2357,1,'crate'],[2834,-1,'crate'],[3343,-1,'barrel']]){
    if(x<left-100||x>right+100)continue
    const y=yAt(x)+side*(width+7)
    prop(c,imgs,key,x,y,.70)
  }
  for(const x of [-840,-322,146,654,993,1362,1819,2357,2629,2920,3587]){
    if(x<left-100||x>right+100)continue
    const y=yAt(x)-width-5,g=c.createRadialGradient(x,y-18,2,x,y-18,76)
    g.addColorStop(0,'#e7bd7455');g.addColorStop(1,'#e7bd7400')
    c.fillStyle=g;c.fillRect(x-76,y-94,152,152)
    prop(c,imgs,'lamp',x,y,.56)
  }
}

// The beacon line occupies a sloping, exposed moor. Both bell lanes
// are actual worn tracks around the watchhouse; the old checkerboard
// does not describe any traversable surface. Terrain and vegetation are
// world-space and baked once per visible strip. No collision is added.
function paintBeaconHills(c,game,{left,top,right,bottom},imgs) {
  const {minX,maxX}=game,path=game.data.path
  const yAt=x=>pathY(path,x),width=x=>watchWidth(x)
  const clamp01=v=>Math.max(0,Math.min(1,v))
  const smooth=v=>{v=clamp01(v);return v*v*(3-2*v)}
  const noise=(x,o=0)=>Math.sin(x/127+o/61)*.46+Math.sin(x/67-o/52)*.29+Math.sin(x/31+o/39)*.14
  const a=Math.max(minX,left-280),b=Math.min(maxX,right+280)
  const visible=(x,size=0)=>x>left-size&&x<right+size
  const p=(x,o)=>[x,yAt(x)+o]
  // The sample points include the path bends and fixed world grid; tile
  // boundaries cannot restart the slopes, footpath or material seams.
  const xs=(l,r,step=15)=>[l,...Array.from({length:Math.max(0,Math.ceil(r/step)-Math.floor(l/step)-1)},(_,i)=>(Math.floor(l/step)+1+i)*step),...path.filter(([x])=>x>l&&x<r).map(([x])=>x),r].sort((x,y)=>x-y)
  const band=(l,r,lo,hi,color,step=15)=>{
    if(r<=l)return
    const xx=xs(l,r,step),offset=(x,v)=>typeof v==='function'?v(x):v
    poly(c,[...xx.map(x=>p(x,offset(x,lo))),...xx.reverse().map(x=>p(x,offset(x,hi)))],color)
  }
  const rim=(x,side)=>side*width(x)
  const slope=(x,side,extent)=>side*(width(x)+extent+noise(x,side*109)*extent*.27)
  // Layered, windswept ridges beyond the actual play surface. Slate faces
  // darken on the near slope; the far ridge catches a muted overcast light.
  // Extend past the ends as distant terrain, never as another path.
  const bgA=left-300,bgB=right+300
  // Distant hillside under the foreground cutaway, including beyond the
  // dead ends. This stops the ridges from framing a hole in the map.
  c.fillStyle='#34413d';c.fillRect(left,top,right-left,bottom-top)
  band(bgA,bgB,x=>-width(x)-360,x=>width(x)+360,'#3e4a42',29)
  for(const side of [-1,1]){
    band(bgA,bgB,x=>slope(x,side,200),x=>slope(x,side,420),side<0?'#344641':'#303b3c',27)
    band(bgA,bgB,x=>slope(x,side,110),x=>slope(x,side,260),side<0?'#47564b':'#414a42',25)
    band(bgA,bgB,x=>rim(x,side),x=>slope(x,side,130),side<0?'#535d4c':'#454c43',18)
    band(bgA,bgB,x=>slope(x,side,62),x=>slope(x,side,74),side<0?'#5f6956':'#373e38',19)
    // Jagged exposed strata rise out of the heather instead of evenly
    // spaced wall blocks. A face and top read as a bank, not a walkable lane.
    for(let cell=Math.floor((left-140)/83)*83;cell<right+140;cell+=83){
      const r=seed(cell,side,74)
      if(r<.34)continue
      const x=cell+Math.floor(r*24),e=x+22+Math.floor(seed(cell,side,71)*49)
      const o0=slope(x,side,31+67*r),o1=slope(e,side,45+41*r),h=9+Math.floor(r*19)
      const xx=(x+e)*.5
      const face=[[x,yAt(x)+o0-4],[x+9,yAt(x)+o0-h],[xx,yAt(xx)+(o0+o1)*.5-h+5],
        [e-6,yAt(e)+o1-h*.65],[e+2,yAt(e)+o1+side*5],[e-11,yAt(e)+o1+side*21],[x-5,yAt(x)+o0+side*18]]
      poly(c,face,side<0?'#5d695e':'#525c53')
      poly(c,[face[5],face[6],[x-5,yAt(x)+o0+side*18+9],[e-11,yAt(e)+o1+side*21+10]],'#35423b')
      poly(c,[face[0],face[1],face[2],[xx-4,face[2][1]+5],[x+12,face[1][1]+4]],'#768074')
      for(let j=0;j<3;j++){
        const x0=x+4+j*7,yy=yAt(x0)+o0+4+j*5
        poly(c,[[x0,yy],[x0+(e-x)*.45,yy-2],[x0+(e-x)*.39,yy+1],[x0+3,yy+3]],'#424e46')
      }
    }
  }
  // The blocked edge itself stays crisp. At the two route ends, a low
  // fractured rock shelf closes the corridor rather than an abrupt void.
  band(a,b,x=>-width(x)-3,x=>width(x)+3,'#39433b')
  band(a,b,x=>-width(x),x=>width(x),'#59614c')
  for(const side of [-1,1]){
    band(a,b,x=>rim(x,side),x=>rim(x,side)-side*7,side<0?'#777c65':'#333e36')
    band(a,b,x=>rim(x,side)-side*7,x=>rim(x,side)-side*(19+7*noise(x,side*40)),side<0?'#656d55':'#485440')
  }
  for(const [end,side] of [[minX,-1],[maxX,1]]){
    if(!visible(end,180))continue
    const w=width(end),y=yAt(end)
    poly(c,[[end,y-w],[end+side*65,y-w-27],[end+side*106,y-w+27],[end+side*84,y+w-17],
      [end+side*45,y+w+48],[end,y+w]],'#424d42')
    for(let o=-w;o<w;o+=26){
      const r=seed(end,o,34),e=Math.min(w,o+23),h=12+Math.floor(r*25),outer=end+side*(24+r*28)
      poly(c,[[end,y+o-h],[outer,y+o-h-8],[outer+side*9,y+e-h-4],[end,y+e-h]],'#77796b')
      poly(c,[[end,y+o-h],[end,y+e-h],[end,y+e],[end,y+o]],'#4b5449')
      c.fillStyle='#93917a';c.fillRect(Math.min(end,outer),y+o-h,Math.abs(outer-end),2)
    }
  }
  const routeSplit=x=>151*smooth((x+3020)/280)*(1-smooth((x+1740)/360))
  const lane=(x,side)=>side*routeSplit(x)
  const laneWidth=x=>24+16*(1-smooth(routeSplit(x)/151))
  // The approach splits at the twin bells, runs behind either side of
  // the real central watchhouse, then rejoins at the shutter stair.
  for(const side of [-1,1]){
    const lo=x=>lane(x,side)-laneWidth(x)-noise(x,side*31)*9
    const hi=x=>lane(x,side)+laneWidth(x)+noise(x,side*40)*7
    band(Math.max(a,minX+8),Math.min(b,-960),x=>lo(x)-8,x=>hi(x)+8,'#686d52')
    band(Math.max(a,minX+8),Math.min(b,-960),lo,hi,'#837763')
    band(Math.max(a,minX+8),Math.min(b,-960),x=>lo(x)+5,x=>hi(x)-5,'#8b8068')
  }
  // Later the rough footpath becomes stone landings at the lower beacon,
  // wind gate and optical court. Use a muted, broad worn strip instead
  // of a decorative paving grid; the actual moving structures render above.
  const lo=x=>-42-10*noise(x,13),hi=x=>42+11*noise(x,27)
  band(Math.max(a,-972),b,x=>lo(x)-13,x=>hi(x)+10,'#69705a')
  band(Math.max(a,-972),b,lo,hi,'#857b64')
  band(Math.max(a,775),Math.min(b,1660),x=>-width(x)+14,x=>width(x)-14,'#74776a')
  band(Math.max(a,2420),Math.min(b,3220),x=>-width(x)+9,x=>width(x)-9,'#77786c')
  band(Math.max(a,2420),Math.min(b,3220),x=>-width(x)+15,x=>width(x)-15,'#818072')
  // Fine terrain marks are in clusters according to the land, not
  // uniform diamonds. The actual path stays clear of tall obstacles.
  const onPath=(x,o)=>x<-960?Math.min(Math.abs(o-lane(x,-1)),Math.abs(o-lane(x,1)))<laneWidth(x)+3:Math.abs(o)<48
  for(let x=Math.floor((left-70)/18)*18;x<right+70;x+=18){
    if(x<minX+10||x>maxX-10)continue
    for(let row=-Math.ceil(width(x)/16);row<=Math.ceil(width(x)/16);row++){
      const r=seed(x,row,4),xx=x+Math.floor(r*14),o=row*16+Math.floor(seed(x,row,10)*12)-6,y=yAt(xx)+o
      if(xx>maxX-10||Math.abs(o)>width(xx)-12)continue
      const pathMark=onPath(xx,o),stoneCourt=(xx>775&&xx<1660)||(xx>2420&&xx<3220)
      const f=noise(xx,o)
      if(pathMark||stoneCourt){
        // Thin fractured slate fragments and worn seams are flat underfoot.
        if(r>.62&&f>-.42){
          const w=3+Math.floor(seed(xx,o,5)*13)
          poly(c,[[xx-3,y],[xx+w-1,y-2],[xx+w+2,y+1],[xx+w-4,y+4],[xx-4,y+3]],stoneCourt?'#686d65':'#756d59')
          c.fillStyle=stoneCourt?'#a19c87':'#a2977a';c.fillRect(xx-1,y-1,Math.max(2,w*.55),1)
        }
        if(stoneCourt&&r>.76){
          c.fillStyle='#656961';c.fillRect(xx,y+5,9+Math.floor(r*12),1)
        }
        continue
      }
      if(f>.04&&r>.18){
        const v=seed(xx,o,53),w=4+v*13,h=3+seed(xx,o,42)*5
        const col=f>.46?'#626f53':f>.29?'#5f6b50':'#57654b'
        poly(c,[[xx-w*.6,y+1],[xx-w*.2,y-h],[xx+w*.7,y-h*.7],[xx+w,y+1],[xx+w*.5,y+h],[xx-w*.4,y+h*.6]],col)
        for(let i=0;i<3+Math.floor(v*3);i++){
          const px=xx-Math.floor(w/2)+Math.floor(seed(xx,o,i+2)*w*1.8),py=y-3+Math.floor(seed(xx,o,i+19)*7),hh=2+Math.floor(seed(px,py,7)*5)
          c.fillStyle=i%3===0?'#8d916d':i%3===1?'#71805a':'#44573f'
          c.fillRect(px,py-hh,1,hh);c.fillRect(px+1,py-hh,2,1)
        }
      }else if(f<-.19&&r>.27){
        const w=4+Math.floor(seed(x,row,31)*13),h=2+Math.floor(r*4)
        poly(c,[[xx-w*.7,y+1],[xx+2,y-h],[xx+w,y-h/2],[xx+w-1,y+h*.7],[xx+2,y+h]],'#535e4e')
        c.fillStyle='#727c63';c.fillRect(xx+1,y-h+1,Math.max(2,w/3),1)
      }else if(r>.82){
        c.fillStyle='#96927a';c.fillRect(xx,y,3,1);c.fillStyle='#454f42';c.fillRect(xx+1,y+2,5,1)
      }
    }
  }
  for(let x=Math.floor((left-20)/11)*11;x<right+20;x+=11){
    if(x<minX+12||x>maxX-12)continue
    for(let j=-Math.ceil(width(x)/11);j<=Math.ceil(width(x)/11);j++){
      const r=seed(x,j,61),xx=x+Math.floor(r*9),o=j*11+Math.floor(seed(x,j,12)*9)
      if(Math.abs(o)>width(xx)-5||r<.38)continue
      const y=yAt(xx)+o,track=onPath(xx,o)
      c.fillStyle=track?(r>.73?'#9e927755':'#6a62513d'):(r>.73?'#8a947155':'#3b4b3b48')
      c.fillRect(xx,y,1+Math.floor(r*3),1)
    }
  }
  // Retained stone thresholds on the real stair approaches, low contrast
  // to mark the transition without suggesting another blocking gate.
  for(const [from,to] of [[-1510,-1400],[185,257],[1760,1827],[3650,3720]]){
    for(let x=from;x<to;x+=18){
      if(!visible(x,50))continue
      band(x,x+15,-49,49,'#737665',9)
      band(x,x+3,-49,49,'#a49d83',9)
      band(x+14,x+16,-49,49,'#555e53',9)
    }
  }
  // Vegetation is physically beyond the walkable verge. Scale and
  // silhouettes reflect the windy uplands: scattered bent pines and
  // low thorn, never a dense forest or fake obstacle inside the lanes.
  for(let x=Math.floor((left-220)/117)*117;x<right+220;x+=117){
    const r=seed(x,1,55)
    for(const side of [-1,1]){
      const v=seed(x,side,12)
      const xx=x+Math.round(v*53),o=side*(width(xx)+100+(side>0?81:0)+Math.round(v*93)),yy=yAt(xx)+o
      if(v>.56){
        const scale=.52+v*.16
        dot(c,xx,yy,37,12,'#23332e70')
        prop(c,imgs,'pine',xx,yy,scale)
      }else if(v>.22){
        dot(c,xx,yy,28,8,'#283b3370')
        prop(c,imgs,v>.43?'rock':v>.33?'thorn':'bush',xx,yy,.55+r*.35)
      }
      const oo=side*(width(x)+29+(side>0?24:0)),y=yAt(x)+oo
      if(r>.32&&v<.8){
        dot(c,x-15,y,18,5,'#2c382e58')
        prop(c,imgs,r>.63?'rock':'fern',x-15,y,.36+r*.24)
      }
    }
  }
  // Fixed architecture belongs to the route: the charcoal keeper's
  // shelter and signal towers sit on the inaccessible shoulders.
  for(const [x,side,key,scale] of [[-960,-1,'tower',.62],[-280,-1,'cottage',.57],[205,-1,'tower',.56],
      [675,-1,'tower',.53],[1700,-1,'tower',.58],[2366,-1,'tower',.7],[3454,-1,'tower',.72]]){
    if(!visible(x,250))continue
    const y=yAt(x)+side*(width(x)+43)
    dot(c,x,y,57,15,'#26352c82')
    prop(c,imgs,key,x,y,scale)
  }
  for(const x of [-3370,-2910,-1780,-950,-540,-280,430,710,1850,2366,3454,4010]){
    if(!visible(x,100))continue
    const y=yAt(x)-width(x)-3,g=c.createRadialGradient(x,y-18,1,x,y-18,62)
    g.addColorStop(0,'#f4b56c35');g.addColorStop(1,'#f4b56c00')
    c.fillStyle=g;c.fillRect(x-62,y-80,124,124)
    prop(c,imgs,'lamp',x,y,.50)
  }
}

// The mint is a long cutaway building, not a platform floating in darkness.
// Every room shares the playable corridor outline. Higher walls, alcoves,
// foundation blocks and stores sit beyond it; floor joints are decoration.
function paintCountingHouse(c,game,{left,top,right,bottom},imgs){
  const yAt=x=>pathY(game.data.path,x), w=x=>game.widthAt(x)
  const start=game.minX,end=game.maxX
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const knots=game.data.path.map(([x])=>x)
  const segment=(a,b,points=knots)=>[a,...points.filter(x=>x>a&&x<b),b]
  // Adjacent staggered joints cross tight turns at different x positions.
  // Follow every real path knot along both edges, avoiding triangular gaps.
  const slab=(a,b,l,r,h=0)=>{
    const xs=segment(a,b)
    return [...xs.map(x=>q(x,l,h)),...xs.slice().reverse().map(x=>q(x,r,h))]
  }
  const visible=(a,b)=>b>=left-150&&a<=right+150
  const bounds=[start,...game.data.path.map(([x])=>x),-3780,-3550,-1105,-820,-3000,-2070,-1065,-143,84,517,652,854,1260,1450,2010,end]
    .filter(x=>x>=start&&x<=end).sort((a,b)=>a-b)
  const cuts=[...new Set(bounds)]
  const edge=(x,side,extra=0,h=0)=>q(x,side*(w(x)+extra),h)
  const ledge=(a,b,side,l,r,h=0)=>{
    const xs=segment(a,b,cuts)
    return [...xs.map(x=>edge(x,side,l,h)),...xs.slice().reverse().map(x=>edge(x,side,r,h))]
  }
  const strip=(a,b,side,offset,h0,h1)=>{
    const xs=segment(a,b,cuts)
    return [...xs.map(x=>edge(x,side,offset,h0)),...xs.slice().reverse().map(x=>edge(x,side,offset,h1))]
  }
  const room=x=>x<-3000?0:x<-2070?1:x<-1065?2:x<84?3:x<1260?4:x<2010?5:6
  const stone=['#695b55','#57504e','#61564f','#6a5c55','#554950','#5c4945','#62544d']
  const trim=['#9a8067','#8e7965','#987c62','#a08a73','#887369','#a57a59','#91775f']
  // A continuous low foundation on the cutaway edge, and the north wall's
  // outer buttresses, turn the changing corridor width into a building plan.
  for(let i=0;i<cuts.length-1;i++){
    const a=cuts[i],b=cuts[i+1],r=room((a+b)/2)
    if(!visible(a,b))continue
    for(const side of [-1,1]){
      poly(c,ledge(a,b,side,0,side<0?52:34),side<0?'#3c343b':'#392e35')
      poly(c,ledge(a,b,side,34,side<0?76:58), '#302831')
      poly(c,strip(a,b,side,3,0,-15),'#493c40')
      poly(c,ledge(a,b,side,-2,8),trim[r])
      if(side<0){
        poly(c,strip(a,b,-1,12,0,47),stone[r])
        poly(c,ledge(a,b,-1,12,38,47),'#75625b')
        poly(c,strip(a,b,-1,12,42,47),'#aa8c72')
        poly(c,strip(a,b,-1,12,0,7),'#3f363d')
      }else{
        // The lower face is deliberately only a sill in this camera:
        // nothing tall hides Kael or a traversable rail from the foreground.
        poly(c,strip(a,b,1,8,0,-20),'#493943')
        poly(c,ledge(a,b,1,3,13,3),'#78635a')
      }
    }
  }
  // Clip floor texture to the exact path and preserve the true width changes.
  c.save()
  c.beginPath()
  const outline=[...cuts.map(x=>edge(x,-1,0)),...cuts.slice().reverse().map(x=>edge(x,1,0))]
  outline.forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.closePath();c.clip()
  const roomCuts=[start,-3000,-2070,-1065,84,1260,2010,end]
  for(let i=0;i<roomCuts.length-1;i++){
    const lo=roomCuts[i],hi=roomCuts[i+1],r=room((lo+hi)/2)
    if(!visible(lo,hi))continue
    const wood=r===0||r===6,step=wood?86:46,dy=wood?12:23
    const base=wood?['#625047','#69564a','#705b4b','#655348']:
      r===1?['#555053','#595152','#5b5452','#5e5654']:
      r===5?['#5b4a46','#604d46','#654e46','#5e4a47']:
      ['#625752','#665c56','#6a5e57','#645852']
    for(let o=-Math.ceil(260/dy)*dy;o<260;o+=dy){
      const row=Math.floor(o/dy),shift=(row%2?step/2:0)
      const first=Math.floor((Math.max(lo,left-150)-shift)/step)*step+shift
      // Stagger and slightly vary every joint along each row.
      const joint=x=>x+Math.round((seed(x,o,91)-.5)*(wood?22:8))
      for(let x=first;x<Math.min(hi,right+150)+step;x+=step){
        const a=Math.max(lo,joint(x)),b=Math.min(hi,joint(x+step)-1)
        if(b<=a)continue
        const t=seed(x,o,37),h=seed(x,o,15)
        poly(c,slab(a,b,o,o+dy-1),base[Math.floor(t*4)])
        poly(c,slab(a,b,o,o+1),wood?'#8e725874':'#87766b74')
        poly(c,slab(a,b,o+dy-2,o+dy-1),'#463c4270')
        if(wood){
          const z=Math.min(b,a+8+h*38)
          poly(c,slab(a,z,o+3,o+4),'#96775a66')
          poly(c,slab(Math.max(a,b-12-h*21),b,o+8,o+9),'#3e333666')
          if(b-a>18){
            for(const xx of [a+3,b-3])poly(c,slab(xx,xx+1,o+4,o+5),'#3f3338')
          }
        }else if(t>.35){
          poly(c,slab(a,Math.min(b,a+8+h*13),o+5,o+6),'#99887a55')
          if(h>.83&&b-a>14)poly(c,[q(a+3,o+11),q(a+10,o+13),q(a+6,o+17),q(a+2,o+16)],'#4a414688')
        }
      }
    }
  }
  // Worn bronze inlay along the upper hall and the lower register room.
  // The route remains a walkable surface. The rail and switch are painted
  // later using their own exact mechanical coordinates.
  for(let i=0;i<cuts.length-1;i++){
    const a=cuts[i],b=cuts[i+1],r=room((a+b)/2)
    if(!visible(a,b))continue
    if(r===0||r===6){
      for(const o of [-46,46]){
        poly(c,slab(a,b,o-1,o+2),'#947858')
        poly(c,slab(a,b,o+2,o+3),'#473b39')
      }
    }
    if(r===3&&a>=-782&&b<=-539){
      for(let x=Math.ceil(a/18)*18;x<b;x+=18){
        const z=Math.min(b,x+4)
        poly(c,slab(x,z,-w(x)+4,w(x)-4),'#3e333c')
        poly(c,slab(z,Math.min(b,z+1),-w(x)+5,w(x)-5),'#a18a72')
      }
    }
  }
  c.restore()
  // Far masonry courses and piers support the rooms. Use absolute positions
  // so cache strips meet without seams, with vertical joints staggered.
  for(let x=Math.floor((left-130)/28)*28;x<right+130;x+=28){
    if(x<start||x>end)continue
    const a=x,b=Math.min(end,x+28),r=room(x)
    poly(c,ledge(a,Math.min(b,a+1),-1,12,38,47),'#4b4048')
    if(b-a>5&&seed(x,5,17)>.4)poly(c,ledge(a+3,Math.min(b,a+12),-1,19,21,47),'#9a80706a')
    for(let h=9;h<43;h+=11){
      poly(c,strip(a,b,-1,12,h,h+1),'#473b43')
      const j=x+((h/11|0)%2?13:0)
      if(j+1<b)poly(c,strip(j,j+1,-1,12,h+1,h+10),'#453b43')
    }
    if(seed(x,7,51)>.54)poly(c,strip(a+4,Math.min(a+11,b),1,8,-5,-7),'#887063')
  }
  // Built-in account shelves, inset windows and coal stores occupy the
  // far wall only. Do not simulate blocking cover inside the playable lane.
  for(let x=Math.ceil((start+35)/112)*112;x<end-40;x+=112){
    if(!visible(x-55,x+58))continue
    const r=room(x),yy=yAt(x)-w(x)-13
    poly(c,strip(x-8,x+8,-1,11,0,53),'#50424a')
    poly(c,strip(x-9,x+9,-1,11,47,53),'#a18871')
    const next=x+36
    if(next+25>=end)continue
    const lo=next-18,hi=next+22
    if(seed(x,7,83)<.19)continue // infilled bay
    poly(c,strip(lo,hi,-1,11,10,38),'#302830')
    poly(c,strip(lo-3,hi+3,-1,11,7,11),trim[r])
    if(r===0||r===2||r===6){
      // Shelved ledgers in the tally and payroll rooms, a sealed strongbox
      // where the actual gold passes out of the transfer court.
      for(let j=0;j<5;j++){
        const z=lo+3+j*7,ht=12+Math.floor(seed(z,7,41)*11)
        poly(c,strip(z,z+5,-1,11,12,12+ht),r===2?'#a17b48':j%2?'#936f58':'#aea287')
        poly(c,strip(z+1,z+4,-1,11,17,19),'#d0b38a')
      }
    }else if(r===5){
      poly(c,strip(lo+4,hi-4,-1,11,11,20),'#785046')
      for(let j=0;j<6;j++)poly(c,strip(lo+5+j*5,lo+8+j*5,-1,11,12,14+seed(x,j,42)*7),'#ad6548')
    }else{
      for(const z of [lo+10,lo+25])poly(c,strip(z,z+3,-1,11,10,38),'#72645e')
      poly(c,strip(lo+4,hi-4,-1,11,23,25),'#65595a')
    }
    if(seed(x,7,4)>.35){
      // Warm pools stay by the far wall, never confuse an objective marker.
      const g=c.createRadialGradient(x,yy+7,4,x,yy+7,62)
      g.addColorStop(0,'#d4a06430');g.addColorStop(1,'#d4a06400')
      c.fillStyle=g;c.fillRect(x-62,yy-55,124,124)
      prop(c,imgs,'lamp',x,yy,.43)
    }
  }
  // End walls are cut low and left outside the real movement bounds.
  for(const x of [start,end]){
    if(!visible(x-20,x+20))continue
    const a=x===start?x-12:x,b=x===start?x:x+12
    poly(c,slab(a,b,-w(x)-12,w(x)+12,3),'#79665c')
    poly(c,[q(a,w(x)+12,3),q(b,w(x)+12,3),q(b,w(x)+12,-12),q(a,w(x)+12,-12)],'#44363f')
  }
}
// The fieldworks were erected across harvested strips. Churned soil,
// broken furrows and the old camp lanes continue into the surrounding
// farmland instead of ending at a floating diamond-tiled edge.
function paintCrimsonField(c,game,{left,top,right,bottom},imgs){
  const path=game.data.path,yAt=x=>pathY(path,x),w=x=>game.widthAt(x)
  const {minX,maxX}=game,clamp=v=>Math.max(0,Math.min(1,v))
  const smooth=v=>{v=clamp(v);return v*v*(3-2*v)}
  const noise=(x,o=0)=>Math.sin(x/119+o/71)*.46+Math.sin(x/53-o/41)*.3+Math.sin(x/29+o/31)*.16
  const a=Math.max(minX,left-170),b=Math.min(maxX,right+170)
  const visible=(x,r=0)=>x>left-r&&x<right+r
  const q=(x,o)=>[x,yAt(x)+o]
  // Absolute sampling and exact path knots make adjoining cached strips
  // share the same contours. No changes to the real field width or blockers.
  function band(l,r,lo,hi,color,step=18){
    if(r<=l)return
    const points=[l,r,...path.filter(([x])=>x>l&&x<r).map(([x])=>x)]
    for(let x=Math.ceil(l/step)*step;x<r;x+=step)if(x>l)points.push(x)
    points.sort((x,y)=>x-y)
    const offset=(x,o)=>typeof o==='function'?o(x):o
    poly(c,[...points.map(x=>q(x,offset(x,lo))),...points.reverse().map(x=>q(x,offset(x,hi)))],color)
  }
  c.fillStyle='#45413e';c.fillRect(left,top,right-left,bottom-top)
  const l=left-175,r=right+175
  const outer=(x,side,n)=>side*(w(x)+n+noise(x,side*173)*n*.12)
  for(const side of [-1,1]){
    band(l,r,x=>outer(x,side,80),x=>outer(x,side,350),side<0?'#6b6050':'#595044')
    band(l,r,x=>outer(x,side,30),x=>outer(x,side,90),'#534a40')
    // Parallel agricultural strips are only outside the playable rim.
    // Broken sections expose the unploughed pasture, not fake cover.
    for(let row=0;row<8;row++){
      const off=101+row*31
      for(let cell=Math.floor((left-90)/174)*174;cell<right+90;cell+=174){
        const k=seed(cell,row,67)
        if(k<.12)continue
        const x=cell+Math.floor(k*12),end=x+140+Math.floor(seed(cell,row,43)*28)
        band(x,end,u=>outer(u,side,off),u=>outer(u,side,off+8+k*5),'#4d443b',21)
        band(x+2,end-2,u=>outer(u,side,off+9+k*5),u=>outer(u,side,off+13+k*5),'#89735977',21)
      }
    }
    // The earth is worn down where the camp was laid. Sparse hedges,
    // bare trunks and old straw stacks in the fields behind the banks.
    for(let cell=Math.floor((left-150)/143)*143;cell<right+150;cell+=143){
      const k=seed(cell,side,71),x=cell+Math.round(k*45)
      if(k<.45||!visible(x,120))continue
      const o=outer(x,side,112+k*45),y=yAt(x)+o
      if(x>1560&&x<2125)continue // keep the two river channels clear
      if(k>.8){
        dot(c,x,y+2,29,8,'#332e32')
        prop(c,imgs,'stump',x,y,0.69)
        prop(c,imgs,'rock',x-27,y+15,.32)
      }else{
        const k2=seed(cell,side,31)
        for(let j=0;j<5;j++){
          const xx=x+j*6,yy=y+Math.round(seed(xx,side,72)*12)
          poly(c,[[xx,yy],[xx+4,yy-6-k2*8],[xx+13,yy-3],[xx+10,yy+2]],'#a18b5e')
        }
      }
    }
  }
  // Churned ground has a soft, irregular top surface. A low exposed rim
  // makes the actual blocked edge readable without a literal wall in the field.
  band(a,b,x=>-w(x),x=>w(x),'#695a51')
  // The same ploughed land survives under the fieldwork: diffuse islands
  // of old stubble and dark, rain-worn mud. Clip them to the ground so
  // no decoration alters how the boundary or the two lanes are read.
  c.save()
  c.beginPath()
  const outline=[a,...path.filter(([x])=>x>a&&x<b).map(([x])=>x),b]
  for(let x=Math.ceil(a/18)*18;x<b;x+=18)if(x>a)outline.push(x)
  outline.sort((x,y)=>x-y)
  ;[...outline.map(x=>q(x,-w(x))),...outline.slice().reverse().map(x=>q(x,w(x)))].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.closePath();c.clip()
  for(let cell=Math.floor((left-140)/144)*144;cell<right+140;cell+=144){
    for(const side of [-1,1]){
      const k=seed(cell,side,8)
      if(k<.24)continue
      const x=cell+Math.floor(k*42),o=side*(54+seed(cell,side,60)*Math.max(15,w(x)-95))
      const rw=29+Math.floor(k*46),rh=13+Math.floor(seed(cell,side,43)*34)
      const pts=[[-rw*.8,-rh*.4],[-rw*.4,-rh*.8],[rw*.15,-rh],[rw*.7,-rh*.62],[rw,rh*.2],[rw*.45,rh*.8],[-rw*.2,rh],[-rw,rh*.3]]
      poly(c,pts.map(([dx,dy])=>q(x+dx,o+dy)),k>.62?'#8170556d':'#50433f66')
      if(k>.62){
        // Broken lines of straw: compact loose groups, not a grid of
        // evenly scattered blades or grass fantasy particles.
        for(let j=0;j<4;j++){
          const off=o-10+j*7,xx=x-rw*.55+Math.floor(seed(cell,j,44)*18)
          const end=xx+rw*(.75+seed(cell,j,16)*.45)
          band(xx,end,off,off+1.5,'#ad95616c',16)
        }
      }else{
        poly(c,[q(x-rw*.5,o+2),q(x-rw*.12,o-3),q(x+rw*.5,o+1),q(x+rw*.15,o+7)],'#47393159')
      }
    }
  }
  c.restore()

  for(const side of [-1,1]){
    band(a,b,x=>side*w(x),x=>outer(x,side,24),side<0?'#76654e':'#483c38')
    band(a,b,x=>side*(w(x)-11-noise(x,side*71)*4),x=>side*w(x),side<0?'#877458':'#514740')
    band(a,b,x=>side*(w(x)-29-noise(x,side*61)*7),x=>side*(w(x)-11-noise(x,side*71)*4),'#75664e')
    // Eroded sections of the rim expose dirt and small stones. Geometry
    // remains purely beyond or at the real corridor boundary.
    for(let x=Math.floor((left-64)/39)*39;x<right+64;x+=39){
      const k=seed(x,side,57)
      if(x<minX||x>maxX||k<.44)continue
      const end=Math.min(maxX,x+15+Math.floor(k*24)),o=side*w(x),oo=side*w(end)
      poly(c,[q(x,o),q(x+8,o+side*13),q(end,oo+side*18),q(end,oo)],side<0?'#9e8565':'#56463e')
      poly(c,[q(x+3,o+side*5),q(x+13,o+side*9),q(end-2,oo+side*10),q(end-4,oo+side*6)],'#7e674f')
    }
  }
  for(const [x,dir] of [[minX,-1],[maxX,1]]){
    if(!visible(x,150))continue
    const yy=yAt(x),wide=w(x)
    poly(c,[[x,yy-wide],[x+dir*32,yy-wide+12],[x+dir*57,yy-wide+39],
      [x+dir*65,yy+wide-30],[x+dir*22,yy+wide+17],[x,yy+wide]],'#4c433a')
    for(let o=-wide;o<wide;o+=31){
      const z=Math.min(wide,o+29),h=6+Math.floor(seed(x,o,56)*18)
      poly(c,[[x,yy+o],[x+dir*19,yy+o-h],[x+dir*37,yy+z-h],[x,yy+z]],'#77654f')
    }
  }

  // The abandoned shelter has two real approaches; dirt traces go around
  // its footprint, meet the board span, then continue through the gate.
  // Further east the old wheel track and worn escort furrow are separate.
  const split=x=>smooth((x+3980)/260)*(1-smooth((x+3160)/205))
  const campOffset=(x,side)=>side*151*split(x)+90*smooth((x+3140)/220)*(1-smooth((x+2050)/220))
  for(const side of [-1,1]){
    const center=x=>campOffset(x,side)
    const half=x=>32-9*split(x)+noise(x,side*61)*5
    const x0=Math.max(a,minX+2),x1=Math.min(b,-1840)
    band(x0,x1,x=>center(x)-half(x)-8,x=>center(x)+half(x)+8,'#7c6854')
    band(x0,x1,x=>center(x)-half(x),x=>center(x)+half(x),'#8b725b')
    for(const track of [-1,1]){
      band(x0,x1,x=>center(x)+track*17+noise(x,track*43)*4-3,
        x=>center(x)+track*17+noise(x,track*43)*4+3,'#5c4943')
      band(x0,x1,x=>center(x)+track*17+noise(x,track*43)*4+3,
        x=>center(x)+track*17+noise(x,track*43)*4+5,'#a18565')
    }
  }
  const oldTrack=x=>106-211*smooth((x+1280)/104)
  const oldL=Math.max(a,-1900),oldR=Math.min(b,-846)
  band(oldL,oldR,x=>oldTrack(x)-26,x=>oldTrack(x)+26,'#8a745d')
  for(const sign of [-1,1])
    band(oldL,oldR,x=>oldTrack(x)+sign*16-3,x=>oldTrack(x)+sign*16+3,'#584943')
  const escort=x=>noise(x,3)*18
  band(Math.max(a,-846),Math.min(b,1630),x=>escort(x)-42,x=>escort(x)+42,'#82705a')
  band(Math.max(a,-846),Math.min(b,1630),x=>escort(x)-27,x=>escort(x)+27,'#8d785f')
  band(Math.max(a,2085),b,x=>-44-noise(x,97)*9,x=>44+noise(x,23)*11,'#89725a')
  // Trampled stubble and little wheel impressions, not raised objects.
  // The palette is quiet under the red rider warnings and golden guide.
  for(let row=-260;row<260;row+=22){
    const shift=(Math.floor(row/22)%2)*14
    for(let cell=Math.floor((left-40)/35)*35;cell<right+40;cell+=35){
      const k=seed(cell,row,52),x=cell+shift+Math.floor(k*13),o=row+Math.round(seed(cell,row,55)*15)
      if(x<minX+10||x>maxX-10||Math.abs(o)>w(x)-12||k<.31)continue
      const inCamp=x<-1840,cent=Math.min(Math.abs(o-campOffset(x,-1)),Math.abs(o-campOffset(x,1)))
      const road=inCamp?cent<32:x<-846?Math.abs(o-oldTrack(x))<26:Math.abs(o-escort(x))<38
      const col=road?'#5f4c427c':k>.75?'#ae936283':'#4c423f80'
      const len=4+Math.floor(k*13),yy=yAt(x)+o
      poly(c,[[x,yy],[x+len,yy-1],[x+len-3,yy+2],[x+2,yy+3]],col)
      if(!road&&k>.58){
        const count=2+Math.floor(k*3)
        for(let j=0;j<count;j++){
          const xx=x+j*3,cy=yy+Math.round(seed(x,j,22)*4)
          c.fillStyle=j%2?'#98805c':'#b19769';c.fillRect(xx,cy-2-Math.floor(k*4),1,2+Math.floor(k*4))
        }
      }
      if(k>.89){
        c.fillStyle='#4b3d39';c.fillRect(x+5,yy+5,4,1)
        c.fillStyle='#a58b6d';c.fillRect(x+5,yy+4,3,1)
      }
    }
  }
  // The excavation continues into the surrounding bank, behind the
  // actual redoubt ditch. Its central opening remains the single real plank.
  const ditch=REDOUBT_TRENCH
  if(ditch.right>left-80&&ditch.left<right+80){
    for(const side of [-1,1]){
      const dl=ditch.left,dr=ditch.right,off=side*(w(dl)+4),dest=off+side*86
      poly(c,[q(dl,off),q(dr,off),q(dr-8,dest),q(dl+18,dest)],'#382c32')
      poly(c,[q(dl,off),q(dl+10,off),q(dl+27,dest),q(dl+18,dest)],'#876a51')
      poly(c,[q(dr-12,off),q(dr,off),q(dr-8,dest),q(dr-22,dest)],'#6c503f')
    }
  }
  // Stone and gravel start before the ford; they give the changing
  // shoreline a naturally worn approach, not a fresh checkerboard slab.
  for(let x=Math.floor((left-40)/26)*26;x<right+40;x+=26){
    if(x<1550||x>2160)continue
    for(let o=-155;o<=155;o+=26){
      const k=seed(x,o,41)
      if(k<.39||Math.abs(o)>w(x)-10)continue
      const xx=x+Math.round(k*12),off=o+Math.round(seed(x,o,8)*12)
      poly(c,[q(xx-4,off),q(xx+1,off-2),q(xx+6,off+1),q(xx+3,off+3),q(xx-3,off+2)],k>.7?'#a49683':'#85776a')
    }
  }
  // Abandoned gear sits farther from the action than the actual colliders.
  for(const [x,side,key,scale] of [[-4410,-1,'cart',.64],[-3830,-1,'stump',.55],[-3200,1,'cart',.6],[-2290,-1,'rock',.65],[-1960,1,'standard',.5],[-490,-1,'standard',.68],[535,1,'cart',.75],[1100,-1,'stump',.7],[2240,1,'cart',.57],[2880,-1,'rock',.68]]){
    if(!visible(x,150))continue
    const y=yAt(x)+side*(w(x)+64+(side===1?45:0))
    dot(c,x,y+3,30,8,'#3b3433')
    prop(c,imgs,key,x,y,scale)
  }
}
// Ash quarter: the repair yard, dye courtyards and the old street are
// connected by actual stonework. Burnt plots and fabric workshops beyond
// the play surface give the place a city context without new collision.
function paintMenderStreet(c,game,{left,top,right,bottom},imgs){
  const path=game.data.path,yAt=x=>pathY(path,x),w=x=>game.widthAt(x)
  const {minX,maxX}=game
  const v=(x,o,h=0)=>[x,yAt(x)+o-h]
  const noise=(x,y=0)=>Math.sin(x/89+y/67)*.49+Math.sin(x/37-y/43)*.27+Math.sin(x/17+y/29)*.16
  const knots=[...path.map(([x])=>x),-6420,-6250,-4210,-3820,-3560,-3380,-1430,-1190]
  const visible=(a,b,p=120)=>b>=left-p&&a<=right+p
  function band(a,b,lo,hi,color,step=20,h=0){
    if(b<=a)return
    const xs=[a,b,...knots.filter(x=>x>a&&x<b)]
    for(let x=Math.ceil(a/step)*step;x<b;x+=step)if(x>a)xs.push(x)
    xs.sort((x,y)=>x-y)
    const u=(x,o)=>typeof o==='function'?o(x):o
    poly(c,[...xs.map(x=>v(x,u(x,lo),h)),...xs.reverse().map(x=>v(x,u(x,hi),h))],color)
  }
  const a=Math.max(minX,left-140),b=Math.min(maxX,right+140)
  const l=left-160,r=right+160
  c.fillStyle='#37343b';c.fillRect(left,top,right-left,bottom-top)
  // Wide exterior landings beneath the rows of ruined and intact shops.
  for(const side of [-1,1]){
    const rim=x=>side*w(x),outer=x=>side*(w(x)+180)
    band(l,r,rim,outer,'#453e43')
    band(l,r,x=>side*(w(x)+11),x=>side*(w(x)+38),'#514a4c')
    band(l,r,x=>side*(w(x)+39),x=>side*(w(x)+82),'#3e383e')
    for(let x=Math.floor((left-100)/115)*115;x<right+100;x+=115){
      const z=x+93+Math.round(seed(x,side,23)*17)
      if(x<minX-80||x>maxX+110)continue
      // The two outer rows are old plots, visibly separated from the
      // combat floor by the real curb. Avoid covering the bridge outflow.
      if(x<-4800&&z>-4945)continue
      band(x,z,u=>side*(w(u)+43),u=>side*(w(u)+165),'#51484a',25)
      band(x,z,u=>side*(w(u)+43),u=>side*(w(u)+49),'#72605b')
      band(x,z,u=>side*(w(u)+158),u=>side*(w(u)+166),'#332f37')
      // Burnt foundations and loose joists. Vertical faces are outside,
      // never a new object that can intercept attacks.
      if(x<-3950||seed(x,side,14)>.6){
        const o=side*(w(x)+73),oo=side*(w(z)+73),h=13+Math.floor(seed(x,side,9)*10)
        const near=o+side*47,nearZ=oo+side*47
        poly(c,[v(x,o),v(z,oo),v(z,nearZ),v(x,near)],'#2e2b33')
        poly(c,[v(x,o,h),v(z,oo,h),v(z,oo),v(x,o)],'#534447')
        poly(c,[v(x,o,h),v(z,oo,h),v(z,oo+side*7,h),v(x,o+side*7,h)],'#8a7166')
        for(let xx=x+5;xx<z-4;xx+=20){
          const j=seed(xx,side,47),off=side*(w(xx)+73)
          poly(c,[v(xx,off,h-2),v(xx+2,off,h-2),v(xx+2,off,1),v(xx,off,1)],'#382f37')
          if(j>.52){
            poly(c,[v(xx+1,off,h),v(xx+12,off+side*2,h+4),v(xx+16,off+side*9,h+3),v(xx+3,off+side*8,h)],'#806b61')
            const d=12+Math.floor(j*20)
            poly(c,[v(xx+4,off+side*12,2),v(xx+9,off+side*10,4),v(xx+22,off+side*d,4),v(xx+14,off+side*(d+3),1)],'#5e4c47')
          }
        }
      }
    }
  }
  // Far side silhouettes use existing city assets. Little low ruined plots
  // on the foreground side stay out of the way of the player's feet and HUD.
  for(let cell=Math.floor((left-180)/166)*166;cell<right+180;cell+=166){
    const t=seed(cell,10,51),x=cell+Math.floor(t*32)
    if(x<minX-35||x>maxX+45||x<-4770&&x>-5000||t<.2)continue
    const y=yAt(x)-w(x)-69
    const key=x<-3900?(t>.64?'ironhold_loft':'cottage'):x>-1330&&x<1150?(t>.68?'ironhold_toll':'cottage'):(t>.6?'tavern':'cottage')
    const scale=.45+t*.13
    dot(c,x,y+4,42,10,'#24232c')
    c.save();c.filter=x<-3900?'brightness(65%) saturate(47%)':'brightness(77%) saturate(64%)'
    prop(c,imgs,key,x,y,scale);c.restore()
    if(t>.72){
      const xx=x+55,yy=yAt(xx)-w(xx)-24
      dot(c,xx,yy+2,13,5,'#2f2a30')
      prop(c,imgs,'lamp',xx,yy,.44)
    }
  }
  // Walkable courtyard paving. The floor rectangle is clipped to the true
  // piecewise path; its grid is in world space (not warped at turning knots).
  band(a,b,x=>-w(x),x=>w(x),'#595154')
  c.save();c.beginPath()
  const xs=[a,b,...knots.filter(x=>x>a&&x<b)]
  for(let x=Math.ceil(a/18)*18;x<b;x+=18)if(x>a)xs.push(x)
  xs.sort((x,y)=>x-y)
  ;[...xs.map(x=>v(x,-w(x))),...xs.slice().reverse().map(x=>v(x,w(x)))].forEach(([x,y],i)=>i?c.lineTo(x,y):c.moveTo(x,y))
  c.closePath();c.clip()
  const center=x=>x<-3820?Math.min(154,Math.max(0,Math.min((x+5890)*.95,(-5200-x)*.8))):x<-1190?165:0
  for(let y=Math.floor(top/15)*15;y<bottom+15;y+=15){
    const shift=(Math.abs(Math.floor(y/15))%2)*14
    for(let cell=Math.floor((left-36-shift)/29)*29+shift;cell<right+35;cell+=29){
      const j=seed(cell,y,10),x=cell+Math.floor((seed(cell,y,77)-.5)*4),xx=cell+29+Math.floor((seed(cell+29,y,77)-.5)*4)-1
      const cy=y+7,xmid=(x+xx)/2,o=cy-yAt(xmid)
      if(Math.abs(o)>w(xmid)+21||xmid<minX-30||xmid>maxX+30)continue
      const burnt=xmid<-3820,dye=xmid>=-3380&&xmid<-1330,wet=xmid>=54&&xmid<=1180
      const lane=Math.abs(Math.abs(o)-center(xmid))<32
      const sweep=noise(xmid,cy)
      const colors=burnt?(lane?['#716463','#6e6360','#766764','#6c5d5b']:['#5a5154','#5d5253','#5f5557','#564c51']):
        dye?(lane?['#6e6565','#736a69','#716766','#6b6265']:['#625b60','#675e61','#685e61','#615960']):
        wet?['#586168','#5c6368','#5b6065','#606469']:
        ['#685f61','#6a6060','#665d62','#6d6463']
      const tone=colors[Math.floor(j*4)]
      // Worn individual flagstones, few angular chips, washed mortar.
      poly(c,[[x+1,y+1],[xx-2,y+1],[xx,y+4],[xx-1,y+13],[x+3,y+14],[x,y+11],[x,y+3]],tone)
      if(j>.23){
        c.fillStyle='#a5908072';c.fillRect(x+3,y+1,Math.max(3,Math.floor((xx-x)*(.32+j*.24))),1)
      }
      c.fillStyle='#39303970';c.fillRect(x+3,y+13,Math.max(1,xx-x-6),1)
      if(burnt&&!lane&&sweep>.23)c.fillStyle='#332d354b'
      else if(wet&&sweep>.22)c.fillStyle='#374c5459'
      else c.fillStyle='#4c41434d'
      if(sweep>.18)c.fillRect(x+2,y+3,Math.max(2,xx-x-5),8)
      if(j>.86){
        poly(c,[[x+5,y+6],[x+9,y+4],[x+12,y+7],[x+9,y+10],[x+5,y+9]],'#3e363e')
        c.fillStyle='#8b796d';c.fillRect(x+6,y+4,3,1)
      }
    }
  }
  // Dye and ash remain surface stains, not hazards. Their location follows
  // the actual long dye trough and repair work (never the water/fire cue).
  for(let cell=Math.floor((left-80)/53)*53;cell<right+80;cell+=53){
    const j=seed(cell,61,10)
    if(cell<-6230||cell>-1525||j<.42)continue
    const dyed=cell>=-2110&&cell<=-1560
    const o=(j>.7?1:-1)*(dyed?81+seed(cell,17,3)*33:96+seed(cell,17,3)*104)
    const x=cell+Math.floor(j*19),len=12+Math.floor(j*31),width=4+Math.floor(seed(cell,22,10)*13)
    const col=dyed?['#394f5b75','#5b3d4e76','#46635b70'][Math.floor(seed(cell,7,83)*3)]:'#39313b62'
    poly(c,[v(x-len*.55,o),v(x-8,o-width),v(x+len*.35,o-width*.8),v(x+len,o+width*.3),v(x+len*.4,o+width),v(x-4,o+width*.7)],col)
    if(j>.83)poly(c,[v(x+4,o-3),v(x+17,o-1),v(x+12,o+3),v(x+1,o+2)],'#a18d7760')
  }
  // A worn capstan foundation marks the actual wheel's swept circle,
  // and the final street steps descend toward the market. Both are floor
  // treatments only; they do not create extra blocking geometry.
  const winch=game.data.beats.find(beat=>beat.kind==='capstan')
  if(winch&&visible(winch.x-100,winch.x+100)){
    const x=winch.x,y=winch.y
    dot(c,x,y,CAPSTAN_RADIUS+13,CAPSTAN_RADIUS+13,'#51484e')
    dot(c,x,y,CAPSTAN_RADIUS+8,CAPSTAN_RADIUS+8,'#716661')
    dot(c,x,y,CAPSTAN_RADIUS-5,CAPSTAN_RADIUS-5,'#60575b')
    for(let n=0;n<19;n++){
      const angle=n*TAU/19,t=angle+.018,r=CAPSTAN_RADIUS+9,k=CAPSTAN_RADIUS-4
      poly(c,[[x+Math.cos(angle)*k,y+Math.sin(angle)*k],[x+Math.cos(angle)*r,y+Math.sin(angle)*r],
        [x+Math.cos(t)*r,y+Math.sin(t)*r],[x+Math.cos(t)*k,y+Math.sin(t)*k]],'#3b343c')
    }
    for(let n=0;n<5;n++){
      const angle=n*TAU/5+1.12,rr=46+seed(n,10,3)*17
      const xx=x+Math.cos(angle)*rr,yy=y+Math.sin(angle)*rr
      poly(c,[[xx-8,yy-2],[xx+7,yy-3],[xx+9,yy],[xx-5,yy+2]],'#423942')
    }
  }
  const stair=game.data.beats.at(-1)
  if(stair&&visible(stair.x-85,stair.x+105)){
    for(let x=stair.x-62;x<Math.min(maxX,stair.x+118);x+=18){
      const z=Math.min(maxX,x+18)
      band(x,z,-w(x)+7,w(x)-7,seed(x,5,2)>.5?'#766b66':'#6c605f',12)
      band(x,Math.min(z,x+3),-w(x)+7,w(x)-7,'#443a42',12)
      band(x+3,Math.min(z,x+5),-w(x)+7,w(x)-7,'#aa9380',12)
    }
  }
  // The old tailor's alley has a stone-lined return gutter beside the
  // shutter row; no new collider. Leave the actual cistern paths to their
  // dynamic painter, with different material at the wet intake.
  for(const side of [-1,1]){
    band(Math.max(a,-1160),Math.min(b,54),x=>side*(w(x)-22),x=>side*(w(x)-16),'#413942')
    band(Math.max(a,-1160),Math.min(b,54),x=>side*(w(x)-15),x=>side*(w(x)-13),'#978479')
  }
  c.restore()
  // Low kerb stones on the exact walkable perimeter. Individual ledge
  // segments follow pathY to prevent triangular seams at curves.
  for(const side of [-1,1]){
    band(a,b,x=>side*w(x),x=>side*(w(x)+8),side<0?'#968177':'#4d4349')
    for(let x=Math.floor((left-48)/30)*30;x<right+48;x+=30){
      if(x<minX||x>maxX)continue
      const end=Math.min(maxX,x+28),j=seed(x,side,61)
      band(x,end,u=>side*(w(u)-3),u=>side*(w(u)+5),j>.6?'#938076':'#786962',13,3)
      band(x+1,Math.min(end,x+14+j*8),u=>side*(w(u)+1),u=>side*(w(u)+3),'#ac9987',12,3)
    }
  }
  // The real rolling drain continues beyond both banks; its moving deck
  // stays in paintMenderYard. Grounded masonry and darker water are static.
  const bridge=MENDER_BRIDGE
  if(visible(bridge.left,bridge.right)){
    for(const side of [-1,1]){
      const o=side*(w(bridge.left)+4),end=o+side*151
      poly(c,[v(bridge.left,o),v(bridge.right,o),v(bridge.right-11,end),v(bridge.left+9,end)],'#252a32')
      poly(c,[v(bridge.left,o),v(bridge.left+9,o),v(bridge.left+18,end),v(bridge.left+9,end)],'#756860')
      poly(c,[v(bridge.right-9,o),v(bridge.right,o),v(bridge.right-11,end),v(bridge.right-21,end)],'#5d5355')
      for(let off=o+side*10;side*(end-off)>10;off+=side*17){
        const x=bridge.left+22+seed(off,3,2)*24
        poly(c,[v(x,off),v(x+27,off-2),v(x+28,off),v(x-4,off+2)],'#465c5c')
      }
    }
  }
  for(const x of [minX,maxX]){
    if(!visible(x,x,80))continue
    const dir=x===minX?-1:1,wide=w(x),yy=yAt(x)
    poly(c,[[x,yy-wide],[x+dir*17,yy-wide],[x+dir*17,yy+wide],[x,yy+wide]],'#77655f')
    for(let o=-wide;o<wide;o+=20){
      const z=Math.min(wide,o+18)
      poly(c,[[x,yy+o],[x+dir*13,yy+o+1],[x+dir*13,yy+z],[x,yy+z]],seed(x,o,5)>.5?'#8b7970':'#66575b')
    }
  }
}
function paintGround(c, game, bounds, imgs) {
  const { left, top, right, bottom } = bounds
  const [edge, ground, trail, alternate, lamp, props] = PALETTES[game.data.style]
  const salt = game.chapter + (game.memory ? 19 : 0)
  const path = game.data.path
  c.fillStyle = edge
  c.fillRect(left, top, right - left, bottom - top)
  if(game.chapter===9&&!game.memory){
    // Beyond the walkable yard, the settlement sits on banks rising into
    // the northern hills. A dark snow shelf grounds the trees and houses;
    // the lighter player surface retains its distinct bounded edge.
    for(let x=-4370;x<-1470;x+=23){
      if(x<left-46||x>right+46)continue
      const e=Math.min(-1470,x+23)
      for(const side of [-1,1]){
        const foot=(u)=>pathY(path,u)+side*(granaryWidth(u)-4)
        const lip=(u)=>pathY(path,u)+side*(granaryWidth(u)+37+Math.sin(u/75)*12)
        const ridge=(u)=>pathY(path,u)+side*(granaryWidth(u)+135+Math.sin(u/88)*39+Math.sin(u/35)*7)
        poly(c,[[x,pathY(path,x)],[e,pathY(path,e)],[e,foot(e)],[x,foot(x)]],'#9dabb0')
        poly(c,[[x,foot(x)],[e,foot(e)],[e,ridge(e)],[x,ridge(x)]],side<0?'#798990':'#6e818b')
        poly(c,[[x,foot(x)],[e,foot(e)],[e,lip(e)],[x,lip(x)]],side<0?'#8d9fa5':'#81959e')
        // Irregular crest catches a thin strip of colder diffuse light.
        poly(c,[[x,ridge(x)],[e,ridge(e)],[e,ridge(e)-side*9],[x,ridge(x)-side*7]],'#a0afb5')
      }
    }
  }
  if(game.chapter===4&&!game.memory&&game.data.layout===2){paintRoyalShip(c,game,bounds,imgs);return}
  if(game.chapter===10&&!game.memory){paintMenderStreet(c,game,bounds,imgs);paintMenderYard(c,game,bounds,'static');paintTextileQuarter(c,game,bounds,imgs,'blocks');return}
  if(game.chapter===8&&!game.memory){paintCrimsonField(c,game,bounds,imgs);paintFieldRedoubt(c,game,bounds,imgs,'static');return}
  if(game.chapter===7&&!game.memory){paintCountingHouse(c,game,bounds,imgs);paintMintTransfer(c,game,bounds,imgs,'static');return}
  if(game.chapter===5&&!game.memory){paintBeaconHills(c,game,bounds,imgs);paintTwinWatch(c,game,bounds,'static',0);return}
  const xx0 = Math.floor(left / 46) * 46 - 46
  const yy0 = Math.floor(top / 12) * 12 - 24
  for (let y = yy0; y < bottom + 24; y += 12) {
    const off = Math.abs(Math.round(y / 12)) % 2 ? 23 : 0
    for (let x0 = xx0; x0 < right + 46; x0 += 46) {
      const x = x0 + off
      const dy = y - pathY(path, x)
      if (x < game.minX - 22 || x > game.maxX + 22 || Math.abs(dy) > (game.widthAt?.(x)??game.width) + 13) {
        if (seed(x, y, salt) > 0.82) {
          c.fillStyle = ground
          c.fillRect(x - 13, y, 8 + Math.round(seed(x, y, 3) * 15), 1)
        }
        continue
      }
      const r = seed(x, y, salt)
      const inside = internalShip(game, x)
      const arcade=game.chapter===11&&!game.memory&&x>=-4550&&x<=-1831
      const winterYard=game.chapter===9&&!game.memory&&x>=-4370&&x<=-1470
      const ruinedCity=game.chapter===12&&!game.memory&&x>=-3730&&x<=-820
      // Broad drifts follow the wind, not the diamond tiling. The wheel-rutted
      // road is packed and dirty; the smooth blue loading ice is painted separately.
      const drift=Math.sin(x/109+y/43)*.55+Math.sin(x/59-y/73)*.3
      const packed=Math.abs(dy)<39+Math.sin(x/91)*13
      poly(
        c,
        [
          [x - 23, y],
          [x, y - 12],
          [x + 23, y],
          [x, y + 12],
        ],
        ruinedCity
          ? (Math.abs(dy)<62 ? ['#625e62','#5b595f','#655f63','#605c61'][Math.floor(r*4)] : ['#48454d','#4b4950','#514e54','#4e4a50'][Math.floor(r*4)])
          : winterYard
          ? (packed ? (drift>.22?'#929c9d':'#879496') : (drift>.36?'#b2c0c3':drift>-.20?'#a7b6bb':'#98a9af'))
          : arcade
          ? (Math.abs(dy)<47 ? ['#645b53','#605952','#6b6056','#5a5553'][Math.floor(r*4)] : ['#4a464b','#514b4b','#56504d','#48444b'][Math.floor(r*4)])
          : inside
          ? r < 0.34
            ? '#382d3b'
            : '#4b3d4b'
          : Math.abs(dy) < 47 + r * 10
            ? r < 0.17
              ? alternate
              : trail
            : r < 0.35
              ? alternate
              : ground,
      )
      if(ruinedCity){
        // Worn paving, washed mortar and a few broken corners in the old
        // central avenue. Avoid rubble that visually promises a new collider.
        c.fillStyle='#77707577';c.fillRect(x-9,y-2,5+Math.floor(r*10),1)
        if(r>.85&&Math.sin(x/91+y/55)+Math.sin(x/132-y/37)>.1){
          poly(c,[[x-9,y+4],[x-5,y+1],[x-1,y+4],[x+6,y+3],[x+2,y+7],[x-6,y+7]],'#35333d')
          c.fillStyle='#8a7770';c.fillRect(x-5,y+1,4,1)
        }
        if(Math.abs(Math.abs(dy)-65)<9){
          c.fillStyle='#81756f';c.fillRect(x-9,y,17,2)
          c.fillStyle='#39363f';c.fillRect(x-7,y+2,13,1)
        }
        continue
      }
      if(winterYard){
        // Sparse horizontal wind scallops and exposed grit, never a tile outline.
        if(r>.42){
          c.fillStyle=packed?'#748387':'#c2cdd0'
          c.fillRect(x-12,y-1,5+Math.floor(r*10),1)
          c.fillRect(x-5,y-2,4+Math.floor(r*4),1)
        }
        if(packed&&Math.abs(Math.abs(dy)-21)<10){
          c.fillStyle='#65777c88'
          c.fillRect(x-16,y+1,30,2)
          c.fillStyle='#bbc5c3';c.fillRect(x-12,y+3,17,1)
        }
        continue
      }
      c.fillStyle = edge
      c.fillRect(x - 6, y + 5, Math.floor(r * 13 + 2), 1)
      if (r > 0.63) c.fillRect(x + 7, y - 4, 6, 1)
      if(arcade){
        const j=Math.floor(seed(x,y,47)*9)
        c.fillStyle='#77706855'
        c.fillRect(x-10+j,y-3,4+Math.floor(r*8),1)
        if(r>.68)c.fillRect(x-4,y-7,5,1)
        c.fillStyle='#29283355'
        c.fillRect(x+3+j,y+2,3,1)
      }
    }
  }
  if (game.data.style === 'ship') {
    // The playable surface is the ship's own midship deck, not a chain of little ships.
    for (
      let x = game.minX + 4 + Math.max(0, Math.floor((left - game.minX - 4) / 23)) * 23;
      x < Math.min(right + 46, game.maxX);
      x += 23
    ) {
      const y = pathY(path, x)
      const toY = pathY(path, x + 23)
      for (const sign of [-1, 1]) {
        const rail = sign * (game.width + 1)
        poly(
          c,
          [
            [x, y + rail],
            [x + 23, toY + rail],
            [x + 23, toY + rail + 13],
            [x, y + rail + 13],
          ],
          sign < 0 ? '#513f33' : '#422e2d',
        )
        poly(
          c,
          [
            [x, y + rail - 2],
            [x + 23, toY + rail - 2],
            [x + 23, toY + rail + 2],
            [x, y + rail + 2],
          ],
          '#aa8256',
        )
      }
    }
    for (
      let x = game.minX + 10 + Math.max(0, Math.floor((left - game.minX - 10) / 31)) * 31;
      x < Math.min(right + 30, game.maxX);
      x += 31
    ) {
      const y = pathY(path, x)
      for (const dir of [-1, 1]) {
        if (internalShip(game, x)) {
          if (Math.abs(Math.round((x - game.minX) / 31)) % 3 === 0) {
            const yy = y + dir * (game.width - 8)
            c.fillStyle = '#281f2b'
            c.fillRect(x - 5, yy - 52, 12, 54)
            c.fillStyle = '#67525c'
            c.fillRect(x - 5, yy - 53, 4, 50)
          }
          continue
        }
        c.fillStyle = '#2a252b'
        c.fillRect(x, y + dir * 92 - 13, 4, 14)
        c.fillStyle = '#9c8056'
        c.fillRect(x - 2, y + dir * 92 - 13, 8, 3)
      }
    }
  }
  for (let i = 0; i < path.length; i++) {
    const [x, y] = path[i]
    if (x < left - 260 || x > right + 260) continue
    if(game.chapter===11&&!game.memory&&x>=-4550&&x<=-1831)continue
    if(game.chapter===6&&!game.memory&&x>=-4380&&x<=-1760)continue
    if(game.chapter===9&&!game.memory&&x>=-4370&&x<=-1470)continue
    if(game.chapter===12&&!game.memory&&x>=-3730&&x<=-820)continue
    const side = i % 3 === 1 ? 1 : -1
    const wide=game.widthAt?.(x)??game.width
    const fy = y + side * (game.data.style === 'ship' && i > 0 ? wide - 19 : wide + 12)
    const ship = game.data.style === 'ship'
    if (ship && !game.memory && i === 12) continue // leave the moving loads readable
    // Keep the inner winch readable: the usual tower roof covers both the gate and the feet of its defenders.
    const innerWinch = game.data.style === 'gate' && !game.memory && i === 1
    const millGate = game.chapter === 9 && !game.memory && i === 1
    const guardPass = game.chapter === 12 && !game.memory && [2,3].includes(i)
    const large = guardPass ? 'barrel' : millGate ? 'rock' : innerWinch ? 'barrel' : ship && i === 0 ? 'ironhold_boat' : ship ? props[i % 3] : props[i % props.length]
    const leeWall = game.data.style === 'beacon' && !game.memory && i === 2
    const minor = guardPass ? 'rock' : millGate ? 'lamp' : leeWall ? 'rock' : ship ? props[(i + 1) % 2] : props[(i + 2) % props.length]
    const scale = large === 'ironhold_boat' ? 0.5 : 0.55 + seed(i, i, salt) * 0.22
    dot(c, x + 19, fy, 43, 10, '#12131b62')
    prop(c, imgs, large, x - 13, fy, scale)
    prop(c, imgs, minor, x + 67, y - side * (wide + (ship ? -24 : 20)), 0.39)
    if (i === 0 || i === path.length - 1 || i % 3 === 1) {
      const lx = x + 46,
        ly = y + side * (wide - 11)
      const g = c.createRadialGradient(lx, ly - 18, 1, lx, ly - 18, 74)
      g.addColorStop(0, lamp + '60')
      g.addColorStop(1, lamp + '00')
      c.fillStyle = g
      c.fillRect(lx - 74, ly - 92, 148, 148)
      prop(c, imgs, 'lamp', lx, ly, 0.55)
    }
  }
  if(game.chapter===12&&!game.memory){paintPublicApproach(c,game,bounds,'static',imgs);paintMusterYard(c,game,bounds)}
  if(game.chapter===6&&!game.memory)paintOuterNave(c,game,bounds,'static',imgs)
  if(game.chapter===11&&!game.memory)paintClothArcade(c,game,bounds,imgs,'static')
  if(game.chapter===9&&!game.memory)paintGranaryYard(c,game,bounds,imgs,'static')
}
// The worn parade markings are set into rain-dark paving, not HUD rings.
// Both chipped stone rank markers occupy precisely their collision footprint.
function paintMusterYard(c,game,{left,right}){
  if(right<1320||left>1750)return
  const yAt=x=>pathY(game.data.path,x)
  // Set the drill lanes into the same diamond paving grid as the street.
  // The broken boundary and two scored ranks are deliberately low contrast.
  const begin=Math.max(Math.floor(1310/46)*46,Math.floor(left/46)*46-46)
  const south=yAt(1320)+90,north=yAt(1750)-90
  for(let y=Math.floor(north/12)*12;y<south+24;y+=12){
    const off=Math.abs(Math.round(y/12))%2?23:0
    for(let x0=begin;x0<Math.min(1758,right+46);x0+=46){
      const x=x0+off,dy=y-yAt(x),r=seed(x,y,12)
      if(x<1320||x>1750||Math.abs(dy)>83+(r>.87?12:0))continue
      poly(c,[[x-23,y],[x,y-12],[x+23,y],[x,y+12]],r>.7?'#60616a':r>.3?'#545761':'#50535b')
      c.fillStyle=r>.6?'#71727a':'#454954'
      c.fillRect(x-7,y-2,10+Math.floor(r*6),1)
      if(Math.abs(Math.abs(dy)-56)<8&&r>.27){
        c.fillStyle='#827d70';c.fillRect(x-8,y-1,12+Math.floor(r*10),2)
      }
    }
  }
  for(const p of MUSTER_PIERS){
    const x=p.x-p.w/2,y=yAt(p.x)+p.offset-p.h/2
    if(x>right+35||x+p.w<left-35)continue
    c.fillStyle='#333b45';c.fillRect(x,y,p.w,p.h)
    c.fillStyle='#676d76';c.fillRect(x+2,y,p.w-4,p.h-10)
    c.fillStyle='#94949a';c.fillRect(x+3,y+2,p.w-7,4)
    c.fillStyle='#454954';c.fillRect(x+2,y+p.h-9,p.w-4,7)
    for(let j=8;j<p.w-5;j+=13){
      c.fillStyle='#444a54';c.fillRect(x+j,y+4,2,p.h-13)
    }
    c.fillStyle='#a9a39a';c.fillRect(x+5,y+5,13,2)
    c.fillStyle='#313843';c.fillRect(x+p.w-9,y,7,6)
  }
}
// The ruined city is rendered as cut-away masonry. Upper wall fragments
// stay within their collision footprint so narrow lanes remain readable.
// Choir stalls are carved dark oak with a pale limestone border.
// The moveable leaf is painted from the same hinge coordinates as collision.
function paintOuterNave(c,game,bounds,layer,imgs){
  const {left,right}=bounds,state=game.naveState,yAt=x=>pathY(game.data.path,x)
  if(left>-1730||right<-4380)return
  const visible=(a,b)=>a<right+65&&b>left-65
  const rect=(x,o,w,h,color)=>{c.fillStyle=color;c.fillRect(x,yAt(x)+o,w,h)}
  const g=NAVE_POSTERN,h=NAVE_PIVOT
  if(layer==='static'){
    // The cloister is cut away at its exterior wall rather than floating
    // in a void. A low stone sill follows the real walkable boundary;
    // its tall north wall belongs entirely outside that boundary.
    const point=(x,o,height=0)=>[x,yAt(x)+o-height]
    const surface=(a,z,lo,hi,height,color)=>poly(c,[
      point(a,lo,height),point(z,lo,height),point(z,hi,height),point(a,hi,height)
    ],color)
    const front=(a,z,o,low,high,color)=>poly(c,[
      point(a,o,high),point(z,o,high),point(z,o,low),point(a,o,low)
    ],color)
    const plinth=(a,z,lo,hi,height,top,side)=>{
      surface(a,z,lo,hi,0,'#1b1a26')
      front(a,z,hi,0,height,side)
      surface(a,z,lo,hi,height,top)
    }
    for(let a=-4380;a<-1760;a+=22){
      const z=Math.min(a+22,-1760)
      if(!visible(a,z))continue
      const w=Math.max(naveWidth(a),naveWidth(z))+12
      surface(a,z,-w-44,-w,0,'#292a36')
      surface(a,z,w,w+36,0,'#252530')
      surface(a,z,-w-8,-w,4,'#64616e')
      surface(a,z,w,w+8,4,'#5e5965')
      front(a,z,-w,0,4,'#32313c')
      surface(a+2,z-2,w+8,w+25,0,seed(a,5,64)>.55?'#373744':'#2b2a37')
    }
    // A row of actual lancet recesses, ribs and buttresses gives the
    // abbey a vertical rhythm absent from the open battlefields. No
    // window is an interactable or a new passage.
    for(let a=-4280;a<-1840;a+=152){
      const z=Math.min(-1760,a+150)
      if(!visible(a,z))continue
      const o=-Math.max(naveWidth(a),naveWidth(z))-19
      const high=87+Math.floor(seed(a,7,13)*11)
      front(a,z,o,2,high,'#464753')
      surface(a,z,o-12,o,high,'#787783')
      for(let row=0;row<high-4;row+=11){
        for(let x=a+(row%22?12:0);x<z-2;x+=24){
          const e=Math.min(z,x+22),r=seed(x,row,81)
          front(x,e,o,row+1,Math.min(high-2,row+10),r>.72?'#595867':r>.3?'#484956':'#3b3c49')
          if(r>.64)front(x+2,Math.min(e,x+9),o,row+8,row+9,'#72717d')
        }
      }
      // Long narrow stained stone/glass recess, lit from outside only.
      const mid=Math.round((a+z)/2),q=(x,height)=>point(x,o,height)
      const windowIndex=Math.round((a+4280)/152)
      if(windowIndex%5===2){
        // A filled-in bay bears the same stonework as the adjacent walls.
        poly(c,[q(mid-24,18),q(mid-24,57),q(mid,high-8),q(mid+24,57),q(mid+24,18)],'#686775')
        for(let k=21;k<high-18;k+=9){
          const half=Math.min(18,Math.round((high-10-k)*.67))
          if(half>2){front(mid-half,mid+half,o,k,k+7,'#51515e');front(mid-half+3,mid+half-3,o,k+6,k+7,'#74717e')}
        }
      }else{
        // Cold glass projects a faint oblique footprint across the aisle.
        // Its desaturated blue is unlike the warm, movable quest lamp.
        const width=Math.min(naveWidth(mid),naveWidth(mid+65))
        const cast=(x,off)=>point(x,off)
        const near=-width+6,far=Math.min(-39,near+106)
        poly(c,[cast(mid-18,near),cast(mid+18,near),cast(mid+82,far),cast(mid+50,far),cast(mid+33,far-15)],'#93a9c126')
        poly(c,[cast(mid-3,near),cast(mid+2,near),cast(mid+66,far),cast(mid+61,far)],'#1b253749')
        poly(c,[cast(mid+7,near+39),cast(mid+45,near+39),cast(mid+51,near+42),cast(mid+12,near+42)],'#17213335')
      poly(c,[q(mid-24,18),q(mid-24,57),q(mid,high-8),q(mid+24,57),q(mid+24,18)],'#81808a')
      poly(c,[q(mid-19,21),q(mid-19,55),q(mid,high-14),q(mid+19,55),q(mid+19,21)],'#232638')
      poly(c,[q(mid-15,25),q(mid-15,54),q(mid-3,high-23),q(mid-3,25)],'#5c7583')
      poly(c,[q(mid+3,25),q(mid+3,high-23),q(mid+15,54),q(mid+15,25)],'#58647f')
      for(let k=30;k<high-19;k+=11)front(mid-15,mid+15,o,k,k+2,'#343849')
      front(mid-20,mid+20,o,15,20,'#85808a')
      }
      for(const x of [a,z-9]){
        front(x,x+8,o,0,high+4,'#89838b')
        front(x+5,x+9,o,0,high+4,'#454552')
        surface(x-2,x+10,o-14,o,high+4,'#918994')
      }
      // The low side only: no tall foreground wall occludes the player.
      const so=Math.max(naveWidth(a),naveWidth(z))+19
      plinth(a,z,so,so+22,13,'#615e69','#393743')
      for(let x=a+5;x<z-4;x+=21)surface(x,x+2,so,so+22,13,'#3b3946')
    }
    // Worn inlaid marble, not the same carpet or diamonds as the market.
    for(let x=-4360;x<-1760;x+=38){
      if(!visible(x,x+38)||Math.abs(x-h.x)<24||Math.abs(x-g.x)<24)continue
      const z=x+38,r=seed(x,0,6)
      surface(x,z,-26,26,0,r>.68?'#57505b':'#4c4653')
      surface(x,z,-26,-22,0,'#938783')
      surface(x,z,22,26,0,'#938783')
      surface(x,z,-22,-20,0,'#383440')
      surface(x,z,20,22,0,'#383440')
      poly(c,[point(x+19,-16),point(z-3,0),point(x+19,16),point(x+3,0)],'#665963')
      poly(c,[point(x+19,-9),point(z-10,0),point(x+19,9),point(x+10,0)],r>.75?'#94857c':'#82716e')
      if(r>.4)surface(x+3,x+12,-8,-7,0,'#aa9c82')
      surface(z-1,z,-20,20,0,'#393543')
    }
    for(const b of NAVE_BLOCKS){
      if(!visible(b.x0,b.x1))continue
      const {x0:a,x1:z,o0:lo,o1:hi}=b,w=z-a,d=hi-lo
      surface(a+3,z+3,lo+5,hi+5,0,'#1b1a26')
      if(b.kind==='pillar'){
        // The wide solid foot is unmistakable; a broken cluster of
        // columns rises from it, with actual mouldings and chipped stone.
        plinth(a,z,lo,hi,11,'#817b85','#403d49')
        plinth(a+6,z-6,lo+6,hi-6,22,'#a19a9e','#57545e')
        plinth(a+13,z-13,lo+11,hi-11,32,'#777580','#4f4f5c')
        const mid=(a+z)/2,center=lo+d*.51
        for(const [x,radius,high] of [[mid-19,16,66],[mid+15,20,78]]){
          const yy=yAt(x)+center
          if(imgs?.pillar&&radius===20){
            const art=imgs.pillar,scale=Math.min(.76,(w-24)/art.width)
            const sw=Math.round(art.width*scale),sh=Math.round(art.height*scale)
            c.drawImage(art,Math.round(x-sw/2),Math.round(yy-28-sh),sw,sh)
            continue
          }
          dot(c,x,yy-32,radius+5,10,'#88828d','#494752')
          c.fillStyle='#5d5e6d';c.fillRect(x-radius,yy-high,radius*2,high-32)
          c.fillStyle='#aaa3a7';c.fillRect(x-radius+3,yy-high+3,5,high-36)
          c.fillStyle='#383b49';c.fillRect(x+radius-6,yy-high,6,high-32)
          for(let k=37;k<high-8;k+=13){
            c.fillStyle='#414251';c.fillRect(x-radius,yy-k,radius*2,2)
          }
          poly(c,[[x-radius,yy-high],[x-5,yy-high-4],[x+radius,yy-high+1],[x+radius-4,yy-high+8],[x-radius+3,yy-high+8]],'#b2a8ab')
          c.fillStyle='#5b5562';c.fillRect(x-3,yy-high+1,9,3)
        }
      }else{
        // Real oak choir furniture: base matches the entire collision
        // rectangle, then carved backrests, seat boards and arm supports.
        plinth(a,z,lo,hi,8,'#6d5148','#372a34')
        for(let x=a+4;x<z-4;x+=8){
          surface(x,Math.min(z-3,x+6),lo+3,hi-3,8,seed(x,lo,12)>.5?'#795b4f':'#62463e')
        }
        const back=lo+9,seat=lo+d*.63
        front(a+3,z-3,back,8,49,'#5c443e')
        front(a+3,z-3,back,45,49,'#ad8b6c')
        for(let x=a+5;x<z-13;x+=23){
          const e=Math.min(z-6,x+19),mid=(x+e)/2
          const q=(px,height)=>point(px,back,height)
          poly(c,[q(x,15),q(x,32),q(mid,42),q(e,32),q(e,15)],'#322934')
          poly(c,[q(x+3,18),q(x+3,30),q(mid,38),q(e-3,30),q(e-3,18)],'#7f5d4e')
          front(x+4,e-4,back,17,20,'#b28b68')
          plinth(x,e,back+2,seat,17,'#9b765d','#5b403b')
          for(let o=back+5;o<seat-2;o+=7)surface(x+1,e-1,o,o+1,17,'#614740')
          plinth(x-2,x+1,back+2,hi-3,27,'#a68a6d','#61483e')
          plinth(e-1,e+2,back+2,hi-3,27,'#8e7059','#523a38')
        }
        surface(a+3,z-3,hi-10,hi-5,8,'#a08068')
        for(let x=a+7;x<z-5;x+=17)surface(x,x+4,hi-9,hi-5,8,'#44343a')
        front(a,z,hi,0,8,'#332a33')
      }
    }
    if(visible(h.x-210,h.x+32)){
      const half=naveWidth(h.x)+5
      for(const [lo,hi] of [[-half,-76],[76,half]]){
        rect(h.x-12,lo,24,hi-lo,'#615d69')
        for(let o=lo;o<hi-6;o+=13)rect(h.x-12,o,24,3,'#34303e')
      }
      // Small bronze stops on the floor describe the handle path without HUD clutter.
      for(let t=0;t<=1.001;t+=.125){
        const q=naveGrip(t,yAt)
        dot(c,q.x,q.y,5,3,t>.99?'#cfb47b':'#796b5c')
      }
      rect(h.x-168,h.offset-13,168,26,'#4a444b')
      rect(h.x-168,h.offset-13,168,3,'#9d8b73')
    }
    if(visible(g.x-32,g.x+32)){
      const half=naveWidth(g.x)+5
      // The smaller lay passage is permanently accessible; the central
      // grille is barred until approached from the other side.
      for(let o=-half;o<half;o+=8)if(Math.abs(o-g.side)>=g.opening&&Math.abs(o)>=g.main){
        rect(g.x-g.half,o,g.half*2,8,'#67616a')
        rect(g.x-g.half,o,g.half*2,2,'#9c9491')
      }
      for(const o of [-g.main-8,g.main,g.side-g.opening-8,g.side+g.opening])rect(g.x-20,o,40,8,'#aaa095')
    }
    return
  }
  if(visible(h.x-210,h.x+32)){
    const q=naveLeaf(state.turn),x=h.x,y=yAt(x)+h.offset,dx=q.x-x,dy=q.offset-h.offset,
      len=Math.hypot(dx,dy),nx=-dy/len,ny=dx/len
    const face=(height,wide)=>[[x+nx*wide,y+ny*wide-height],[x+dx+nx*wide,y+dy+ny*wide-height],[x+dx-nx*wide,y+dy-ny*wide-height],[x-nx*wide,y-ny*wide-height]]
    poly(c,face(0,h.half),'#25222d')
    // The broad foot remains aligned with the blocking leaf. Posts,
    // open tracery and brass rail are attached to the moving geometry.
    const leaf=(f,offset,height)=>[x+dx*f+nx*offset,y+dy*f+ny*offset-height]
    poly(c,[leaf(0,-h.half,5),leaf(1,-h.half,5),leaf(1,h.half,5),leaf(0,h.half,5)],'#75574c')
    poly(c,[leaf(0,-4,38),leaf(1,-4,38),leaf(1,4,38),leaf(0,4,38)],'#b0906c')
    for(let i=0;i<10;i++){
      const f=i/10,k=(i+1)/10,m=(f+k)/2
      poly(c,[leaf(f,-4,5),leaf(k,-4,5),leaf(k,-4,10),leaf(f,-4,10)],'#8b6a53')
      poly(c,[leaf(f,-3,9),leaf(f+.019,-3,9),leaf(f+.019,-3,35),leaf(f,-3,35)],'#b29677')
      poly(c,[leaf(f,-3,22),leaf(m,-3,32),leaf(k,-3,22),leaf(k,-3,25),leaf(m,-3,35),leaf(f,-3,25)],'#937254')
      poly(c,[leaf(f,-3,33),leaf(k,-3,33),leaf(k,-3,36),leaf(f,-3,36)],'#6d5047')
    }
    for(const f of [0,1]){
      poly(c,[leaf(f,-h.half,5),leaf(f,h.half,5),leaf(f,h.half,41),leaf(f,-h.half,41)],'#a68b70')
    }
    dot(c,x,y,12,7,'#b5a18c','#37313c')
    if(state.phase===NAVE_PIVOT_PHASE){
      const grip=naveGrip(state.turn,yAt)
      dot(c,grip.x,grip.y,9,5,game.naveEngaged?'#f3d39d':'#c2a374','#43323b')
      poly(c,[[x+dx,y+dy-8],[grip.x,grip.y-5],[grip.x,grip.y+1],[x+dx,y+dy-2]],'#c8a476')
    }
  }
  if(visible(g.x-60,g.x+60)){
    if(state.phase<9){
      for(let o=-g.main+3;o<g.main;o+=9)rect(g.x-8,o,16,4,'#91816f')
      rect(g.x-9,-g.main,18,g.main*2,'#664e3d55')
      rect(g.x-12,-3,24,6,'#ba936e')
    }else rect(g.x-14,-g.main-7,55,6,'#957a5e')
    rect(g.x+27,-5,9,10,state.phase<9?'#c7a57a':'#65917f')
  }
}
function paintPublicApproach(c,game,bounds,layer,imgs){
  const {left,right}=bounds, yAt=x=>pathY(game.data.path,x), phase=game.approachPhase
  if(left>-760||right<-3730)return
  const visible=(a,b,pad=80)=>a<right+pad&&b>left-pad
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const rect=(x,o,w,h,color)=>{c.fillStyle=color;c.fillRect(x,yAt(x)+o,w,h)}
  const slab=(a,b,lo,hi,h,top,front,side='#3d343b')=>{
    poly(c,[q(a,lo,h),q(a,hi,h),q(a,hi),q(a,lo)],side)
    poly(c,[q(a,hi,h),q(b,hi,h),q(b,hi),q(a,hi)],front)
    poly(c,[q(a,lo,h),q(b,lo,h),q(b,hi,h),q(a,hi,h)],top)
  }
  const drain=PUBLIC_DRAIN,g=PUBLIC_POSTERN
  // Ash-dark stone, not pristine bricks. Each block has a raised edge,
  // an irregular width and a shadowed front; keep the whole footprint solid.
  const rubble=(x,o,w,d,h,r)=>{
    const tones=['#68616a','#71676a','#7b6d69','#5b545a'],top=tones[Math.floor(r*4)]
    poly(c,[q(x,o+3),q(x+w,o+5),q(x+w-3,o+d+4),q(x+3,o+d+3)],'#282832')
    poly(c,[q(x,o+d,h),q(x+w-3,o+d,h-2),q(x+w-3,o+d),q(x+2,o+d)],'#48424b')
    poly(c,[q(x+w,o+2,h-2),q(x+w-3,o+d,h-2),q(x+w-3,o+d),q(x+w,o+2)],'#393741')
    poly(c,[q(x,o+2,h),q(x+w-5,o,h+2),q(x+w,o+2,h-2),q(x+w-3,o+d,h-2),q(x+2,o+d,h)],top)
    poly(c,[q(x+2,o+2,h+1),q(x+w-6,o+1,h+2),q(x+w-7,o+3,h+2),q(x+3,o+4,h+1)],'#9c8980')
  }
  if(layer==='static'){
    // The paved avenue runs between continuous street verges. Beyond
    // the actual movement bounds the former building plots merge into
    // low debris beds and the occasional standing house.
    for(let x=-3730;x<-820;x+=23){
      if(!visible(x,x+23,40))continue
      const e=Math.min(-820,x+23)
      for(const side of [-1,1]){
        const edge=u=>side*(publicWidth(u)+8)
        const outer=u=>side*(publicWidth(u)+108+Math.sin(u/91)*19+Math.sin(u/38)*7)
        poly(c,[q(x,edge(x)),q(e,edge(e)),q(e,outer(e)),q(x,outer(x))],'#393740')
        poly(c,[q(x,edge(x)),q(e,edge(e)),q(e,edge(e)+side*7),q(x,edge(x)+side*7)],'#6e625e')
        // Faint seams from former yards, not abrupt floating islands.
        const o=edge(x)+side*(21+Math.floor(seed(x,side,8)*49))
        if(seed(x,side,5)>.66){
          poly(c,[q(x,o),q(e-1,o+side*3),q(e-4,o+side*8),q(x+4,o+side*6)],'#524b51')
        }
      }
    }
    for(let x=-3660;x<-870;x+=143){
      if(!visible(x-80,x+145,130))continue
      const r=seed(x,5,1)
      for(const side of [-1,1]){
        const w=publicWidth(x),o=side*(w+38)
        if(seed(x,side,21)>.46){
          const n=3+Math.floor(seed(x,side,7)*3)
          for(let i=0;i<n;i++){
            const u=x-43+i*17
            rubble(u,o+Math.floor(seed(u,side,11)*7),14+Math.floor(seed(u,side,1)*5),12,9+Math.floor(seed(u,side,9)*19),seed(u,o,24))
          }
        }
      }
      if(r>.48&&Math.floor((x+3660)/143)%2===0){
        const o=-publicWidth(x)-59,kind=r>.83?'ironhold_toll':r>.63?'tavern':'cottage'
        dot(c,x,yAt(x)+o+9,43,9,'#201f2b')
        c.save();c.filter='brightness(72%) saturate(56%)'
        prop(c,imgs,kind,x,yAt(x)+o,.42+seed(x,2,9)*.09)
        c.restore()
      }
    }
    for(const b of PUBLIC_BLOCKS){
      if(!visible(b.x0,b.x1))continue
      const {x0:a,x1:z,o0:lo,o1:hi}=b,house=b.kind==='house'
      poly(c,[q(a,lo),q(z,lo),q(z,hi),q(a,hi)],'#36333c')
      poly(c,[q(a+6,lo+6),q(z-6,lo+6),q(z-6,hi-6),q(a+6,hi-6)],'#4d454a')
      if(house){
        // Exposed flagstone floor and snapped joists are enclosed by
        // ruined walls. No roof or beam projects into the walkable lane.
        for(let o=lo+9;o<hi-12;o+=14){
          for(let x=a+9+((Math.floor((o-lo)/14)%2)*9);x<z-12;x+=20){
            const e=Math.min(z-9,x+18),v=Math.min(hi-9,o+13)
            poly(c,[q(x,o),q(e,o),q(e,v),q(x,v)],seed(x,o,2)>.6?'#62565a':'#534b50')
          }
        }
        for(let x=a+24;x<z-23;x+=39){
          const l=Math.min(hi-18,lo+35+Math.floor(seed(x,lo,3)*45))
          poly(c,[q(x,lo+10,8),q(x+7,lo+10,8),q(x+12,l,3),q(x+5,l+3,3)],'#695043')
          poly(c,[q(x+1,lo+16,9),q(x+3,lo+16,9),q(x+8,l-4,4),q(x+6,l-3,4)],'#a17d5f')
        }
        for(let x=a+25;x<z-18;x+=32){
          const o=hi-19-Math.floor(seed(x,hi,7)*(hi-lo-31))
          rubble(x,o,12+Math.floor(seed(x,o,6)*7),8,5,seed(x,o,5))
        }
        // The north wall is the surviving facade, with two hollow openings.
        // Heights are low so the actual sheltered lane remains visible.
        const o=lo+8
        for(let x=a;x<z-2;){
          const e=Math.min(z,x+20+Math.floor(seed(x,o,12)*10)),h=24+Math.floor(seed(x,o,13)*20)
          rubble(x,o,e-x,10,h,seed(x,o,3))
          if(e-x>20&&seed(x,o,44)>.6){
            poly(c,[q(x+6,o+10,h-5),q(e-6,o+10,h-5),q(e-6,o+10,5),q(x+6,o+10,5)],'#29262d')
          }
          x=e
        }
        for(const x of [a,z-14]){
          for(let o=lo+20;o<hi-14;o+=17)
            rubble(x,o,14,Math.min(hi-o,15),12+Math.floor(seed(x,o,32)*14),seed(x,o,6))
        }
        for(let x=a+4;x<z-4;x+=18){
          const w=Math.min(z-x,16)
          if(seed(x,hi,7)>.28)rubble(x,hi-12,w,10,5+Math.floor(seed(x,hi,9)*13),seed(x,hi,11))
        }
      }else{
        // Strewn voussoirs and a remaining low wall crest inside the actual
        // stone collision boundary. Height varies, not just tile color.
        for(let o=lo+5;o<hi-5;o+=18){
          for(let x=a+3+Math.floor((o-lo)/18)%2*7;x<z-4;){
            const w=Math.min(z-x-2,13+Math.floor(seed(x,o,12)*16)),d=Math.min(hi-o-2,14+Math.floor(seed(x,o,4)*3))
            if(w<4||d<4)break
            const h=8+Math.floor(seed(x,o,9)*20)
            rubble(x,o,w,d,h,seed(x,o,2))
            x+=w+3
          }
        }
      }
    }
    if(visible(drain.left,drain.right)){
      const half=publicWidth(drain.left)+8,a=drain.left,z=drain.right
      poly(c,[q(a,-half),q(z,-half),q(z,half),q(a,half)],'#222e39')
      // The cut runs across the entire street. Stone sides step down visibly
      // to water, but only the fitted door provides a real walkable bridge.
      poly(c,[q(a,-half),q(a+14,-half,0),q(a+14,half),q(a,half)],'#151e29')
      poly(c,[q(z-13,-half),q(z,-half),q(z,half),q(z-13,half)],'#48535d')
      for(let o=-half+4;o<half;o+=9+Math.floor(seed(a,o,8)*10)){
        const x=a+15+Math.floor(seed(z,o,18)*38),e=Math.min(z-12,x+12+Math.floor(seed(x,o,14)*20))
        poly(c,[q(x,o),q(e,o-1),q(e-3,o+1),q(x+3,o+2)],'#677b80')
      }
      for(const x of [a-9,z]){
        for(let o=-half;o<half;o+=17)
          rubble(x,o,9,Math.min(half-o,15),7+Math.floor(seed(x,o,3)*5),seed(x,o,8))
      }
      for(const x of [a-14,z])rect(x,drain.offset-drain.half,14,drain.half*2,'#a38d70')
    }
    if(visible(g.x-30,g.x+30)){
      const half=publicWidth(g.x)+5
      for(const [lo,hi] of [[-half,g.offset-g.opening],[g.offset+g.opening,half]]){
        slab(g.x-g.half,g.x+g.half,lo,hi,18,'#71686b','#4c4149')
        for(let o=lo;o<hi-1;o+=15)
          rubble(g.x-g.half+1,o,28,Math.min(hi-o,14),17+Math.floor(seed(g.x,o,3)*8),seed(g.x,o,4))
      }
      for(const o of [g.offset-g.opening,g.offset+g.opening]){
        slab(g.x-18,g.x+18,o-5,o+5,38,'#9d8c81','#63545a')
        slab(g.x-9,g.x+9,o-4,o+4,47,'#8c785d','#54464a')
      }
    }
    return
  }
  if(visible(PUBLIC_TIMBER.x-60,PUBLIC_TIMBER.x+60)&&phase<4){
    const a=PUBLIC_TIMBER.x-57,z=PUBLIC_TIMBER.x+57,o=PUBLIC_TIMBER.offset-26
    slab(a,z,o,o+52,5,'#69523e','#433431')
    for(let y=o+2;y<o+51;y+=8){
      const e=Math.min(o+51,y+7)
      poly(c,[q(a+2,y,5),q(z-2,y,5),q(z-2,e,5),q(a+2,e,5)],seed(a,y,9)>.5?'#ac8a67':'#98795a')
    }
    for(const x of [a+16,z-24]){
      slab(x,x+6,o,o+52,8,'#524b48','#34333a')
      for(const y of [o+6,o+44])rect(x+1,y-8,3,3,'#b3a38d')
    }
    rect(a+8,o+22,8,4,'#c6ab7f')
  }
  if(visible(drain.left-14,drain.right+14)&&phase>=5){
    const o=drain.offset-drain.half,a=drain.left-12,z=drain.right+12
    slab(a,z,o,drain.offset+drain.half,5,'#523d31','#3e3334')
    for(let y=o;y<drain.offset+drain.half;y+=11){
      const e=Math.min(drain.offset+drain.half,y+9)
      poly(c,[q(a,y,5),q(z,y,5),q(z,e,5),q(a,e,5)],seed(a,y,6)>.5?'#a58a68':'#957451')
      poly(c,[q(a+2,y+2,5),q(z-3,y+2,5),q(z-6,y+3,5),q(a+3,y+3,5)],'#c5ac81')
    }
    for(const x of [a+16,z-24])slab(x,x+6,o,drain.offset+drain.half,8,'#524b48','#34333a')
  }
  if(visible(g.x-45,g.x+45)){
    const lo=g.offset-g.opening,hi=g.offset+g.opening
    if(phase<9){
      slab(g.x-g.half,g.x+g.half,lo,hi,22,'#78583f','#4c3b35')
      for(let o=lo+3;o<hi;o+=9)slab(g.x-g.half+2,g.x+g.half-2,o,Math.min(hi,o+7),23,'#aa8864','#594436')
      slab(g.x-19,g.x-10,lo+3,hi-3,29,'#b5966d','#675242')
      slab(g.x-22,g.x-10,g.offset-5,g.offset+5,31,'#c8af83','#73604d')
    }else{
      // Same leaf rotated out of the opening, against the masonry.
      slab(g.x-g.half,g.x+54,lo-8,lo-1,22,'#9f805c','#564234')
      slab(g.x-g.half+9,g.x-g.half+15,lo-9,lo-1,26,'#69574c','#433841')
    }
    rect(g.x-43,g.offset-4,8,8,phase<9?'#dbb77c':'#5f7164')
  }
}
function paintCapstan(c, wheel) {
  const { x, y, turn, engaged, cleared } = wheel
  const chainTop = y - 83
  const chainX = x + 104
  const lift = Math.round(Math.min(1, turn / TAU) * 28)
  c.fillStyle = '#574b48'
  c.fillRect(chainX - 16, chainTop, 5, 60)
  c.fillRect(chainX + 20, chainTop, 5, 60)
  c.fillRect(chainX - 16, chainTop, 41, 7)
  for (let j = 0; j < 6; j++) {
    c.fillStyle = j % 2 ? '#816d5b' : '#967e63'
    c.fillRect(chainX - 9 + j * 5, chainTop + 8, 3, 46 - lift)
  }
  c.fillStyle = '#c2a77d'
  c.fillRect(chainX - 9, chainTop + 51 - lift, 29, 3)
  // The torn tailor's apron is tied to the bar, not drawn over the interface.
  c.beginPath()
  c.arc(x, y, CAPSTAN_RADIUS, 0, TAU)
  c.strokeStyle = '#95887888'
  c.setLineDash([4, 6])
  c.lineWidth = 2
  c.stroke()
  c.setLineDash([])
  for (let i = 0; i < 4; i++) {
    const angle = CAPSTAN_START + (i * TAU) / 4
    const notch = capstanPoint(wheel, angle)
    const locked = engaged && turn + 0.09 >= ((i || 4) * TAU) / 4
    c.fillStyle = '#29242b'
    c.fillRect(notch.x - 5, notch.y - 4, 10, 8)
    c.fillStyle = locked ? '#ffdc91' : '#ab9885'
    c.fillRect(notch.x - 3, notch.y - 2, 6, 4)
  }

  dot(c, x, y + 1, 44, 22, '#2a252d')
  for (let i = -3; i <= 3; i++) {
    c.fillStyle = i % 2 === 0 ? '#65564c' : '#725d4c'
    c.fillRect(x + i * 9 - 4, y - 12 + Math.abs(i) * 2, 8, 24 - Math.abs(i) * 4)
  }
  c.fillStyle = '#554940'
  c.fillRect(x - 12, y - 37, 24, 37)
  dot(c, x, y - 35, 14, 6, '#a48c69', '#40372d')
  c.fillStyle = '#303039'
  c.fillRect(x + 5, y - 34, 4, 28)

  const grip = capstanPoint(wheel, CAPSTAN_START + turn)
  poly(c, [[x - 3, y - 29], [grip.x - 4, grip.y - 15], [grip.x + 4, grip.y - 10], [x + 4, y - 23]], '#594336')
  poly(c, [[x - 3, y - 31], [grip.x - 4, grip.y - 17], [grip.x + 4, grip.y - 13], [x + 4, y - 28]], '#ac8461')
  c.fillStyle = '#b3786d'
  c.fillRect(grip.x - 4, grip.y - 17, 8, 11)
  c.fillStyle = '#cbb89a'
  c.fillRect(grip.x - 3, grip.y - 12, 2, 4)
  if (!cleared) {
    const shoe = capstanTarget(wheel)
    dot(c, shoe.x, shoe.y, 10, 5, '#eac47f30', '#eac47f')
  }
}

function paintMarketAwning(c, imgs, row, cleared, width) {
  const { x, y, side } = row
  const seam = y + side * SHADOW_EDGE
  const brightEnd = y - side * (width - 3)
  const darkEnd = y + side * (width - 3)
  poly(c, [[x - 12, seam], [x + 12, seam], [x + 12, brightEnd], [x - 12, brightEnd]], cleared ? '#eed5991b' : '#f6d17a52')
  poly(c, [[x - 25, seam], [x + 32, seam], [x + 32, darkEnd], [x - 25, darkEnd]], '#171a2f93')
  c.fillStyle = cleared ? '#caaa6e74' : '#ffd77aba'
  c.fillRect(x - 1, Math.min(seam, brightEnd), 2, Math.abs(brightEnd - seam))
  prop(c, imgs, 'lamp', x - 5, brightEnd + side * 10, 0.5)

  // Canvas sits on two uneven market poles, with a gusset over the edge of the shadow.
  const edge = seam + side * 7
  const far = darkEnd - side * 5
  for (const [px, py] of [[x - 18, edge], [x + 18, far]]) {
    c.fillStyle = '#392c31'
    c.fillRect(px - 3, py - 38, 6, 39)
    c.fillStyle = '#9b7861'
    c.fillRect(px - 2, py - 36, 2, 33)
  }
  poly(c, [[x - 20, edge - 38], [x + 11, edge - 42], [x + 22, far - 44], [x - 12, far - 42]], '#af8d73')
  poly(c, [[x - 11, edge - 39], [x - 4, edge - 40], [x + 4, far - 43], [x - 3, far - 43]], '#874c4c')
  poly(c, [[x + 3, edge - 41], [x + 9, edge - 42], [x + 19, far - 44], [x + 12, far - 43]], '#874c4c')
}

function paintChoirRelay(c, imgs, relay, opened) {
  const ray = relayBeams(relay)
  const [west, east] = relayDials(relay)
  const lit = ray.at(-1) === CHOIR_LATCH
  const { x, y } = CHOIR_LATCH
  c.fillStyle = '#282b37'
  c.fillRect(x - 34, y - 84, 68, 82)
  for (let i = 0; i < 4; i++) {
    c.fillStyle = i % 2 ? '#454754' : '#3b3e4c'
    c.fillRect(x - 34, y - 83 + 19 * i, 13, 17)
    c.fillRect(x + 21, y - 83 + 19 * i, 13, 17)
  }
  poly(c, [[x-21,y-3],[x-21,y-63],[x-14,y-73],[x+15,y-73],[x+22,y-63],[x+22,y-3]],
    opened ? '#181a26' : '#343541')
  if (lit) {
    c.fillStyle = opened ? '#a98558' : '#ecc685'
    c.fillRect(x - 5, y - 42, 10, 11)
    c.fillStyle = '#fff0c2'
    c.fillRect(x - 2, y - 39, 4, 3)
  }

  prop(c, imgs, 'lamp', CHOIR_LAMP.x, CHOIR_LAMP.y, 0.56)
  for (let i = 0; i < CHOIR_MIRRORS.length; i++) {
    const point = CHOIR_MIRRORS[i], to = DIAL_DESTINATIONS[i][i ? east : west]
    const source = i ? CHOIR_MIRRORS[0] : CHOIR_LAMP
    const incoming = Math.atan2(source.y - point.y, source.x - point.x)
    const outgoing = Math.atan2(to.y - point.y, to.x - point.x)
    const facing = Math.atan2(Math.sin(incoming) + Math.sin(outgoing), Math.cos(incoming) + Math.cos(outgoing))
    const tangent = facing + Math.PI / 2
    const a = Math.cos(tangent) * 10, b = Math.sin(tangent) * 10
    dot(c, point.x, point.y + 2, 16, 6, '#1d1e2b88')
    c.fillStyle = '#705641'
    c.fillRect(point.x - 5, point.y - 36, 10, 38)
    c.fillStyle = '#a18b70'
    c.fillRect(point.x - 3, point.y - 30, 4, 30)
    poly(c, [[point.x-a,point.y-b-45],[point.x+a,point.y+b-45],
      [point.x+a,point.y+b-27],[point.x-a,point.y-b-27]],
      i === 0 || ray.length === 4 ? '#dbc48f' : '#898583')
    dot(c, point.x, point.y-36, 4, 3, '#e0bb77')
  }
  c.save()
  c.lineJoin = 'round'
  c.lineCap = 'round'
  c.beginPath()
  for (const [i, point] of ray.entries()) {
    if (i) c.lineTo(point.x, point.y - 36)
    else c.moveTo(point.x, point.y - 36)
  }
  c.lineWidth = 13
  c.strokeStyle = '#eebd5b24'
  c.stroke()
  c.lineWidth = 3
  c.strokeStyle = '#efca81cc'
  c.stroke()
  c.restore()
  const end = ray.at(-1)
  dot(c, end.x, end.y-36, 7, 4, '#f6cf81a0')
}

function paintGateBraces(c, imgs, mask) {
  const center = WEST_WINCH
  for (const brace of WEST_BRACES) {
    const seated = !!(mask & brace.id)
    const { x, y } = brace
    const tipY = y - (seated ? 17 : 46)
    c.beginPath()
    c.moveTo(center.x, center.y - 42)
    c.quadraticCurveTo((x + center.x) / 2, (y + center.y) / 2 - (seated ? 20 : 4), x, y - 12)
    c.lineWidth = seated ? 3 : 2
    c.strokeStyle = seated ? '#c3a98bb0' : '#5a545b'
    c.stroke()
    dot(c, x, y + 3, 25, 8, '#23202b99')
    c.fillStyle = '#5d5550'
    c.fillRect(x - 8, y - 28, 16, 28)
    c.fillStyle = '#8b7d70'
    c.fillRect(x - 8, y - 29, 16, 4)
    poly(c, [[x - 2, y - 21], [x + 17, tipY - 5], [x + 21, tipY - 2], [x + 2, y - 16]],
      seated ? '#bd9e73' : '#776b66')
    c.fillStyle = seated ? '#fff1b1' : '#4c4140'
    c.fillRect(x - 4, y - 17, 7, 6)
    prop(c, imgs, 'lamp', x - 16, y + 12, 0.42)
  }
  const { x, y } = center
  dot(c, x, y + 5, 35, 12, '#181925a0')
  c.fillStyle = '#605555'
  c.fillRect(x - 25, y - 62, 9, 65)
  c.fillRect(x + 17, y - 60, 9, 63)
  c.fillStyle = '#89817b'
  c.fillRect(x - 24, y - 62, 49, 7)
  const rise = (Number(!!(mask & 1)) + Number(!!(mask & 2))) * 16
  for (let j = 0; j < 6; j++) {
    c.fillStyle = j % 2 ? '#968474' : '#6d6867'
    c.fillRect(x - 17 + 6 * j, y - 56, 3, 54 - rise)
  }
  c.fillStyle = '#baaa91'
  c.fillRect(x - 18, y - 4 - rise, 37, 3)
}

function paintSignalOptic(c,game,bounds,imgs) {
  if(bounds.right<2420||bounds.left>3070)return
  const phase=game.index<10?0:game.index===10?game.optic:SIGNAL_STOPS.length
  const yAt=x=>pathY(game.data.path,x)
  const beam=signalBeam(phase,game.signalLever,yAt)
  const {source,shutter,mirror,sea,hill,progress,closed}=beam
  // Two old stone apertures face the sea and the upper hill. The reflection
  // actually ends at one of them, or at the blanking shutter.
  for(const [i,p] of [sea,hill].entries()){
    const {x,y}=p
    dot(c,x,y+4,26,9,'#313c37')
    for(const side of [-1,1]){
      const px=x+side*18
      c.fillStyle='#717668';c.fillRect(px-6,y-48,12,50)
      c.fillStyle='#b1aa91';c.fillRect(px-7,y-50,14,5)
    }
    poly(c,[[x-25,y-52],[x+25,y-52],[x+19,y-61],[x-19,y-61]],'#898877')
    c.fillStyle='#333a35';c.fillRect(x-11,y-46,22,30)
    if(i===0&&phase<2 || i===1&&phase>=5){
      c.fillStyle='#e3b16a';c.fillRect(x-8,y-41,16,21)
      c.fillStyle='#ffe2a2';c.fillRect(x-3,y-36,7,10)
    }
  }
  // Low raised brazier, an actual split shutter and the brass-faced mirror.
  const flame=source
  prop(c,imgs,'brazier',flame.x,flame.y,.7)
  dot(c,flame.x,flame.y-29,7,5,'#ffe0a1')
  for(const [a,b] of beam.segments){
    const dx=b.x-a.x,dy=b.y-a.y,len=Math.max(1,Math.hypot(dx,dy)),nx=-dy/len,ny=dx/len
    poly(c,[[a.x+nx*3,a.y-29+ny*3],[b.x+nx*12,b.y-29+ny*12],
      [b.x-nx*12,b.y-29-ny*12],[a.x-nx*3,a.y-29-ny*3]],'#ffd38b37')
    c.beginPath();c.moveTo(a.x,a.y-29);c.lineTo(b.x,b.y-29)
    c.lineWidth=2;c.strokeStyle='#f5c66b9e';c.stroke()
  }
  const sx=shutter.x,sy=shutter.y
  dot(c,sx,sy+2,19,6,'#313831')
  c.fillStyle='#756149';c.fillRect(sx-17,sy-46,5,46);c.fillRect(sx+12,sy-46,5,46)
  c.fillStyle='#aa926a';c.fillRect(sx-22,sy-48,44,5)
  if(closed){
    c.fillStyle='#6d513d';c.fillRect(sx-13,sy-43,26,32)
    for(let j=0;j<4;j++){
      c.fillStyle=j%2?'#997553':'#866646';c.fillRect(sx-12,sy-41+j*7,24,5)
    }
    dot(c,sx-3,sy-29,4,3,'#ffc67c')
  }else{
    poly(c,[[sx-14,sy-43],[sx-22,sy-36],[sx-22,sy-8],[sx-14,sy-12]],'#6d513d')
    poly(c,[[sx+14,sy-43],[sx+22,sy-36],[sx+22,sy-8],[sx+14,sy-12]],'#6d513d')
  }
  const mx=mirror.x,my=mirror.y
  dot(c,mx,my+3,24,8,'#333a34')
  c.fillStyle='#6c6553';c.fillRect(mx-5,my-46,10,46)
  c.save();c.translate(mx,my-29);c.rotate(.78-progress*1.56)
  c.fillStyle='#574c3e';c.fillRect(-6,-28,12,56)
  c.fillStyle='#c7aa75';c.fillRect(-4,-25,8,50)
  c.fillStyle='#dfe5d7';c.fillRect(-2,-22,4,44)
  c.restore()
  const hx=SIGNAL_HANDLE.x,hy=yAt(hx),start=hy+SIGNAL_HANDLE.from,end=hy+SIGNAL_HANDLE.to
  poly(c,[[hx-10,start-8],[hx+10,start-8],[hx+10,end+8],[hx-10,end+8]],'#353d35')
  for(let yy=start;yy<end;yy+=9){
    c.fillStyle='#8d8067';c.fillRect(hx-6,yy,12,3)
  }
  const gripY=start+(end-start)*progress
  c.fillStyle='#a99470';c.fillRect(hx-14,gripY-4,28,8)
  c.fillStyle='#d4bc8d';c.fillRect(hx-13,gripY-5,26,3)
  // The connecting rod is visibly coupled to the sliding handle and pivot.
  c.beginPath();c.moveTo(hx+12,gripY);c.lineTo(mx,my-5)
  c.strokeStyle='#94826a';c.lineWidth=3;c.stroke()
  const chalk=SIGNAL_STOPS[0],cx=chalk.x,cy=yAt(cx)+chalk.offset
  poly(c,[[cx-22,cy+5],[cx+24,cy+5],[cx+20,cy-30],[cx-21,cy-33]],'#77796c')
  for(let i=0;i<5;i++){
    c.fillStyle=i===4?'#d9cdb7':'#b2ab91'
    c.fillRect(cx-14+i*7,cy-22+(i%2)*2,3,16)
  }
  if(phase<3){
    c.beginPath();c.moveTo(mx-6,my-16);c.lineTo(hx+7,end-4)
    c.strokeStyle='#b5a180';c.lineWidth=2;c.stroke()
  }
}

function paintDraftPass(c,game,bounds,imgs,time) {
  if(bounds.right<DRAFT_START-120||bounds.left>DRAFT_END+150)return
  const phase=game.index<7?0:game.index===7?game.draft:DRAFT_STOPS.length
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const walls=draftWalls(phase)
  // The wall's visible lee is the same area used by the force simulation.
  for(const w of walls){
    const edge=w.offset+w.half
    poly(c,[q(w.left,edge),q(w.right,edge),q(w.right,edge+105),q(w.left,edge+105)],'#282f392b')
  }
  if(game.index===7){
    const strength=draftStrength(game.elapsed)
    // Dust and flecks travel south. Sample the same shadow rule, clipping
    // each streak to the exposed portion so no wind appears behind a wall.
    const first=Math.max(DRAFT_START,Math.floor((bounds.left-40)/43)*43)
    for(let x=first;x<=Math.min(bounds.right+40,DRAFT_END);x+=43){
      for(let i=0;i<2;i++){
        const px=x+seed(x,i,14)*32
        const off=-game.width+((seed(x,i,6)*244+time*strength*.52)%244+244)%244
        const length=7+strength*.105+seed(x,i,2)*10
        // A clipped tapered streak rather than a dotted overlay.
        let start=null
        for(let k=0;k<=length+3;k+=3){
          const o=off+k,visible=k<length&&o<=game.width&&!draftSheltered(px,o,phase)
          if(visible&&start===null)start=o
          if(!visible&&start!==null){
            if(o-start>=5)
              poly(c,[q(px,start),q(px+2,start+(o-start)*.28),q(px+1,o-1),q(px-1,start+(o-start)*.6)],'#d7d4be70')
            start=null
          }
        }
      }
    }
  }
  for(const w of walls){
    if(w.right<bounds.left-70||w.left>bounds.right+70)continue
    const wooden=w.left===DRAFT_GATE,lo=w.offset-w.half,hi=w.offset+w.half
    for(let x=w.left;x<w.right;x+=wooden?13:21){
      const end=Math.min(w.right,x+(wooden?13:21)),h=wooden?28:13+Math.floor(seed(x,w.offset,4)*10)
      poly(c,[q(x,lo),q(end,lo),q(end,hi),q(x,hi)],'#343a38')
      poly(c,[q(x,lo,h),q(end,lo,h),q(end,hi,h),q(x,hi,h)],wooden?'#8d7554':'#8c8f7c')
      poly(c,[q(x,hi,h),q(end,hi,h),q(end,hi),q(x,hi)],wooden?'#66513e':'#5f665e')
      poly(c,[q(x+2,lo+2,h),q(end-3,lo+2,h),q(end-3,lo+5,h),q(x+2,lo+5,h)],wooden?'#c0a17b':'#b6b5a0')
      if(!wooden){
        const seam=x+7+Math.floor(seed(x,w.offset,9)*6)
        poly(c,[q(seam,lo+4,h),q(seam+2,lo+4,h),q(seam+1,hi-2,h),q(seam-1,hi-2,h)],'#62685d')
      }
    }
  }
  const gx=DRAFT_GATE,gy=yAt(gx)
  if(gx>bounds.left-90&&gx<bounds.right+110){
    if(phase<DRAFT_OPEN){
      // Closed leaf, timber planks and two iron pins. The lower pin visually
      // disappears after release while the upper pin still holds it.
      for(let o=-game.width-4;o<game.width+4;o+=14){
        const end=Math.min(game.width+4,o+14),h=30
        poly(c,[q(gx-11,o),q(gx+11,o),q(gx+11,end),q(gx-11,end)],'#3a3836')
        poly(c,[q(gx-10,o,h),q(gx+10,o,h),q(gx+10,end,h),q(gx-10,end,h)],'#9b8060')
        poly(c,[q(gx-10,o,h),q(gx-10,end,h),q(gx-10,end),q(gx-10,o)],'#6e5642')
        poly(c,[q(gx-7,o+2,h),q(gx+7,o+2,h),q(gx+7,o+4,h),q(gx-7,o+4,h)],'#c8ab86')
      }
      for(let o=-game.width+14;o<game.width-20;o+=43){
        poly(c,[q(gx-8,o,26),q(gx+8,o+34,26),q(gx+8,o+38,26),q(gx-8,o+4,26)],'#5f4a37')
        poly(c,[q(gx-8,o,27),q(gx+8,o+34,27),q(gx+8,o+36,27),q(gx-8,o+2,27)],'#b39a77')
      }
      for(const o of [-48,64]){
        const yy=gy+o
        c.fillStyle='#4d4744';c.fillRect(gx-19,yy-24,38,7)
        if(o<0||phase<8){
          c.fillStyle='#c8ad7f';c.fillRect(gx-14,yy-24,24,3)
        }
      }
    }
    // Two actual catch posts at the positions reached by the player.
    for(const [phaseAt,x,o] of [[8,1263,64],[9,1278,-48]]){
      const y=yAt(x)+o
      dot(c,x,y+4,12,5,'#323534')
      c.fillStyle='#776651';c.fillRect(x-5,y-32,10,32)
      c.fillStyle='#b69c78';c.fillRect(x-10,y-33,20,4)
      poly(c,[[x-3,y-26],[x+3,y-26],[x+(phase>=phaseAt?12:-11),y-15],[x+(phase>=phaseAt?10:-14),y-12]],'#c9b28d')
    }
  }
  // Frayed wind flags are anchored to the stone. Their tails point into
  // the exposed lane, and reduced-motion retains a still directional cue.
  for(const [x,o] of [[809,-75],[1053,-62],[1458,-72]]){
    if(x<bounds.left-80||x>bounds.right+80)continue
    const y=yAt(x)+o,flutter=time?Math.sin(time*6+x*.04)*4:0
    c.fillStyle='#6e6554';c.fillRect(x-2,y-45,4,45)
    poly(c,[[x+2,y-44],[x+16,y-38+flutter],[x+10,y-18],[x+2,y-27]],'#986b51')
    poly(c,[[x+3,y-42],[x+10,y-39+flutter],[x+8,y-28],[x+3,y-31]],'#c7a37b')
    dot(c,x,y,10,4,'#333b36')
  }
}

function paintEmberPass(c, game, imgs, time) {
  const { start, end } = WIND_REACH
  const yAt = (x) => pathY(game.data.path, x)
  for (let x = start; x < end; x += 18) {
    const y = yAt(x) + 79
    c.fillStyle = '#736d55'
    c.fillRect(x, y - 13, 17, 11)
    c.fillStyle = '#a49a78'
    c.fillRect(x + 2, y - 13, 14, 3)
    c.fillStyle = '#4d4a3e'
    c.fillRect(x + 1, y - 3, 16, 4)
  }
  for (let i = 0; i < 8; i++) {
    const x = end - ((i * 43 + time * 240) % (end - start))
    const y = yAt(x) - 36 + (i * 22) % 79
    c.fillStyle = '#dcc6a247'
    c.fillRect(x, y, 13 + (i % 3) * 7, 1)
  }
  prop(c, imgs, 'brazier', LEE_BRAZIER.x, LEE_BRAZIER.y, 0.54)
  prop(c, imgs, game.beat?.kind === 'ember' ? 'beacon' : 'litbeacon', LOWER_BEACON.x + 15, LOWER_BEACON.y - 18, 0.63)
  dot(c, LEE_BRAZIER.x, LEE_BRAZIER.y - 24, 6, 3, '#eda85f')
}

// The cuts are painted from their collision definitions. Snow caps leave the
// foot of the stones visible; dark water marks the only usable plank crossing.
// Ruined rooms sit between the two guard lanes. The footprint used by the
// collision boundary is also the footprint of the fallen masonry.
function paintRoyalStair(c,game,bounds,imgs){
  if(bounds.right<2300||bounds.left>2940)return
  const yAt=x=>pathY(game.data.path,x)
  const phase=game.royalPhase
  const q=(x,offset,h=0)=>[x,yAt(x)+offset-h]
  const rect=(l,r,a,b,color,h=0)=>poly(c,[q(l,a,h),q(r,a,h),q(r,b,h),q(l,b,h)],color)
  for(const [i,s] of ROYAL_SPANS.entries()){
    const {left:l,right:r,offset:o,halfWidth:w}=s
    if(bounds.right<l-84||bounds.left>r+84)continue
    const down=royalSpanDown(i,phase),edge=game.width+14
    rect(l,r,-edge,edge,'#1c222d')
    rect(l+8,r-9,-edge+6,edge-8,'#151b26')
    for(let off=-edge;off<edge;off+=17){
      const end=Math.min(edge,off+16)
      poly(c,[q(l-8,off),q(l,off+2),q(l+5,end),q(l-9,end)],'#57545b')
      poly(c,[q(r-9,off+2),q(r+8,off),q(r+7,end),q(r-5,end)],'#737074')
      if(seed(l,off,8)>.45)rect(r-8,r-2,off+3,end-2,'#858181')
    }
    const a=o-w,b=o+w
    const end=down?r+3:l+14, rise=down?0:57
    // Raised boards pivot to the near ledge; the opening remains visibly empty.
    const deck=(off0,off1)=>[q(l-4,off0),q(end,off0,rise),q(end,off1,rise),q(l-4,off1)]
    poly(c,[q(l-4,b),q(end,b,rise),q(end,b,rise-8),q(l-4,b,-8)],'#3c3034')
    for(let off=a;off<b;off+=8){
      poly(c,deck(off,Math.min(b,off+7)),down?'#958168':'#785f51')
      if(down)rect(l+2,r-2,off+2,off+3,'#a9967a')
    }
    for(const off of [a+3,b-4]){
      poly(c,deck(off,off+4),'#554650')
      for(const x of down?[l+6,r-8]:[l+3,end-2]){
        const [px,py]=q(x,off,x===end-2?rise-3:0)
        c.fillStyle='#cfab78';c.fillRect(px,py-2,3,3)
      }
    }
    for(const off of [a-7,b+7]){
      const [x,y]=q(l-9,off)
      c.fillStyle='#53434a';c.fillRect(x-3,y-24,7,24)
      c.fillStyle='#a17d69';c.fillRect(x-4,y-26,9,4)
    }
  }
  // The controls are local fixtures at the actual interaction coordinates.
  // The final prop stays seated; it does not relatch after Kael leaves.
  for(const n of [0,2,4]){
    const {x,y}=royalPoint(ROYAL_STOPS[n],yAt)
    if(x<bounds.left-60||x>bounds.right+60)continue
    const engaged=phase>n
    dot(c,x,y+4,26,8,'#23212e')
    c.fillStyle='#594955';c.fillRect(x-13,y-10,27,14)
    c.fillStyle='#9c8886';c.fillRect(x-13,y-12,25,4)
    c.fillStyle='#513a38';c.fillRect(x-5,y-29,10,17)
    const grip=x+(engaged?13:-11)
    poly(c,[[x-2,y-20],[x+2,y-17],[grip+3,y-36],[grip-1,y-39]],'#ba9068')
    c.fillStyle='#d4b98a';c.fillRect(grip-4,y-39,8,4)
    if(n===4&&engaged)poly(c,[[x-18,y+1],[x-3,y-19],[x+8,y-15],[x+1,y+3]],'#b29674')
    prop(c,imgs,'lamp',x+26,y+10,.41)
  }
}

function paintWestPass(c, game, bounds, imgs) {
  const yAt=x=>pathY(game.data.path,x)
  const {left,right}=bounds
  const k=WEST_KEEP
  if(right>k.left-80 && left<k.right+80){
    const points=(a,b,off0,off1,lift=0)=>[[a,yAt(a)+off0-lift],[b,yAt(b)+off0-lift],
      [b,yAt(b)+off1-lift],[a,yAt(a)+off1-lift]]
    poly(c,points(k.left,k.right,-k.half,k.half),'#252a34')
    for(let x=k.left;x<k.right;x+=27){
      const end=Math.min(k.right,x+25),h=12+Math.round(seed(x,7,12)*13)
      poly(c,points(x,end,-k.half,-k.half+13,h),'#928b82')
      poly(c,[[x,yAt(x)-k.half-h],[end,yAt(end)-k.half-h],
        [end,yAt(end)-k.half],[x,yAt(x)-k.half]],'#55545c')
      for(let row=5;row<h;row+=6){
        poly(c,[[x+1,yAt(x)-k.half-row],[end-1,yAt(end)-k.half-row],
          [end-1,yAt(end)-k.half-row+1],[x+1,yAt(x)-k.half-row+1]],'#b1a99a')
        const seam=x+4+(row%3)*6
        c.fillStyle='#393b44';c.fillRect(seam,yAt(seam)-k.half-row,2,5)
      }
      poly(c,points(x,end,k.half-15,k.half,6),'#79736f')
      poly(c,[[x,yAt(x)+k.half-6],[end,yAt(end)+k.half-6],
        [end,yAt(end)+k.half],[x,yAt(x)+k.half]],'#4b4952')
      // Exposed foundation, missing floorboards and individual loose rubble.
      if(seed(x,4,9)>.4)poly(c,points(x+3,end-3,-24,10),'#54515a')
      for(let n=0;n<3;n++){
        const px=x+Math.round(seed(x,n,6)*22),py=yAt(px)-27+Math.round(seed(x,n,3)*52)
        poly(c,[[px-4,py-2],[px+5,py-4],[px+9,py+3],[px-1,py+6]],'#77716d')
      }
    }
    for(const x of [k.left+5,k.right-9]){
      const y=yAt(x)
      for(let off=-k.half;off<k.half;off+=13)
        poly(c,[[x-5,y+off-13],[x+8,y+off-9],[x+8,y+off+9],[x-5,y+off+5]],'#6e6b70')
    }
    for(const n of [1,2]){
      const p=westEntry(n,yAt)
      prop(c,imgs,'lamp',p.x-20,p.y+(n===1?-24:30),.44)
      // A lintel and broken banner clearly identify the open lower route.
      if(n===2)prop(c,imgs,'standard',p.x+24,p.y+37,.43)
    }
    prop(c,imgs,'barrel',-255,yAt(-255)+17,.48)
    prop(c,imgs,'crate',-300,yAt(-300)-18,.42)
  }
  if(right<85 || left>554)return
  const state=game.westChain??makeWestChain(game.index>3)
  const gx=WEST_PORTCULLIS,gy=yAt(gx),rise=state.pull*52
  // Stone jambs, iron bars and counterweight above the passage.
  for(const offset of [-game.width+3,game.width-3]){
    const y=gy+offset
    dot(c,gx,y,29,9,'#22212b80')
    c.fillStyle='#4c4b53';c.fillRect(gx-19,y-69,38,69)
    for(let row=0;row<5;row++){
      c.fillStyle=row%2?'#726d6c':'#666368'
      c.fillRect(gx-17,y-66+row*13,34,11)
      c.fillStyle='#a09a92';c.fillRect(gx-17,y-66+row*13,34,2)
    }
    c.fillStyle='#a6a09b';c.fillRect(gx-22,y-72,44,5)
  }
  // In this near side view separated iron teeth retract into the overhead
  // beam. The illuminated floor strip changes from a closed threshold to
  // readable exposed stone as the chain is drawn.
  const span=game.width-11
  poly(c,[[gx-14,gy-span],[gx+14,gy-span+5],[gx+14,gy+span+5],[gx-14,gy+span]],
    state.latched?'#4f4a4b':'#332e38')
  for(let off=-span;off<span;off+=18){
    const yy=gy+off
    c.fillStyle=state.latched?'#706964':'#5b514e';c.fillRect(gx-13,yy,26,2)
  }
  if(!state.latched){
    for(const shift of [0,1]){
      const x=gx+(shift?5:-7)
      for(let off=-span+shift*9;off<span;off+=20){
        const y=gy+off, h=Math.max(5,43-rise*.72)
        const bottom=y-rise, top=bottom-h
        poly(c,[[x-4,top],[x+3,top+2],[x+3,bottom-3],[x,bottom+4],[x-4,bottom-3]],'#30313a')
        c.fillStyle='#b8b6b4';c.fillRect(x-3,top+2,2,Math.max(2,h-5))
      }
    }
  }
  // The raised lower rail is stored in the header; no blocking teeth remain.
  const railX=gx+14
  const railY=gy-span-22-rise*.35
  if(state.latched){
    // The clear floor must read as a passage, not another wall. Show the
    // retracted iron at the far jamb and keep its floor socket visible.
    for(let i=0;i<5;i++){
      const x=gx-12+i*5, y=gy-span-48
      c.fillStyle='#353540';c.fillRect(x,y,3,25)
      c.fillStyle='#a6a39b';c.fillRect(x,y+1,1,20)
    }
    c.fillStyle='#857a6d';c.fillRect(gx-16,gy-span-48,30,4)
  }else{
    poly(c,[[railX-5,railY],[railX+5,railY+3],[railX+5,railY+span*2+3],[railX-5,railY+span*2]],'#746d68')
    poly(c,[[gx-10,gy-span-16-rise],[gx-6,gy-span-15-rise],
      [gx-6,gy+span-16-rise],[gx-10,gy+span-17-rise]],'#927b60')
  }
  const handle=chainHandle(state,yAt),ratchet=chainRatchet(yAt)
  for(const mark of [ratchet,{x:gx-36,y:gy+108}]){
    const lx=mark.x-10,ly=mark.y+19
    const pool=c.createRadialGradient(lx,ly-24,5,lx,ly-24,86)
    pool.addColorStop(0,'#edc58a55');pool.addColorStop(1,'#edc58a00')
    c.fillStyle=pool;c.fillRect(lx-86,ly-110,172,172)
    prop(c,imgs,'lamp',lx,ly,.43)
  }
  // The chain follows the real pulled handle, so grille height and horizontal
  // travel can be read without a second meter.
  c.beginPath();c.moveTo(gx-12,gy+82-rise-12)
  c.lineTo(handle.x,handle.y-6);c.strokeStyle='#353440';c.lineWidth=5;c.stroke()
  c.setLineDash([4,4]);c.strokeStyle='#c4b496';c.lineWidth=2;c.stroke();c.setLineDash([])
  dot(c,ratchet.x,ratchet.y,19,6,'#23232b')
  c.fillStyle='#665d55';c.fillRect(ratchet.x-15,ratchet.y-15,30,15)
  for(let n=0;n<5;n++) {
    const x=ratchet.x-13+n*6
    poly(c,[[x,ratchet.y-15],[x+4,ratchet.y-20],[x+5,ratchet.y-15]],'#c5a67d')
  }
  dot(c,handle.x,handle.y-4,10,5,'#302c32','#c3a579')
  if(state.latched){c.fillStyle='#c1ad83';c.fillRect(ratchet.x-7,ratchet.y-21,14,5)}
}

// Two displaced burial screens frame opposite openings. Slabs, bronze
// plaques and the sparse lamp brackets identify the space without extra HUD.
// The two inspection lanterns illuminate the same clipped fan tested by
// marketSeen. Moving the cart or lowering the dyed cloth changes its shadow.
// The occupied cloth arcade uses cut-away street furniture rather than
// decorative obstacles. The inspection pools and physics share ray clipping.
function paintClothArcade(c,game,bounds,imgs,layer){
  const {left,right}=bounds,yAt=x=>pathY(game.data.path,x)
  const inView=(a,b,pad=60)=>a<right+pad&&b>left-pad
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const slab=(a,b,lo,hi,height,top,front)=>{
    poly(c,[q(a,lo),q(b,lo),q(b,hi),q(a,hi)],'#29232e')
    poly(c,[q(a,hi,height),q(b,hi,height),q(b,hi),q(a,hi)],front)
    poly(c,[q(a,lo,height),q(b,lo,height),q(b,hi,height),q(a,hi,height)],top)
  }
  if(layer==='static'){
    // A shuttered cloth district: separately built narrow burgage houses share
    // one solid footprint. Stone courses, patched roof tiles and trade signs
    // distinguish addresses without suggesting new doors or playable gaps.
    const face=(a,z,o,h0,h1,color)=>poly(c,[q(a,o,h1),q(z,o,h1),q(z,o,h0),q(a,o,h0)],color)
    const surface=(a,z,lo,hi,h0,h1,color)=>poly(c,[q(a,lo,h0),q(z,lo,h0),q(z,hi,h1),q(a,hi,h1)],color)
    const roofs=[
      ['#39343e','#72545a','#50404b','#8c6b65'],
      ['#323944','#52616a','#394650','#7b8586'],
      ['#44343c','#785c51','#59463e','#98786a'],
      ['#38333e','#665568','#4d4254','#877486'],
    ]
    const house=(a,z,lo,hi,serial,front=true)=>{
      const colors=roofs[((serial%roofs.length)+roofs.length)%roofs.length]
      const h=31+Math.floor(seed(a,5,31)*12)
      const rise=31+Math.floor(seed(a,6,31)*13)
      const mid=lo+(hi-lo)*(.42+seed(a,7,31)*.12)
      const stone=serial%2?'#655b58':'#625963'
      slab(a,z,lo,hi,h,stone,'#4a4248')
      // Staggered limestone courses; varied masonry rather than repeated bars.
      for(let row=0;row<h-4;row+=9){
        const off=row%18?10:0
        for(let x=a+off;x<z;x+=20){
          const end=Math.min(z,x+18)
          if(end<=x)continue
          const r=seed(x,row,19)
          face(x,end,hi,row+1,Math.min(h,row+8),r>.76?'#746763':r>.3?stone:'#514950')
          if(r>.61)face(x+2,Math.min(end,x+9),hi,row+6,row+7,'#8a7870')
        }
      }
      surface(a,z,lo,mid,h,h+rise,colors[0])
      surface(a,z,mid,hi,h+rise,h,colors[1])
      for(let row=0;row<4;row++){
        const o0=lo+(mid-lo)*row/4,o1=lo+(mid-lo)*(row+1)/4
        const h0=h+rise*row/4,h1=h+rise*(row+1)/4
        for(let x=a+(row%2?6:0);x<z;x+=14){
          const end=Math.min(z,x+13),r=seed(x,row,82)
          surface(x,end,o0,o1,h0,h1,r>.85?colors[2]:colors[0])
          surface(x,end,o1-1,o1,h1-rise/(mid-lo),h1,colors[2])
        }
      }
      // Roof shingle courses follow the pitch. Each tile has a broken lip.
      for(let row=0;row<7;row++){
        const f=row/7,g=(row+1)/7
        const o0=mid+(hi-mid)*f,o1=mid+(hi-mid)*g
        const h0=h+rise*(1-f),h1=h+rise*(1-g)
        for(let x=a+(row%2?7:0);x<z;x+=14){
          const end=Math.min(z,x+13)
          const r=seed(x,row,71)
          surface(x,end,o0,o1,h0,h1,r>.91?colors[3]:r>.17?colors[1]:colors[2])
          surface(x,end,o1-2,o1,h1+rise*2/(hi-mid),h1,colors[2])
          if(r>.83)surface(x+1,Math.min(end,x+7),o0,o0+2,h0,h0-rise*2/(hi-mid),colors[3])
        }
      }
      surface(a,z,mid-2,mid+2,h+rise+1,h+rise+1,colors[3])
      face(a,z,hi,h-4,h,'#302b36')
      face(a,a+3,hi,0,h,'#918078');face(z-3,z,hi,0,h,'#403943')
      if(front){
        const w=z-a
        for(let x=a+10;x<z-24;x+=Math.max(35,Math.floor(w/2))){
          const end=Math.min(z-8,x+27)
          face(x-2,end+2,hi,1,h-6,'#292833')
          face(x,end,hi,3,h-9,serial%2?'#4f514d':'#55474d')
          for(let y=5;y<h-9;y+=4)face(x+1,end-1,hi,y,y+1,'#302b35')
          face(x,end,hi,4,6,'#87705c')
          face(x,end,hi,h-10,h-7,'#8e7766')
          face(x+Math.floor((end-x)/2),x+Math.floor((end-x)/2)+2,hi,4,h-10,'#302c35')
        }
        // Signs are painted on closed lintels, not glowing interactables.
        const m=Math.round((a+z)/2),sy=h-5
        face(m-9,m+9,hi,sy-10,sy,'#38313a')
        if(serial%3===0){
          face(m-6,m+6,hi,sy-7,sy-5,'#a48a74');face(m-3,m+3,hi,sy-10,sy-2,'#a48a74')
        }else if(serial%3===1){
          face(m-5,m+5,hi,sy-8,sy-3,'#879795');face(m-1,m+1,hi,sy-9,sy-2,'#413c45')
        }else{
          face(m-6,m+6,hi,sy-6,sy-4,'#9f8073');face(m-2,m+2,hi,sy-9,sy-1,'#9f8073')
        }
      }
    }
    // The raised street frontage sits outside the legal route, so the dark
    // backdrop now reads as the rest of the town instead of isolated props.
    for(let a=-4440;a<-1930;a+=24){
      if(!inView(a,a+24,120))continue
      const z=Math.min(-1930,a+24)
      const w=Math.max(arcadeWidth(a),arcadeWidth(z))
      if(w<195)continue
      const north=-w-13,south=w+13
      surface(a,z,north-195,north,0,0,'#33303c')
      surface(a,z,south,south+125,0,0,'#37323c')
      surface(a,z,north-8,north,2,2,'#665b5c')
      surface(a,z,south,south+8,2,2,'#62575d')
      face(a,z,north,0,2,'#322f3a')
      if(seed(a,3,67)>.4){
        surface(a+2,z-2,north-27,north-18,0,0,'#423a43')
        surface(a+5,z-3,south+20,south+31,0,0,'#443b43')
      }
    }
    // Peripheral houses terminate outside the real walkable strip. Width
    // and roof palettes vary by address, rather than repeating a whole tile.
    for(let a=-4440;a<-1930;a+=188){
      const serial=Math.floor((a+4440)/188)
      const z=Math.min(-1910,a+145+Math.floor(seed(a,3,11)*19))
      if(!inView(a,z,120))continue
      const w=arcadeWidth(a),wz=arcadeWidth(z)
      if(Math.min(w,wz)<195)continue
      const north=-Math.max(w,wz)-12
      const art=imgs[serial%4===1?'interlude_night_tavern':'interlude_night_cottage']
      if(art){
        // Reuse the capital's original night sprites as outer houses, not
        // obstacles. Anchor their entire silhouettes beyond the lane.
        const scale=(z-a)/art.width,w=Math.round(art.width*scale),h=Math.round(art.height*scale)
        const x=Math.round(a),y=Math.round(yAt((a+z)/2)+north-h)
        dot(c,Math.round((a+z)/2),Math.round(yAt((a+z)/2)+north-9),w*.42,10,'#201e2b')
        // Alternate orientation in the narrow streets without crossing the
        // curb. All art is cached with the ground strip.
        if(serial%3===0){
          c.save();c.translate(x+w,y);c.scale(-1,1);c.drawImage(art,0,0,w,h);c.restore()
        }else c.drawImage(art,x,y,w,h)
      }else house(a,z,north-82,north,serial)
      if(serial%2===0){
        const south=Math.max(w,wz)+88
        house(a+18,z-12,south,south+64,serial+2,false)
      }
    }
    // Stone, tiled shop ridge and folded fabric give each side a distinct
    // silhouette. Roof and stock stay within their actual footprints.
    for(const b of ARCADE_BLOCKS){
      const {x0:a,x1:z,o0:lo,o1:hi,kind}=b
      if(!inView(a,z))continue
      if(kind==='shop'){
        // Continuous base: the seams are party walls, never new passages.
        slab(a,z,lo,hi,12,'#514750','#493d46')
        let x=a,serial=0
        while(x<z){
          const end=Math.min(z,x+82+Math.floor(seed(x,3,23)*28))
          house(x,end,lo,hi,serial+1)
          x=end;serial++
        }
      }else if(kind==='stock'){
        slab(a,z,lo,hi,9,'#776454','#493f41')
        const shades=[['#827e91','#b4aeb4'],['#6e8790','#a1b3af'],['#86545c','#b98782'],['#a18a66','#c3ad87']]
        for(let x=a+3;x<z-9;x+=18){
          const h=23+Math.round(seed(x,5,11)*11),w=Math.min(15,z-x-2)
          const [cloth,edge]=shades[Math.floor(seed(x,4,12)*shades.length)]
          slab(x,x+w,lo+2,hi-2,h,cloth,'#574852')
          surface(x+3,x+5,lo+2,hi-2,h+1,h+1,edge)
          surface(x+w-3,x+w-2,lo+2,hi-2,h+1,h+1,'#39343f')
          dot(c,x+w*.5,yAt(x+w*.5)+hi-2-h+4,w*.4,4,edge)
          dot(c,x+w*.5,yAt(x+w*.5)+hi-2-h+4,2,2,'#574852')
        }
      }else if(kind==='baskets'){
        slab(a,z,lo,hi,5,'#69564a','#453932')
        for(let row=0;row<2;row++)for(let x=a+13+row*10;x<z-10;x+=25){
          const y=yAt(x)+lo+(hi-lo)*(.26+row*.48)
          const radius=9+Math.floor(seed(x,row,11)*4)
          dot(c,x,y+3,radius+1,7,'#423629','#8d6a48')
          dot(c,x,y-3,radius,7,'#826141','#a18257')
          dot(c,x,y-4,radius-3,5,'#39473d')
          for(let k=0;k<5;k++){
            const px=x-6+k*3,py=y-6-Math.floor(seed(x,k+row*6,7)*8)
            c.fillStyle='#5d7657';c.fillRect(px,py,2,y-py)
            c.fillStyle=['#b18875','#bea47d','#a88baf'][Math.floor(seed(x,k,21)*3)]
            c.fillRect(px-2,py-2,5,4);c.fillStyle='#d1b99a';c.fillRect(px,py-1,1,1)
          }
        }
      }else{
        slab(a,z,lo,hi,6,'#776451','#423943')
        for(let x=a+3;x<z-5;x+=21)for(let o=lo+3;o<hi-4;o+=15){
          const end=Math.min(z-2,x+19),far=Math.min(hi-2,o+13)
          const h=14+Math.floor(seed(x,o,13)*8)
          const cloth=['#9b8277','#867f93','#798c89','#a28e68'][Math.floor(seed(x,o,31)*4)]
          slab(x,end,o,far,h,cloth,'#554650')
          surface(x+4,x+6,o,far,h+1,h+1,'#c0ab87')
          face(x+8,end-1,far,h-4,h-3,'#9e8980')
        }
      }
    }
    const g=ARCADE_GATE,w=arcadeWidth(g.x)+4
    if(inView(g.x-g.half,g.x+g.half)){
      slab(g.x-g.half,g.x+g.half,-w,g.gap-g.opening,24,'#8a776a','#4f4447')
      slab(g.x-g.half,g.x+g.half,g.gap+g.opening,w,24,'#8a776a','#4f4447')
      for(const [lo,hi] of [[-w,g.gap-g.opening],[g.gap+g.opening,w]])for(let o=lo+5;o<hi-3;o+=13){
        const far=Math.min(hi,o+10)
        surface(g.x-10,g.x+10,o,far,24,24,seed(g.x,o,92)>.6?'#9a897a':'#76685f')
        surface(g.x-10,g.x+10,far,Math.min(hi,far+2),24,24,'#51494b')
      }
      for(const o of [g.gap-g.opening,g.gap+g.opening])
        slab(g.x-17,g.x+17,o-4,o+4,36,'#a18b75','#67534e')
    }
    return
  }
  for(const raw of ARCADE_LAMPS){
    if(!inView(raw.x-225,raw.x+225))continue
    const lamp=arcadeLamp(raw,game.elapsed,yAt),edge=[]
    for(let i=0;i<=36;i++)edge.push(clipMarketRay(lamp,{x:lamp.x-lamp.half+2*lamp.half*i/36,y:lamp.farY},(x,y)=>game.arcadeOccluded(x,y)))
    const g=c.createRadialGradient(lamp.x,lamp.y,5,lamp.x,lamp.y,414)
    g.addColorStop(0,'#e9b85bba');g.addColorStop(.55,'#dca3587a');g.addColorStop(1,'#b57b4e50')
    poly(c,[[lamp.x,lamp.y],...edge.map(p=>[p.x,p.y])],g)
    dot(c,lamp.x,lamp.y,17,6,'#29232d')
    if(imgs.interlude_patrol){
      c.save();c.translate(Math.round(lamp.x),Math.round(lamp.y));c.scale(lamp.side,1)
      c.drawImage(imgs.interlude_patrol,0,144,144,144,-72,-110,144,144);c.restore()
    }else prop(c,imgs,'lamp',lamp.x,lamp.y,.48)
    dot(c,lamp.x,lamp.y,5,3,'#ffe7a6','#bd8e5a')
  }
  const g=ARCADE_GATE
  if(inView(g.x-90,g.x+90)){
    const open=game.arcadePhase>=g.opens,lo=g.gap-g.opening,hi=g.gap+g.opening
    if(!open){
      slab(g.x-g.half,g.x+g.half,lo,hi,21,'#977c5e','#5f4d46')
      for(let o=lo+5;o<hi;o+=8)poly(c,[q(g.x-11,o,22),q(g.x+11,o,22),q(g.x+11,o+3,22),q(g.x-11,o+3,22)],'#c0a377')
    }else slab(g.x+13,g.x+77,lo-7,lo+3,21,'#977c5e','#5f4d46')
    const x=g.x-42,y=yAt(x)+g.gap
    dot(c,x,y,10,5,'#29242e')
    c.fillStyle='#7e6651';c.fillRect(x-3,y-27,6,27)
    c.fillStyle=open?'#728d83':'#d6b378';c.fillRect(x-8,y-22,16,4)
  }
}

function paintMarketCrossing(c,game,bounds,imgs) {
  const {left,right}=bounds,yAt=x=>pathY(game.data.path,x)
  const inView=(x,pad=120)=>x>left-pad&&x<right+pad
  if(game.index>=7)for(const raw of MARKET_LAMPS) {
    if(!inView(raw.x,210))continue
    const lamp=marketLight(raw,yAt),edge=[]
    for(let i=0;i<=34;i++)edge.push(clipMarketRay(lamp,
      {x:lamp.x-lamp.half+2*lamp.half*i/34,y:lamp.farY},
      (x,y)=>game.marketOccluded(x,y)))
    const g=c.createRadialGradient(lamp.x,lamp.y,4,lamp.x,lamp.y,212)
    g.addColorStop(0,'#e9bc6c96');g.addColorStop(.6,'#db9e4d65');g.addColorStop(1,'#c8843635')
    poly(c,[[lamp.x,lamp.y],...edge.map(p=>[p.x,p.y])],g)
    // Narrow bright beam origin and a northern wool-clad inspector, not an
    // enemy that can be attacked. The visible fan does not pass through cover.
    const {x,y}=lamp
    dot(c,x,y,18,6,'#242632cc')
    if(imgs.interlude_patrol){
      c.save()
      c.translate(Math.round(x),Math.round(y))
      c.scale(lamp.side,1)
      // Raised-lantern pose from the existing occupied-city patrol artwork.
      c.drawImage(imgs.interlude_patrol,0,144,144,144,-72,-110,144,144)
      c.restore()
    }else{
      c.fillStyle='#303945';c.fillRect(x-9,y-27,18,24)
      c.fillStyle='#6d8190';c.fillRect(x-7,y-29,14,19)
      c.fillStyle='#a3a7a6';c.fillRect(x-8,y-39,16,10)
      prop(c,imgs,'lamp',x+14,y-5,.38)
    }
  }
  const {x}=game.waterCart,y=yAt(x)
  if(inView(x)){
    const l=x-WATER_CART.halfX,r=x+WATER_CART.halfX
    const q=(px,off,h=0)=>[px,yAt(px)+off-h]
    // The exact cart footprint, worn axle and two tall casks are the shadow.
    poly(c,[q(l,-15),q(r,-15),q(r,15),q(l,15)],'#302a30')
    poly(c,[q(l,-15,13),q(r,-15,13),q(r,15,13),q(l,15,13)],'#81715d')
    poly(c,[q(l,15,13),q(r,15,13),q(r,15),q(l,15)],'#544538')
    for(let u=l+6;u<r;u+=12)poly(c,[q(u,-14,13),q(u+1,15,13),q(u+2,15,11),q(u+1,-14,11)],'#584a40')
    for(const u of [x-37,x+37]){
      dot(c,u,yAt(u)+17,11,13,'#302a2b','#a58b68')
      dot(c,u,yAt(u)+17,3,4,'#b49a74')
      poly(c,[[u-9,yAt(u)+13],[u+10,yAt(u)+19],[u+9,yAt(u)+21],[u-10,yAt(u)+15]],'#a3896c')
      prop(c,imgs,'barrel',u,yAt(u)+3,.56)
    }
    prop(c,imgs,'barrel',x,y-3,.62)
    const hx=x,hy=yAt(x)+WATER_CART.handle
    poly(c,[[hx-18,hy],[hx+18,hy],[hx+18,hy-3],[hx-18,hy-3]],game.waterCart.engaged?'#ecd39b':'#a89174')
    poly(c,[[hx-17,hy],[hx-19,hy+26],[hx-15,hy+26],[hx-13,hy]],'#6d5543')
    poly(c,[[hx+15,hy],[hx+18,hy+26],[hx+22,hy+26],[hx+19,hy]],'#6d5543')
  }
  if(inView(FISH_STALL.left)){
    const {left:l,right:r,low:a,high:b}=FISH_STALL
    const q=(x,y,h=0)=>[x,yAt(x)+y-h]
    poly(c,[q(l,a),q(r,a),q(r,b),q(l,b)],'#2f3037')
    for(const xx of [l+6,r-6])for(const off of [a+4,b-4]){
      c.fillStyle='#655141';c.fillRect(xx-3,yAt(xx)+off-25,6,25)
    }
    poly(c,[q(l,a,27),q(r,a,27),q(r,b,27),q(l,b,27)],'#75624f')
    poly(c,[q(l,b,27),q(r,b,27),q(r,b,16),q(l,b,16)],'#544437')
    for(let off=a+3;off<b-4;off+=11)
      poly(c,[q(l+2,off,27),q(r-2,off,27),q(r-2,off+1,27),q(l+2,off+1,27)],'#a38a6e')
    // Irregular fish on separate wet boards, not a generic striped platform.
    for(let row=0;row<4;row++){
      const off=a+8+row*15,xx=l+8+Math.floor(seed(row,l,11)*8),len=24+Math.floor(seed(row,l,3)*10)
      const y=yAt(xx)+off-29
      poly(c,[[xx-3,y-4],[xx+3,y],[xx-2,y+5],[xx+9,y+3],[xx+len-5,y+4],[xx+len,y],[xx+len-4,y-3],[xx+9,y-3]],row%2?'#95a1a4':'#708d96')
      poly(c,[[xx+7,y-2],[xx+len-5,y-2],[xx+len-8,y],[xx+7,y+1]],'#c4c8c3')
      c.fillStyle='#33383d';c.fillRect(xx+len-5,y-1,2,2)
      c.fillStyle='#aaa294';c.fillRect(xx+4,y+5,14,1)
    }
    prop(c,imgs,'crate',r-8,yAt(r-8)+b+5,.30)
  }
  if(right>DYE_CLOTH.left-80&&left<DYE_CLOTH.right+80){
    const {left:l,right:r,low}=DYE_CLOTH,down=game.marketClothDown
    const q=(x,off,h=0)=>[x,yAt(x)+off-h]
    for(const xx of [l,r]){
      dot(c,xx,yAt(xx)+low,14,5,'#28242d')
      c.fillStyle='#5a473a';c.fillRect(xx-3,yAt(xx)+low-50,6,50)
      c.fillStyle='#a28a6e';c.fillRect(xx-2,yAt(xx)+low-48,2,45)
    }
    poly(c,[q(l,low,50),q(r,low,50),q(r,low,47),q(l,low,47)],'#b89b74')
    for(let xx=l+3;xx<r;xx+=17){
      const end=Math.min(xx+17,r),bottom=down?4+Math.floor(seed(xx,7,11)*5):37
      poly(c,[q(xx,low,46),q(end,low,46),q(end,low,bottom),q(xx,low,bottom+3)],xx%3?'#785662':'#664853')
      poly(c,[q(xx+2,low,44),q(xx+6,low,44),q(xx+6,low,bottom+5),q(xx+2,low,bottom+3)],'#a47b7f')
    }
    const px=218,py=yAt(px)+63
    dot(c,px,py,12,5,'#22212c')
    c.fillStyle='#765846';c.fillRect(px-4,py-32,8,32)
    c.fillStyle='#c8a57a';c.fillRect(px-9,py-27,18,4)
    c.beginPath();c.moveTo(px,py-26);c.lineTo(l,yAt(l)+low-50)
    c.strokeStyle='#ae9471';c.lineWidth=2;c.stroke()
  }
}

function paintOssuary(c,game,bounds,imgs) {
  const yAt=x=>pathY(game.data.path,x)
  const phase=game.index<2?0:game.index===2?game.ossuary:OSSUARY_STOPS.length
  for(const wall of OSSUARY_SCREENS) {
    if(wall.x<bounds.left-120||wall.x>bounds.right+120)continue
    const {x,half,gap,opening}=wall
    for(const [a,b] of [[-game.width-8,gap-opening],[gap+opening,game.width+8]]) {
      const l=x-half,r=x+half
      const p=(px,o,h=0)=>[px,yAt(px)+o-h]
      poly(c,[p(l,a),p(r,a),p(r,b),p(l,b)],'#24242e')
      poly(c,[p(l,a,19),p(l,b,19),p(l,b),p(l,a)],'#4d4a56')
      poly(c,[p(r,a,19),p(r,b,19),p(r,b),p(r,a)],'#494651')
      for(let off=a;off<b;off+=18) {
        const end=Math.min(b,off+17),h=17+Math.floor(seed(x,off,6)*7)
        const l=x-half,r=x+half
        const p=(px,o,dy=0)=>[px,yAt(px)+o-dy]
        poly(c,[p(l,off),p(r,off),p(r,end),p(l,end)],'#292731')
        poly(c,[p(l,off,h),p(l,end,h),p(l,end),p(l,off)],'#514d59')
        poly(c,[p(l,off,h),p(r,off,h),p(r,end,h),p(l,end,h)],'#85818a')
        poly(c,[p(r,off,h),p(r,end,h),p(r,end),p(r,off)],'#45434f')
        poly(c,[p(l+2,off+2,h),p(r-2,off+2,h),p(r-2,off+4,h),p(l+2,off+4,h)],'#b0a4a1')
        c.fillStyle='#635e68';c.fillRect(l+5,yAt(l)+off-h+5,8,3)
      }
    }
    // Stone wear in the middle of the opening traces the actual legal path.
    for(let off=gap-opening+4;off<gap+opening-4;off+=12) {
      const y=yAt(x)+off
      poly(c,[[x-half-8,y],[x+half+8,y-3],[x+half+8,y+3],[x-half-8,y+6]],'#6b6870')
    }
  }
  for(const gate of OSSUARY_GRILLES) {
    const x=gate.x, y=yAt(x)
    if(x<bounds.left-120||x>bounds.right+120)continue
    const closed=phase<gate.opens
    for(let off=-game.width;off<=game.width;off+=13) {
      const yy=y+off
      c.fillStyle='#272532';c.fillRect(x-10,yy,20,4)
      if(closed){
        poly(c,[[x-7,yy+2],[x+7,yy+4],[x+7,yy-27],[x-7,yy-29]],'#544e59')
        poly(c,[[x-7,yy-29],[x+7,yy-27],[x+7,yy-23],[x-7,yy-25]],'#97908a')
      }
    }
    // The unlocked iron leaf lies flush along the side recess.
    if(!closed){
      poly(c,[[x-7,y-99],[x+100,y-99],[x+100,y-108],[x-7,y-108]],'#77736f')
      for(let j=0;j<100;j+=13){
        c.fillStyle='#625d66';c.fillRect(x+j,y-135,4,30)
      }
    }
  }
  for(const [x,off] of [[-1195,-77],[-1105,-78],[-1035,78],[-765,77],[-635,70],[-535,-85]]) {
    if(x<bounds.left-90||x>bounds.right+90)continue
    const y=yAt(x)+off
    const shape=[[x-27,y-8],[x+15,y-18],[x+35,y-9],[x+31,y+5],[x-15,y+15],[x-30,y+6]]
    poly(c,shape,'#23252f')
    poly(c,shape.map(([a,b])=>[a,b-11]),'#66626d')
    poly(c,[[x-23,y-18],[x+13,y-26],[x+29,y-19],[x-13,y-9]],'#88808b')
    poly(c,[[x-5,y-19],[x+6,y-22],[x+12,y-18],[x+1,y-15]],'#9b866b')
  }
  for(const i of [0,3,8,11]) {
    const {x,y}=ossuaryPoint(i,yAt)
    if(x<bounds.left-90||x>bounds.right+90)continue
    dot(c,x,y+3,15,6,'#29252c')
    c.fillStyle='#6e655e';c.fillRect(x-5,y-25,10,25)
    c.fillStyle='#ac9b7e';c.fillRect(x-10,y-26,20,4)
    c.fillStyle='#4b4248';c.fillRect(x-9,y-22,18,2)
  }
  const lamp=game.cryptLamp??(game.index>2?ossuaryPoint(11,yAt):null)
  if(lamp){
    const {x,y}=lamp
    const pool=c.createRadialGradient(x,y-13,4,x,y-13,lamp.carried?126:220)
    pool.addColorStop(0,'#e4b46b65');pool.addColorStop(1,'#efbd7200')
    c.fillStyle=pool;c.fillRect(x-220,y-233,440,440)
    if(!lamp.carried){
      prop(c,imgs,'lamp',x,y-22,.48)
      dot(c,x,y-37,4,3,'#ffe6a3')
    }
  }
}

export function drawAssayWeight(c,x,y,load){
  const w=10+load*2
  c.fillStyle='#3a3038';c.fillRect(x-w/2,y-9,w,10)
  c.fillStyle='#b38b60';c.fillRect(x-w/2+1,y-11,w-2,4)
  c.fillStyle='#815c47';c.fillRect(x-w/2+1,y-7,w-2,7)
  c.fillStyle='#f0d49e'
  for(let j=0;j<load;j++)c.fillRect(x-(load-1)*2+j*4-1,y-5,2,3)
}

// Iron rails, tally desks and the two weighted plates share their exact
// collision geometry with the transfer hall. Cache the static material;
// only the moving trolley, points and shutters need per-frame drawing.
function paintMintTransfer(c,game,bounds,imgs,part){
  const state=game.mintState,yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const quad=(a,b,l,r,h=0)=>[q(a,l,h),q(b,l,h),q(b,r,h),q(a,r,h)]
  const visible=(a,b)=>a<bounds.right+90&&b>bounds.left-90
  const face=(a,b,l,r,h,top,side)=>{
    poly(c,quad(a,b,l,r),'#241d27')
    poly(c,[q(a,r,h),q(b,r,h),q(b,r),q(a,r)],side)
    poly(c,[q(b,l,h),q(b,r,h),q(b,r),q(b,l)],'#312a32')
    poly(c,quad(a,b,l,r,h),top)
  }
  if(part==='static'){
    for(const box of MINT_BLOCKS){
      const {x0:a,x1:b,o0:l,o1:r,kind}=box
      if(!visible(a,b))continue
      const h=kind==='pillar'?37:kind==='desk'?22:25
      face(a,b,l,r,h,kind==='desk'?'#887052':'#655960',kind==='desk'?'#504039':'#4c414b')
      if(kind==='desk'){
        // Ink-stained tally bench with ledger sheets, wax impressions and
        // shallow drawers underneath; the base is one solid body.
        for(let o=l+3;o<r-2;o+=12){
          const end=Math.min(r-2,o+10),col=seed(a,o,5)>.55?'#907451':'#806446'
          poly(c,quad(a+2,b-2,o,end,h+1),col)
          for(let x=a+9;x<b-12;x+=19){
            const grain=o+2+seed(x,o,3)*4
            poly(c,quad(x,x+9,grain,grain+1,h+2),'#a48a68')
          }
        }
        poly(c,quad(a+2,b-2,l+2,l+4,h+2),'#b89b72')
        poly(c,quad(a+2,b-2,r-4,r-2,h+2),'#b89b72')
        for(let x=a+8;x<b-11;x+=24){
          const o=l+9+seed(x,l,5)*Math.max(2,r-l-27)
          poly(c,quad(x,x+14,o,o+17,h+1),'#bdab88')
          for(let j=0;j<3;j++)poly(c,quad(x+2,x+10,o+3+j*4,o+4+j*4,h+2),'#6e5c51')
          if(seed(x,r,8)>.4)poly(c,quad(x+8,x+13,o+12,o+16,h+2),'#91534a')
        }
        // Coin stacks and an open fold of the register, all inside the
        // solid desk footprint.
        const mid=(a+b)/2
        for(let j=0;j<4;j++){
          const x=b-13-j*6,o=l+11+(j%2)*7
          dot(c,x,yAt(x)+o-h-2,4,2,'#b38b48')
          dot(c,x,yAt(x)+o-h-3,3,1.5,'#e2c176')
        }
        poly(c,[q(mid-15,r-27,h+2),q(mid,r-30,h+2),q(mid+16,r-27,h+2),q(mid+16,r-10,h+2),q(mid,r-13,h+2),q(mid-15,r-10,h+2)],'#d3c29e')
        poly(c,quad(mid-1,mid+1,r-29,r-13,h+3),'#7e5f4f')
        for(let j=0;j<3;j++){
          poly(c,quad(mid-12,mid-4,r-24+j*4,r-23+j*4,h+3),'#816a60')
          poly(c,quad(mid+4,mid+12,r-24+j*4,r-23+j*4,h+3),'#816a60')
        }
        for(let x=a+10;x<b-4;x+=22){
          poly(c,[q(x,r,h-5),q(x+17,r,h-5),q(x+17,r,4),q(x,r,4)],'#65503e')
          poly(c,[q(x+6,r,12),q(x+11,r,12),q(x+11,r,10),q(x+6,r,10)],'#c8a16d')
        }
      }else if(kind==='pillar'){
        for(let o=l+3;o<r-2;o+=14){
          poly(c,quad(a+3,b-3,o,Math.min(r-2,o+11),h+1),seed(a,o,7)>.5?'#887a76':'#74686d')
        }
        for(let x=a+3;x<b-2;x+=10)poly(c,[q(x,r,h),q(x+2,r,h),q(x+2,r,1),q(x,r,1)],'#80716c')
      }else{
        for(let x=a+4;x<b-3;x+=27){
          const z=Math.min(b-2,x+23)
          poly(c,quad(x,z,l+4,r-4,h+1),seed(x,l,6)>.5?'#75614d':'#8e7455')
          for(const o of [l+7,r-9])poly(c,quad(x,z,o,o+3,h+2),'#483b3d')
          poly(c,[q(x,r,h-2),q(z,r,h-2),q(z,r,4),q(x,r,4)],'#6c513f')
          poly(c,[q(x+7,r,h-6),q(x+13,r,h-6),q(x+13,r,h-12),q(x+7,r,h-12)],'#c3a475')
        }
      }
    }
    // Common rails and a genuine bifurcation. Their centreline is the
    // trolley centre used by the physics; sleepers are surface marks only.
    const rail=(start,end,side)=>{
      if(!visible(start,end))return
      for(let x=start;x<end;x+=18){
        const z=Math.min(end,x+18),o=mintRailOffset(x,side),to=mintRailOffset(z,side)
        if(!visible(x,z))continue
        poly(c,[q(x,o-23),q(z,to-23),q(z,to+23),q(x,o+23)],'#332b31')
        poly(c,[q(x+4,o-19),q(x+9,o-19),q(x+9,o+19),q(x+4,o+19)],'#79634e')
        for(const d of [-10,10]){
          poly(c,[q(x,o+d-2),q(z,to+d-2),q(z,to+d+2),q(x,o+d+2)],'#aa926f')
          poly(c,[q(x,o+d-2),q(z,to+d-2),q(z,to+d-1),q(x,o+d-1)],'#c7ae87')
        }
      }
    }
    rail(MINT_CART.start-57,MINT_CART.fork,-1)
    rail(MINT_CART.fork,MINT_CART.end+45,-1)
    rail(MINT_CART.fork,MINT_CART.end+45,1)
    // Each plate has a visible linkage to the gate it actually opens.
    for(const side of [-1,1]){
      const x=MINT_CART.end,o=side*MINT_CART.lane
      if(!visible(x-60,MINT_GATE.x))continue
      face(x-51,x+49,o-32,o+32,3,'#8b765a','#44373a')
      poly(c,quad(x-45,x+43,o-26,o+26,5),'#564a4a')
      for(let dx=-34;dx<38;dx+=12)poly(c,quad(x+dx,x+dx+3,o-21,o+21,6),'#98856e')
      for(const sign of [-1,1]){
        const off=o+sign*29
        poly(c,[q(x+48,off),q(MINT_GATE.x-13,off),q(MINT_GATE.x-13,off+3),q(x+48,off+3)],'#b39b77')
      }
    }
    return
  }
  // Rail switch position and locked/freed shoe.
  const sw=MINT_SWITCH,xsw=sw.x,osw=sw.offset
  if(visible(xsw-40,MINT_CART.fork+55)){
    face(xsw-12,xsw+12,osw-10,osw+10,6,'#947552','#50413b')
    poly(c,[q(xsw,osw,5),q(xsw+state.branch*16,osw-3,39),q(xsw+state.branch*16+4,osw-3,39),q(xsw+4,osw,5)],'#bb9c6a')
    const sx=xsw+state.branch*16
    poly(c,quad(sx-5,sx+9,osw-7,osw+3,40),mintSwitchFree(state)?'#f0c881':'#89715b')
    const start=MINT_CART.fork-14,end=MINT_CART.fork+62,o=mintRailOffset(end,state.branch)
    poly(c,[q(start,-5),q(end,o-5),q(end,o-2),q(start,-2)],'#e0b76b')
    poly(c,[q(start,5),q(end,o+5),q(end,o+8),q(start,8)],'#b58d54')
  }
  // The loaded plate depresses and its link visibly tightens. The idle
  // plate on the other branch stays at its original height.
  if(mintParked(state)&&visible(MINT_CART.end-54,MINT_GATE.x)){
    const x=MINT_CART.end,o=state.branch*MINT_CART.lane
    poly(c,quad(x-46,x+44,o-27,o+27,1),'#a89371')
    for(let dx=-34;dx<38;dx+=12)poly(c,quad(x+dx,x+dx+3,o-23,o+23,2),'#695b59')
    for(const d of [-29,29])poly(c,[q(x+48,o+d,1),q(MINT_GATE.x-13,o+d,2),q(MINT_GATE.x-13,o+d+3,2),q(x+48,o+d+3,1)],'#e1bb78')
  }
  const cx=state.cartX,co=mintRailOffset(cx,state.branch)
  if(visible(cx-50,cx+50)){
    const a=cx-MINT_CART.halfX,b=cx+MINT_CART.halfX,l=co-MINT_CART.halfO,r=co+MINT_CART.halfO
    dot(c,cx,yAt(cx)+co+4,39,13,'#211b26a0')
    for(const x of [a+10,b-10]){
      dot(c,x,yAt(x)+r,8,8,'#29242e')
      dot(c,x,yAt(x)+r,5,5,'#80706a')
      dot(c,x,yAt(x)+r,2,2,'#d1ad78')
    }
    face(a,b,l,r,10,'#8d7357','#493c3b')
    face(a+2,b-2,l+2,r-2,29,'#63513e','#6c523c')
    poly(c,quad(a+7,b-7,l+6,r-6,27),'#382e31')
    for(let i=0;i<3;i++)for(let j=0;j<3;j++){
      const x=a+8+i*18,o=l+8+j*10
      poly(c,quad(x,x+15,o,o+8,31-(i%2)*2),'#d2a75f')
      poly(c,quad(x+2,x+13,o+1,o+3,32-(i%2)*2),'#f0ce80')
      poly(c,[q(x,o+8,31-(i%2)*2),q(x+15,o+8,31-(i%2)*2),q(x+15,o+8,27),q(x,o+8,27)],'#896039')
    }
    for(const x of [a+1,b-4])poly(c,quad(x,x+3,l+1,r-1,31),'#b99a6f')
    poly(c,[q(a,r,24),q(b,r,24),q(b,r,20),q(a,r,20)],'#bba17b')
  }
  function gate(g,openOffsets){
    if(!visible(g.x-20,g.x+20))return
    const a=g.x-g.half,b=g.x+g.half,w=game.widthAt(g.x)+6
    const offsets=g===MINT_GATE?[-g.gap,g.gap]:[0]
    let at=-w
    for(const o of offsets){
      const l=o-g.opening,r=o+g.opening
      for(let pos=at;pos<l;pos+=17){
        const end=Math.min(l,pos+17)
        face(a,b,pos,end,25,seed(g.x,pos,3)>.5?'#7d6d68':'#665a61','#4a414c')
        poly(c,quad(a+2,b-2,pos+2,Math.min(end,pos+4),26),'#9e8b78')
      }
      face(a-3,b+3,l-4,l+3,41,'#b09a78','#615045')
      face(a-3,b+3,r-3,r+4,41,'#b09a78','#615045')
      if(!openOffsets.includes(o)){
        poly(c,quad(a,b,l,r,42),'#b09a78')
        for(let p=l+4;p<r;p+=9)
          face(a+4,b-4,p,Math.min(r,p+5),36,'#a38e6c','#705947')
        poly(c,quad(a,b,l,r,10),'#635042')
      }else{
        // Cut away the raised overhead grate in the overhead camera:
        // show the catches resting on the posts, not a false wall over
        // the gap where the player's feet really pass.
        for(const end of [l,r]){
          poly(c,quad(a-3,b+3,end-5,end+5,44),'#d6b98b')
          poly(c,quad(a-2,b+2,end-3,end+3,39),'#695447')
        }
        poly(c,quad(a+1,b-1,l+5,r-5,0),'#ad96573d')
        for(const end of [l+6,r-6])
          poly(c,quad(a-9,b+9,end-1,end+1,0),'#d5b679')
      }
      at=r
    }
    for(let pos=at;pos<w;pos+=17){
      const end=Math.min(w,pos+17)
      face(a,b,pos,end,25,seed(g.x,pos,3)>.5?'#7d6d68':'#665a61','#4a414c')
      poly(c,quad(a+2,b-2,pos+2,Math.min(end,pos+4),26),'#9e8b78')
    }
  }
  gate(MINT_GATE,mintParked(state)?[state.branch*MINT_GATE.gap]:[])
  gate(MINT_EXIT_GATE,state.phase>=9?[0]:[])
  if(visible(-1140,-1100)){
    face(-1131,-1109,-43,-27,8,'#786548','#4f3e36')
    poly(c,quad(-1132,-1108,-40,-37,state.phase>=9?31:18),'#c2a475')
  }
}
function paintAssay(c,game,bounds){
  if(bounds.left>STAIR_GATE.x+80||bounds.right<STAIR_WEIGHTS[2].x-55)return
  const yAt=x=>pathY(game.data.path,x), gate=stairPoint(STAIR_GATE,yAt)
  const fill=(x,y,w,h,t)=>{c.fillStyle=t;c.fillRect(x,y,w,h)}
  const open=game.stairOpen, x=gate.x
  // Flanking walls physically close both edges. The shutter only lifts at balance.
  const top=gate.y-STAIR_GATE.opening, bottom=gate.y+STAIR_GATE.opening
  for(const [a,b] of [[yAt(x)-game.width-8,top],[bottom,yAt(x)+game.width+8]]){
    fill(x-13,a-19,26,b-a+19,'#48414a')
    fill(x-13,a-19,18,b-a,'#7a6b69')
    fill(x-10,a-18,14,b-a-1,'#66585c')
    for(let y=a-8;y<b-13;y+=11)fill(x-12,y,18,1,'#9c8a7c')
  }
  fill(x-10,top,20,bottom-top,'#655249')
  fill(x-7,top,14,bottom-top,'#897665')
  for(const y of [top,bottom]){
    fill(x-17,y-42,31,43,'#3d343b')
    fill(x-17,y-42,23,6,'#a58a71')
    fill(x-10,y-33,5,30,'#756875')
  }
  const lift=open?40:3
  for(let y=top+3;y<bottom;y+=8){
    fill(x-8,y-lift,16,4,'#352e3b')
    fill(x-8,y-lift,12,2,'#9c8274')
  }
  fill(x-11,top-lift,4,bottom-top,'#ac8c6e')
  fill(x+7,top-lift,4,bottom-top,'#66525b')

  const {x:px,y}=stairPoint(STAIR_PAN,yAt)
  const state=game.stair
  const mask=game.index>3?3:state.mask
  const load=stairWeight(mask)
  const lean=Math.sign(load-STAIR_LOAD)*9
  dot(c,px,y+5,32,8,'#352d37')
  fill(px-4,y-38,8,41,'#76616a')
  fill(px-28,y-30+lean,4,24,'#ae8b68')
  fill(px+25,y-30-lean,4,24,'#ae8b68')
  poly(c,[[px-29,y-33+lean],[px+29,y-33-lean],[px+29,y-29-lean],[px-29,y-29+lean]],'#bb976e')
  fill(px-43,y-7+lean,31,5,'#ad8966')
  fill(px+13,y-7-lean,29,5,'#ad8966')
  drawAssayWeight(c,px+27,y-7-lean,STAIR_LOAD)
  let stack=0
  for(const [id,w] of STAIR_WEIGHTS.entries()){
    const slot=stairPoint(w,yAt)
    dot(c,slot.x,slot.y,14,6,'#39313b')
    fill(slot.x-11,slot.y-3,22,4,'#725e5b')
    if(mask & (1<<id))drawAssayWeight(c,px-27,y-7+lean-(stack++)*9,w.load)
    else if(state.carry!==id)drawAssayWeight(c,slot.x,slot.y-2,w.load)
  }
}
// High hill watch: ochre granite, broken slate eaves and two bronze
// signal bells. Only the authored foundation rectangles obstruct movement.
function paintTwinWatch(c,game,bounds,part,time){
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const r=(a,z,l,u,h=0)=>[q(a,l,h),q(z,l,h),q(z,u,h),q(a,u,h)]
  const visible=(a,z)=>a<bounds.right+120&&z>bounds.left-120
  const slab=(a,z,l,u,h,top,side)=>{
    poly(c,r(a,z,l,u),'#272c2e')
    poly(c,[q(a,u,h),q(z,u,h),q(z,u),q(a,u)],side)
    poly(c,[q(z,l,h),q(z,u,h),q(z,u),q(z,l)],'#414142')
    poly(c,r(a,z,l,u,h),top)
  }
  if(part==='static'){
    // Moss and tiny flat slate fragments on the exposed upland footpaths.
    for(let x=-3520;x<-895;x+=31){
      if(!visible(x,x+29))continue
      const o=(seed(x,14,3)>.5?1:-1)*(166+seed(x,8,4)*40)
      if(Math.abs(o)>watchWidth(x)-12||WATCH_BLOCKS.some(b=>x>b.x0-16&&x<b.x1+16&&o>b.o0-8&&o<b.o1+8))continue
      const w=6+seed(x,o,5)*13
      poly(c,[q(x,o),q(x+w,o-3),q(x+w+3,o+4),q(x+2,o+6)],seed(x,o,1)>.49?'#77776a':'#5c675e')
      if(seed(x,o,9)>.71)poly(c,[q(x+2,o+3),q(x+w,o+1),q(x+w-1,o+3),q(x+4,o+5)],'#929284')
    }
    for(const {x0:a,x1:z,o0:l,o1:u,kind} of WATCH_BLOCKS){
      if(!visible(a,z))continue
      if(kind==='watchhouse'){
        slab(a,z,l,u,37,'#777a72','#595c56')
        // Granite courses and irregular arrow slits, with a collapsed roof.
        for(let h=4;h<35;h+=10)for(let x=a+(h%20)*2;x<z;x+=25){
          const v=Math.min(z,x+23),col=['#7e7e6e','#72776b','#656b63','#919179'][Math.floor(seed(x,h,6)*4)]
          poly(c,[q(x,u,h+8),q(v,u,h+8),q(v,u,h),q(x,u,h)],col)
          if(seed(x,h,8)>.76)poly(c,[q(x+3,u,h+7),q(v-3,u,h+7),q(v-3,u,h+6),q(x+3,u,h+6)],'#a4a38a')
        }
        const mid=(l+u)/2
        const height=o=>38+30*(1-Math.abs(o-mid)/((u-l)/2))
        for(let row=0;row<10;row++){
          const o=l+row*(u-l)/10,oe=l+(row+1)*(u-l)/10
          for(let x=a-(row%2)*11;x<z;x+=23){
            const x0=Math.max(a,x),v=Math.min(z,x+22)
            if(v<=x0)continue
            const broken=seed(x,row,5)>.88,col=broken?'#303637':['#585e5b','#68726e','#727976','#494e50'][Math.floor(seed(x,row,3)*4)]
            poly(c,[q(x0,o,height(o)),q(v,o,height(o)),q(v,oe,height(oe)),q(x0,oe,height(oe))],col)
            poly(c,[q(x0,oe-1,height(oe-1)),q(v,oe-1,height(oe-1)),q(v,oe,height(oe)),q(x0,oe,height(oe))],'#353d3d')
            if(broken)poly(c,[q(x0+3,o+1,height(o+1)),q(Math.min(v,x0+8),o+2,height(o+2)),q(Math.min(v,x0+6),oe-2,height(oe-2)),q(x0+1,oe-1,height(oe-1))],'#897b65')
          }
        }
        poly(c,r(a,z,mid-3,mid+3,68),'#8f8e7f')
        for(let x=a+40;x<z-10;x+=82){
          poly(c,[q(x,u,30),q(x+9,u,30),q(x+9,u,10),q(x,u,10)],'#252b2b')
          poly(c,[q(x-3,u,31),q(x+12,u,31),q(x+12,u,28),q(x-3,u,28)],'#a4a18c')
        }
        const tower=a+70
        slab(tower-19,tower+23,mid-14,mid+15,81,'#888978','#5d635a')
        for(let h=40;h<79;h+=8)for(let dx=-17;dx<21;dx+=13){
          const v=Math.min(tower+21,tower+dx+12)
          poly(c,[q(tower+dx,mid+15,h+7),q(v,mid+15,h+7),q(v,mid+15,h),q(tower+dx,mid+15,h)],seed(dx,h,8)>.5?'#777d70':'#676e64')
        }
        poly(c,r(tower-22,tower+26,mid-17,mid+18,84),'#a5a18b')
        poly(c,r(tower-16,tower+20,mid-12,mid+13,85),'#353b3b')
        for(const dx of [-21,-3,15]){
          slab(tower+dx,tower+dx+9,mid+10,mid+18,93,'#a3a58f','#6d7568')
          slab(tower+dx,tower+dx+9,mid-17,mid-9,93,'#a3a58f','#6d7568')
        }
      }else{
        // Footprint is unchanged: foundation stones touch every edge of
        // the real blocking slab. Fallen cairns have irregular stacked
        // stones and a broad base; the surviving walls have a second course.
        slab(a,z,l,u,7,'#666e61','#444e47')
        for(let o=l+2;o<u-1;o+=21){
          for(let x=a+(Math.floor(o/21)%2)*8-8;x<z;x+=23){
            const x0=Math.max(a,x),v=Math.min(z,x+22),oe=Math.min(u,o+20)
            if(v<x0+3||oe<o+3)continue
            const n=seed(x,o,11),h=kind==='wall'?22+Math.floor(n*8):10+Math.floor(n*19)
            const col=['#6c7568','#8e8c76','#7c8270','#59675e'][Math.floor(seed(x,o,3)*4)]
            poly(c,[q(x0,o+3,h),q(Math.min(v,x0+5),o,h),q(v-1,o+2,h),q(v,oe-2,h),
              q(Math.max(x0,v-5),oe,h),q(x0,oe-3,h)],col)
            poly(c,[q(x0,oe-3,h),q(Math.max(x0,v-5),oe,h),q(v,oe-2,h),q(v,oe-2,5),
              q(Math.max(x0,v-5),oe,5),q(x0,oe-3,5)],'#505a51')
            poly(c,[q(v-1,o+2,h),q(v,oe-2,h),q(v,oe-2,5),q(v-1,o+2,5)],'#434e48')
            poly(c,[q(x0+2,o+3,h),q(v-3,o+3,h),q(v-4,o+5,h),q(x0+2,o+5,h)],'#a6a18a')
            if(kind==='wall'&&n>.44){
              poly(c,[q(x0+3,o+4,h+7),q(v-3,o+4,h+7),q(v-2,oe-3,h+7),q(x0+2,oe-3,h+7)],'#8c8d79')
              poly(c,[q(x0+2,oe-3,h+7),q(v-2,oe-3,h+7),q(v-2,oe-3,h),q(x0+2,oe-3,h)],'#676e61')
            }
          }
        }
      }
    }
  }
  for(const b of WATCH_BELLS){
    if(!visible(b.x-40,b.x+40))continue
    const x=b.x,o=b.o
    if(part==='static'){
      // The narrow trestle does not make a blocking footprint over the rope.
      poly(c,r(x-37,x+37,o-18,o+16),'#747b6e')
      for(const dx of [-32,32]){
        slab(x+dx-5,x+dx+5,o-9,o+8,113,'#9d957d','#625e51')
        poly(c,r(x+dx-8,x+dx+8,o-12,o+12,5),'#a29a83')
        for(let h=17;h<105;h+=25)
          poly(c,[q(x+dx-4,o+8,h),q(x+dx+4,o+8,h),q(x+dx+4,o+8,h+3),q(x+dx-4,o+8,h+3)],'#504d42')
      }
      poly(c,r(x-39,x+39,o-12,o+12,115),'#806b52')
      poly(c,r(x-40,x+40,o-12,o-7,116),'#b19b72')
      for(const side of [-1,1]){
        poly(c,[q(x+side*29,o+7,107),q(x+side*9,o+7,91),q(x+side*9,o+7,86),q(x+side*29,o+7,102)],'#5a4d3c')
      }
      poly(c,r(x-46,x+46,o-21,o+19,121),'#58625c')
      poly(c,r(x-46,x+46,o-21,o-16,122),'#939883')
      for(let dx=-42;dx<44;dx+=14)poly(c,r(x+dx,x+dx+3,o-17,o+14,121),'#3b4947')
    }else{
      const age=game.watchBellAt===null?99:game.elapsed-game.watchBellAt
      const chosen=game.watch.rung&&game.watch.bell===b.side
      const swing=chosen&&age<1.2&&time>0?Math.sin(age*20)*Math.max(0,1-age/1.2)*7:0
      const bx=x+swing
      poly(c,[q(bx-4,o,113),q(bx+4,o,113),q(bx+4,o,108),q(bx-4,o,108)],'#3a3630')
      poly(c,[q(bx-10,o,108),q(bx+10,o,108),q(bx+16,o,92),q(bx+22,o,86),q(bx+22,o,81),q(bx-22,o,81),q(bx-22,o,86),q(bx-16,o,92)],chosen?'#d1b777':'#af9560')
      poly(c,[q(bx-7,o,106),q(bx-2,o,106),q(bx-8,o,86),q(bx-15,o,86)],'#ecd49b')
      poly(c,[q(bx+6,o,105),q(bx+10,o,103),q(bx+19,o,87),q(bx+14,o,86)],'#80734e')
      poly(c,[q(bx-22,o,84),q(bx+22,o,84),q(bx+22,o,81),q(bx-22,o,81)],'#6d563b')
      dot(c,bx,yAt(bx)+o-81,22,4,'#39372f')
      dot(c,bx,yAt(bx)+o-75,5,5,'#9c8151')
      c.strokeStyle='#75664e';c.lineWidth=3
      c.beginPath();c.moveTo(bx,yAt(bx)+o-75);c.lineTo(x,yAt(x)+o);c.stroke()
      c.strokeStyle='#b8a177';c.lineWidth=1
      c.beginPath();c.moveTo(bx-1,yAt(bx)+o-75);c.lineTo(x-1,yAt(x)+o);c.stroke()
      dot(c,x,yAt(x)+o,5,3,chosen?'#ddc38b':'#b6a078')
      if(chosen&&age<1.7&&time>0){
        c.save();c.globalAlpha=Math.max(0,1-age/1.7)*.38;c.strokeStyle='#e3c382';c.lineWidth=2
        c.beginPath();c.ellipse(x,yAt(x)+o,24+age*142,12+age*92,0,0,Math.PI*2);c.stroke();c.restore()
      }
    }
  }
}

// Repair shed: charred plaster, uneven blackened slats and iron rails.
// The drain and the sliding plank share the collision footprint.
function paintMenderYard(c,game,bounds,part){
  const yAt=x=>pathY(game.data.path,x),b=MENDER_BRIDGE
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const r=(a,z,l,u,h=0)=>[q(a,l,h),q(z,l,h),q(z,u,h),q(a,u,h)]
  const visible=(a,z)=>a<bounds.right+100&&z>bounds.left-100
  const slab=(a,z,l,u,h,top,side)=>{
    poly(c,r(a,z,l,u),'#242028')
    poly(c,[q(a,u,h),q(z,u,h),q(z,u),q(a,u)],side)
    poly(c,[q(z,l,h),q(z,u,h),q(z,u),q(z,l)],'#322c33')
    poly(c,r(a,z,l,u,h),top)
  }
  if(part==='static'){
    // Torn offcuts flat against the ash, not collision-shaped decoration.
    for(let x=-6320;x<-4010;x+=37){
      if(!visible(x,x+37))continue
      const side=seed(x,21,3)>.5?1:-1,o=side*(182+seed(x,12,7)*45)
      if(x>=b.left-35&&x<=b.right+42||MENDER_BLOCKS.some(k=>x>=k.x0-15&&x<=k.x1+15&&o>=k.o0-10&&o<=k.o1+10))continue
      const n=7+seed(x,8,1)*16
      if(seed(x,3,4)>.54){
        const color=['#65515a','#6c645e','#706159','#526468'][Math.floor(seed(x,9,12)*4)]
        poly(c,[q(x,o),q(x+n,o-3),q(x+n+6,o+5),q(x+3,o+7)],color)
        poly(c,[q(x+3,o+2),q(x+n,o),q(x+n,o+2),q(x+5,o+4)],'#958477')
      }else{
        poly(c,[q(x,o),q(x+n,o-2),q(x+n+5,o+3),q(x-4,o+4)],'#37333b')
      }
    }
    for(const {x0:a,x1:z,o0:l,o1:u,kind} of MENDER_BLOCKS){
      if(!visible(a,z))continue
      if(kind==='shed'){
        slab(a,z,l,u,34,'#70605a','#473a3c')
        const mid=(l+u)/2
        const height=o=>34+35*(1-Math.abs(o-mid)/((u-l)/2))
        const roof=['#635053','#57484a','#493e44','#72605b','#433840']
        for(let row=0;row<12;row++){
          const o=l+row*(u-l)/12,oe=l+(row+1)*(u-l)/12
          for(let x=a-(row%2)*11;x<z;x+=22){
            const x0=Math.max(a,x),v=Math.min(z,x+21)
            if(v<=x0)continue
            const broken=seed(x,row,7)>.91
            poly(c,[q(x0,o,height(o)),q(v,o,height(o)),q(v,oe,height(oe)),q(x0,oe,height(oe))],broken?'#292730':roof[Math.floor(seed(x,row,9)*roof.length)])
            poly(c,[q(x0,oe-1,height(oe-1)),q(v,oe-1,height(oe-1)),q(v,oe,height(oe)),q(x0,oe,height(oe))],'#342e36')
            if(broken)poly(c,[q(x0+2,o+1,height(o+1)),q(Math.min(v,x0+8),o+1,height(o+1)),q(Math.min(v,x0+4),oe-1,height(oe-1)),q(x0+1,oe-1,height(oe-1))],'#896e5d')
          }
        }
        const chimney=a+87,co=mid+18
        slab(chimney-7,chimney+12,co-8,co+9,86,'#a48a76','#584b47')
        poly(c,r(chimney-10,chimney+15,co-10,co+11,88),'#ba9e86')
        poly(c,r(chimney-5,chimney+10,co-5,co+6,89),'#2e2730')
        poly(c,r(a,z,mid-3,mid+3,69),'#917a68')
        for(let x=a+37;x<z-12;x+=73){
          poly(c,[q(x,u,26),q(x+23,u,26),q(x+23,u,10),q(x,u,10)],'#1f2028')
          poly(c,[q(x+3,u,24),q(x+20,u,24),q(x+20,u,22),q(x+3,u,22)],'#b09672')
          poly(c,[q(x+11,u,24),q(x+13,u,24),q(x+13,u,10),q(x+11,u,10)],'#655149')
        }
        for(let x=a+9;x<z-12;x+=41){
          poly(c,[q(x,u,32),q(x+6,u,32),q(x+6,u,0),q(x,u,0)],'#2d272f')
          poly(c,[q(x+8,u,29),q(x+17,u,29),q(x+31,u,3),q(x+25,u,3)],'#8b7566')
        }
      }else if(kind==='wall'){
        slab(a,z,l,u,18,'#88786d','#55494a')
        for(let o=l+4;o<u-1;o+=14)poly(c,r(a+3,z-3,o,Math.min(u,o+11),18),seed(a,o,9)>.5?'#9b8a78':'#72635b')
      }else{
        slab(a,z,l,u,5,'#66524b','#45373b')
        const cloth=['#82605c','#9d866c','#536c70','#735763','#a98a69']
        if(kind==='rack'){
          // Low wooden drying frames, a ripped cloth and a row of
          // cylindrical bolts. Their base is the existing blocked rectangle.
          for(const o of [l+6,u-6]){
            for(const x of [a+4,z-6])slab(x,x+4,o-2,o+2,32,'#9c795c','#4f3d3a')
            poly(c,r(a+3,z-3,o-2,o+2,32),'#c19a70')
            poly(c,r(a+3,z-3,o-2,o+2,9),'#765742')
          }
          for(let x=a+8;x<z-7;x+=20){
            const v=Math.min(z-4,x+15),off=l+9+seed(x,l,2)*11,hi=u-8-seed(x,u,3)*14
            const col=cloth[Math.floor(seed(x,l,6)*cloth.length)]
            if(seed(x,l,7)>.22){
              poly(c,[q(x,off,28),q(v,off,27),q(v,hi,8),q(x+Math.min(4,v-x),hi-7,7),q(x,hi,10)],col)
              poly(c,[q(x+2,off,29),q(x+4,off,28),q(x+4,hi-7,9),q(x+2,hi-10,9)],'#b29b83')
              for(let o=off+10;o<hi-7;o+=17)poly(c,[q(x+4,o,22),q(v-2,o-1,22),q(v-2,o+1,22),q(x+4,o+2,22)],'#4e40495d')
            }
            // Rolled hem resting on the straw-dark drying bed.
            const y=yAt(x)+hi-7
            dot(c,x+7,y,7,4,'#3e3036')
            dot(c,x+7,y-3,6,3,col)
            dot(c,x+7,y-3,2,1,'#c2a78c')
          }
        }else{
          for(let x=a+4;x<z-4;x+=19){
            const v=Math.min(z-3,x+16),k=seed(x,u,4),o=l+5+k*6,h=13+Math.floor(k*8)
            const col=cloth[Math.floor(seed(x,l,6)*cloth.length)]
            slab(x,v,o,u-3,h,col,'#51424a')
            for(let t=4;t<h-2;t+=4)poly(c,[q(x+1,u-3,t),q(v-1,u-3,t),q(v-1,u-3,t+1),q(x+1,u-3,t+1)],'#a88f7e')
            poly(c,r(x+4,Math.min(v,x+7),o+2,u-4,h+1),'#c8b298')
          }
        }

      }
    }
    if(visible(b.left,b.right)){
      poly(c,r(b.left,b.right,-268,268),'#20232b')
      poly(c,r(b.left+9,b.right-9,-268,268),'#30373a')
      for(let o=-254;o<260;o+=11){
        const d=seed(o,7,3)*43,x=b.left+12+seed(o,3,4)*21
        poly(c,[q(x,o),q(x+21+d,o-2),q(x+24+d,o),q(x-2,o+2)],seed(o,13,2)>.6?'#4b5b55':'#3b4849')
        if(seed(o,2,6)>.77)poly(c,[q(x+3,o+3),q(x+15,o+2),q(x+15,o+3),q(x+1,o+4)],'#69746b')
      }
      for(const x of [b.left-7,b.right+3]){
        poly(c,r(x-4,x+6,-260,260),'#8c7770')
        poly(c,r(x-1,x+2,-260,260),'#312e34')
        for(let o=-255;o<260;o+=22)poly(c,r(x-6,x+8,o,o+3),'#b29a82')
      }
      for(const x of [b.left-20,b.right+12]){
        for(let o=-260;o<260;o+=18){
          const col=seed(x,o,3)>.5?'#6a625c':'#5b5353'
          poly(c,r(x-3,x+8,o,Math.min(o+16,260)),col)
          poly(c,r(x-1,x+6,o+1,Math.min(o+3,260)),'#8b7e6f')
        }
      }
      for(const x of [b.left-13,b.right+5]){
        poly(c,r(x-3,x+7,b.to-b.half,b.to+b.half),'#bd9f70')
        poly(c,r(x-2,x+5,b.to-b.half+4,b.to+b.half-4),'#604d43')
      }
    }
  }else if(visible(b.left,b.right)){
    const o=game.menderState.offset,l=o-b.half,u=o+b.half
    slab(b.left-12,b.right+12,l,u,5,'#ae8f68','#775b46')
    for(let x=b.left-9;x<b.right+10;x+=13){
      poly(c,r(x,Math.min(x+11,b.right+11),l+3,u-3,5),seed(x,8,4)>.52?'#b69b78':'#90775a')
      poly(c,r(x,x+2,l+5,u-5,5),'#4c403b')
      const g=l+9+seed(x,8,11)*(u-l-23)
      poly(c,r(x+4,Math.min(x+6,b.right+11),g,Math.min(u-7,g+14),5),'#715943')
      for(const o0 of [l+7,u-7])dot(c,x+6,yAt(x+6)+o0-5,1.8,1.4,'#343138')
    }
    for(const x of [b.left-7,b.right+7]){
      poly(c,r(x-4,x+4,l+1,u-1,6),'#494044')
      for(const o0 of [l+4,u-4])dot(c,x,yAt(x)+o0-2,5,4,'#2b2930')
    }
    // The west handle can be reached from the bank, not from the drain.
    poly(c,[q(b.handle-8,o-12,16),q(b.handle+21,o-12,16),q(b.handle+21,o-9,16),q(b.handle-8,o-9,16)],'#d2ae78')
    poly(c,[q(b.handle-8,o+10,16),q(b.handle+21,o+10,16),q(b.handle+21,o+13,16),q(b.handle-8,o+13,16)],'#d2ae78')
    poly(c,[q(b.handle-8,o-12,16),q(b.handle-4,o-12,16),q(b.handle-4,o+13,16),q(b.handle-8,o+13,16)],'#b28d5c')
  }
}
// The textile quarter is painted from the exact footprint data. Low woven
// partitions and the dye trough read differently from the soot-blackened
// loom house. Their obstructing bases, not decorative edges, define cover.
function paintTextileQuarter(c,game,bounds,imgs,part){
  const yAt=x=>pathY(game.data.path,x),phase=game.textilePhase
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const visible=(a,b)=>a<bounds.right+100&&b>bounds.left-100
  const quad=(a,b,l,r,h=0)=>[q(a,l,h),q(b,l,h),q(b,r,h),q(a,r,h)]
  function slab(a,b,l,r,h,top,side){
    poly(c,quad(a,b,l,r),'#241f26')
    poly(c,[q(a,r,h),q(b,r,h),q(b,r),q(a,r)],side)
    poly(c,[q(b,l,h),q(b,r,h),q(b,r),q(b,l)],'#393139')
    poly(c,quad(a,b,l,r,h),top)
  }
  if(part==='blocks'){
  // The worn cart wheels and dye-stained stones distinguish usable routes
  // without putting new signs or map labels in the HUD.
  for(const [start,end,side] of [[-3365,-2805,-1],[-3365,-2805,1],[-2125,-1535,-1],[-2125,-1535,1]]){
    if(!visible(start,end))continue
    for(let x=start;x<end;x+=32){
      if(!visible(x,x+32))continue
      const o=side*165+(seed(x,side,23)-.5)*8
      poly(c,[q(x,o-9),q(x+26,o-8),q(x+31,o+6),q(x+3,o+9)],seed(x,side,3)>.58?'#544e55':'#4c474f')
      if(seed(x,side,5)>.44)poly(c,[q(x+3,o-6),q(x+22,o-5),q(x+19,o-3),q(x+4,o-4)],'#615a61')
      if(side===1&&seed(x,side,8)>.43)poly(c,[q(x+1,o+12),q(x+29,o+10),q(x+30,o+12),q(x+1,o+15)],'#3f3a41')
    }
  }
  for(const b of TEXTILE_BLOCKS){
    const {x0:a,x1:z,o0:l,o1:r,kind}=b
    if(!visible(a,z))continue
    if(kind==='loom'){
      // Loom-house walls, beams and long pitch-black roof with broken tiles.
      slab(a,z,l,r,32,'#524852','#392f35')
      const mid=(l+r)/2
      poly(c,[q(a,l,34),q(z,l,34),q(z,mid,66),q(a,mid,66)],'#55464a')
      poly(c,[q(a,mid,66),q(z,mid,66),q(z,r,34),q(a,r,34)],'#342a33')
      const height=o=>34+32*(1-Math.abs(o-mid)/((r-l)/2))
      const slate=['#67575b','#51464e','#5b4b52','#413843','#766667']
      // Individual worn tiles follow the two roof slopes; the staggered
      // seams and small areas of missing slate reveal the charred timber.
      for(let row=0;row<12;row++){
        const o=l+row*(r-l)/12,oe=l+(row+1)*(r-l)/12
        for(let x=a-(row%2)*10;x<z;x+=20){
          const u=Math.max(a,x),v=Math.min(z,x+19)
          if(v<=u||!visible(u,v))continue
          const broken=seed(x,row,17)>.93
          const color=broken?'#28252d':slate[Math.floor(seed(x,row,12)*slate.length)]
          poly(c,[q(u,o,height(o)),q(v,o,height(o)),q(v,oe,height(oe)),q(u,oe,height(oe))],color)
          poly(c,[q(u,oe-1,height(oe-1)),q(v,oe-1,height(oe-1)),q(v,oe,height(oe)),q(u,oe,height(oe))],'#342d36')
          if(broken)poly(c,[q(u+3,o+2,height(o+2)),q(Math.min(v,u+9),o+2,height(o+2)),q(Math.min(v,u+6),oe-1,height(oe-1)),q(u+3,oe-1,height(oe-1))],'#97806b')
        }
      }
      poly(c,[q(a,mid-3,65),q(z,mid-3,65),q(z,mid+3,65),q(a,mid+3,65)],'#a08a7a')
      // Two unequal vents and a capped chimney break the long roof silhouette.
      for(const [x,o,h] of [[a+93,mid-19,78],[z-96,mid+11,89]]){
        poly(c,[q(x-8,o-8,h),q(x+12,o-8,h),q(x+12,o+9,h),q(x-8,o+9,h)],'#8d7266')
        poly(c,[q(x-8,o+9,h),q(x+12,o+9,h),q(x+12,o+9,height(o+9)),q(x-8,o+9,height(o+9))],'#58464a')
        poly(c,[q(x+12,o-8,h),q(x+12,o+9,h),q(x+12,o+9,height(o+9)),q(x+12,o-8,height(o-8))],'#392f39')
        poly(c,[q(x-10,o-10,h+3),q(x+14,o-10,h+3),q(x+14,o+11,h+3),q(x-10,o+11,h+3)],'#b19a86')
      }
      // Sooty plaster and uneven timber braces along the south wall.
      for(let x=a+9;x<z-5;x+=25){
        const col=seed(x,r,6)>.52?'#6e5b58':'#5a484b'
        poly(c,[q(x,r,30),q(Math.min(z,x+21),r,30),q(Math.min(z,x+21),r,4),q(x,r,4)],col)
        if(seed(x,r,8)>.62)poly(c,[q(x+3,r,6),q(x+12,r,8),q(x+16,r,4),q(x+4,r,2)],'#9c8674')
      }
      for(let x=a+22;x<z-10;x+=47){
        poly(c,[q(x,r,31),q(x+5,r,31),q(x+5,r,0),q(x,r,0)],'#3c3035')
        poly(c,[q(x+5,r,29),q(x+8,r,29),q(x+8,r,3),q(x+5,r,3)],'#95806a')
      }
      // Burnt windows, uneven seams and the copper gutter at the eave.
      for(let x=a+45;x<z-20;x+=88){
        poly(c,[q(x,r,23),q(x+26,r,23),q(x+26,r,8),q(x,r,8)],'#1b1c25')
        poly(c,[q(x+2,r,20),q(x+24,r,20),q(x+24,r,17),q(x+2,r,17)],'#a77b55')
      }
      poly(c,[q(a,r,34),q(z,r,34),q(z,r,31),q(a,r,31)],'#857069')
    }else if(kind==='trough'){
      slab(a,z,l,r,12,'#78695d','#463b3c')
      // Three vats share a heavy stone surround. The dyes have settled to
      // different colours, with a dark scum line and broken ripples.
      const colors=['#344d59','#503844','#2f4e4b']
      const span=(z-a-28)/3
      for(let i=0;i<3;i++){
        const x0=a+12+i*span,x1=x0+span-9,col=colors[i]
        poly(c,quad(x0,x1,l+12,r-12,9),'#25262b')
        poly(c,quad(x0+3,x1-3,l+16,r-16,8),col)
        poly(c,[q(x0+3,l+16,8),q(x1-3,l+16,8),q(x1-3,l+20,8),q(x0+3,l+20,8)],'#1e3036')
        for(let x=x0+9;x<x1-8;x+=15){
          const o=l+23+seed(x,l,2)*(r-l-46),w=5+seed(x,i,9)*11
          poly(c,[q(x,o,8),q(x+w,o-2,8),q(x+w+3,o,8),q(x+3,o+2,8)],i===1?'#77545e':'#57777b')
        }
        if(i<2)poly(c,quad(x1+2,x1+8,l+8,r-8,12),'#a1907b')
      }
      for(let x=a+14;x<z-7;x+=22){
        const col=seed(x,r,8)>.5?'#8a7869':'#6c5b54'
        poly(c,quad(x,Math.min(z-2,x+20),r-11,r-1,12),col)
        poly(c,quad(x,Math.min(z-2,x+20),l+1,l+10,12),'#88796b')
      }
      poly(c,[q(a+4,r-5,12),q(z-4,r-5,12),q(z-4,r-2,12),q(a+4,r-2,12)],'#b29a80')
    }else if(kind==='screen'){
      // The heavy dyed rolls are laid across a low wooden frame. The
      // top-face layers remain readable from either bank.
      slab(a,z,l,r,8,'#655348','#403337')
      const colors=['#81545b','#9c755d','#527475','#72617e']
      for(let o=l;o<r;o+=24){
        const hi=Math.min(r,o+21),h=28+Math.floor(seed(a,o,7)*5)
        const col=colors[Math.abs(Math.floor(o/24))%4]
        poly(c,quad(a+2,z-2,o,hi,h),col)
        poly(c,[q(a+2,hi,h),q(z-2,hi,h),q(z-2,hi,8),q(a+2,hi,8)],'#4d3f45')
        poly(c,[q(z-2,o,h),q(z-2,hi,h),q(z-2,hi,8),q(z-2,o,8)],'#5e494a')
        poly(c,quad(a+4,z-4,o+2,Math.min(hi,o+4),h+1),'#c4a185')
        poly(c,quad(a+8,a+10,o+1,hi-1,h+1),'#b39a84')
        if(Math.abs(Math.floor(o/24))%3===0){
          poly(c,quad(a,z,o,o+4,h+2),'#a38a70')
          poly(c,[q(a,o,h+2),q(a+3,o,h+2),q(a+3,o,0),q(a,o,0)],'#4b3a38')
        }
      }
    }else{
      slab(a,z,l,r,18,'#74635b','#4f4144')
      const colors=['#a28162','#6d5c69','#766e58']
      for(let x=a+6;x<z-6;x+=19){
        const col=colors[Math.abs(Math.round(x/19))%3]
        poly(c,quad(x,x+14,l+3,r-3,20),col)
        poly(c,[q(x+4,l+3,21),q(x+7,l+3,21),q(x+7,r-3,21),q(x+4,r-3,21)],'#bda78a')
        poly(c,[q(x,r-3,20),q(x+14,r-3,20),q(x+14,r-3,4),q(x,r-3,4)],'#53433f')
        poly(c,[q(x+2,r-3,17),q(x+11,r-3,17),q(x+11,r-3,6),q(x+2,r-3,6)],col)
        poly(c,[q(x+4,r-3,15),q(x+9,r-3,15),q(x+9,r-3,9),q(x+4,r-3,9)],'#3b3034')
        poly(c,[q(x+5,r-3,14),q(x+8,r-3,14),q(x+8,r-3,10),q(x+5,r-3,10)],'#b29b7e')
        poly(c,[q(x+4,l+3,21),q(x+6,l+3,21),q(x+6,r-3,21),q(x+4,r-3,21)],'#d4b995')
      }
    }
  }
  }
  if(part==='gates')for(const g of TEXTILE_GATES){
    if(!visible(g.x-100,g.x+100))continue
    const a=g.x-g.half,b=g.x+g.half,w=game.widthAt(g.x)+7,lo=g.gap-g.opening,hi=g.gap+g.opening,open=phase>=g.opens
    for(const [l,r] of [[-w,lo],[hi,w]]){
      for(let o=l;o<r;o+=19){
        const end=Math.min(r,o+19)
        slab(a,b,o,end,24,seed(g.x,o,2)>.5?'#806b5f':'#6b5750','#504145')
        poly(c,quad(a+2,b-2,o+2,Math.min(end,o+4),25),'#a18a75')
      }
    }
    for(const o of [lo,hi]){
      slab(a-3,b+3,o-4,o+4,40,'#8e755d','#544139')
    }
    if(!open){
      poly(c,[q(a,lo,42),q(b,lo,42),q(b,hi,42),q(a,hi,42)],'#96795d')
      for(let o=lo+4;o<hi;o+=9){
        poly(c,quad(a+3,b-3,o,Math.min(hi,o+7),35),seed(g.x,o,3)>.5?'#c5a27a':'#9c775a')
        poly(c,[q(a+3,o,35),q(b-3,o,35),q(b-3,o,0),q(a+3,o,0)],'#6e4c3d')
      }
      poly(c,[q(a,lo,12),q(b,lo,12),q(b,hi,12),q(a,hi,12)],'#675142')
    }else{
      // Cut away the raised frame overhead so the player's true aperture
      // is visible from either side; the catches remain on both posts.
      for(const o of [lo,hi]){
        poly(c,quad(a-3,b+3,o-5,o+5,42),'#c7a37a')
        poly(c,quad(a-1,b+1,o-3,o+3,39),'#6c5343')
      }
      poly(c,quad(a+1,b-1,lo+5,hi-5),'#bea47c30')
      for(const o of [lo+6,hi-6])poly(c,quad(a-6,b+6,o-1,o+1),'#a18c70')
    }
    if(g.kind==='counterweight'){
      const x=g.x-38,o=g.gap,y=yAt(x)+o
      c.fillStyle='#45373a';c.fillRect(x-11,y-49,6,51);c.fillRect(x+12,y-49,6,51)
      c.fillStyle='#9b7c60';c.fillRect(x-11,y-51,29,5)
      if(!open){c.fillStyle='#dab991';c.fillRect(x-1,y-48,3,36);c.fillStyle='#9a6b55';c.fillRect(x-8,y-33,17,18)}
      else {c.fillStyle='#9a6b55';c.fillRect(x-8,y-9,17,9)}
    }
    if(g.kind==='shutter'){
      const x=g.x-70,y=yAt(x)
      c.fillStyle='#4b3b36';c.fillRect(x-7,y-21,14,23)
      c.fillStyle='#bb9668';c.fillRect(x-10,y-(open?25:12),20,4)
    }
  }
}

function paintCistern(c,game,bounds,imgs,time) {
  const phase=game.index<8?0:game.index===8?game.cistern:CISTERN_STOPS.length
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  for(const [i,g] of CISTERN_GATES.entries()){
    if(g.x<bounds.left-160||g.valve>bounds.right+60)continue
    const wet=phase>=g.opens
    const l=g.x-g.half,r=g.x+g.half,a=g.gap-g.opening,b=g.gap+g.opening
    // Burnt brick sides, no false passage outside the legal gap.
    for(const [lo,hi] of [[-game.width-8,a],[b,game.width+8]]){
      for(let o=lo;o<hi;o+=16){
        const end=Math.min(hi,o+16),h=12+Math.floor(seed(g.x,o,7)*7)
        poly(c,[q(l,o),q(r,o),q(r,end),q(l,end)],'#30292b')
        poly(c,[q(l,o,h),q(l,end,h),q(l,end),q(l,o)],'#5b4949')
        poly(c,[q(l,o,h),q(r,o,h),q(r,end,h),q(l,end,h)],'#81706b')
        poly(c,[q(r,o,h),q(r,end,h),q(r,end),q(r,o)],'#42373d')
        poly(c,[q(l+2,o+2,h),q(r-2,o+2,h),q(r-2,o+4,h),q(l+2,o+4,h)],'#ab9180')
        const seam=l+7+Math.floor(seed(g.x,o,9)*12)
        poly(c,[q(seam,o+2,h),q(seam+2,o+2,h),q(seam+1,end-2,h),q(seam-1,end-2,h)],'#58484a')
        poly(c,[q(l+4,o+8,h),q(l+9,o+7,h),q(l+9,o+10,h),q(l+4,o+10,h)],'#6c5c59')
      }
    }
    // The recessed dye-water basin feeds the shallow stone channel.
    // Its low rim is a floor feature; only the two hearth walls obstruct movement.
    const v=g.valve,off=g.offset,vl=yAt(v)+off
    const basin=[[v-69,off-21],[v-21,off-25],[v-6,off-11],[v-12,off+20],[v-61,off+24],[v-76,off+9]]
    poly(c,basin.map(([x,o])=>q(x,o-2)),'#38323a')
    poly(c,basin.map(([x,o])=>q(x,o,5)),'#8c7c70')
    const inside=[[v-64,off-13],[v-25,off-17],[v-14,off-8],[v-20,off+14],[v-59,off+17],[v-67,off+6]]
    poly(c,inside.map(([x,o])=>q(x,o,2)),'#394e57')
    for(let j=0;j<6;j++){
      const bx=v-62+j*7,bo=off+(j%3-1)*7
      poly(c,[q(bx,bo),q(bx+10,bo-2),q(bx+14,bo),q(bx+3,bo+2)],'#73949a')
    }
    for(let j=0;j<4;j++){
      const bx=v-62+j*13
      poly(c,[q(bx,off+19,5),q(bx+2,off+19,5),q(bx+3,off+15,5),q(bx+1,off+15,5)],'#4f4849')
    }
    poly(c,[q(v-10,off-9),q(l,g.gap-13),q(r+25,g.gap-13),q(r+25,g.gap+13),
      q(l,g.gap+13),q(v-10,off+9)],'#302d34')
    poly(c,[q(v-4,off-5),q(l,g.gap-8),q(r+20,g.gap-8),q(r+20,g.gap+8),
      q(l,g.gap+8),q(v-4,off+5)],wet?'#5d9297':'#564749')
    if(wet){
      for(let j=0;j<9;j++){
        const t=((j/9+time*.6)%1+1)%1,x=v+(r+18-v)*t,o=off+(g.gap-off)*Math.min(1,t*1.1)
        poly(c,[q(x-3,o),q(x+6,o-2),q(x+10,o),q(x,o+2)],'#bdd3cc')
      }
      poly(c,[q(l,a),q(r,a),q(r,b),q(l,b)],'#496e74')
      for(let o=a+5;o<b;o+=10){
        poly(c,[q(l,o),q(r,o-2),q(r,o+1),q(l,o+3)],'#88a7a5')
      }
    }else{
      const yy=yAt(g.x)+g.gap
      const glow=c.createRadialGradient(g.x,yy,3,g.x,yy,77)
      glow.addColorStop(0,'#e78a385a')
      glow.addColorStop(1,'#d9753000')
      c.fillStyle=glow;c.fillRect(g.x-77,yy-77,154,154)
      poly(c,[q(l,a),q(r,a),q(r,b),q(l,b)],'#5d392b')
      for(let o=a+3;o<b;o+=8){
        const h=18+Math.round(seed(o,g.x,4)*13+Math.sin(time*7+o)*5)
        poly(c,[q(l-2,o),q(r+3,o+3),q(r-4,o-4,h),q(l+7,o+2,h*.7)],'#ce673c')
        poly(c,[q(l+3,o),q(r-3,o+2),q(l+10,o-1,h*.61)],'#f6bd6b')
      }
    }
    dot(c,v,vl,18,6,'#2b262c')
    c.fillStyle='#685750';c.fillRect(v-6,vl-34,12,34)
    c.fillStyle='#a68e6b';c.fillRect(v-15,vl-35,30,5)
    if(i===0){
      dot(c,v,vl-25,13,13,'#4b4145','#ba9570')
      c.strokeStyle='#c3a982';c.lineWidth=3
      c.beginPath();c.moveTo(v+(wet?-10:0),vl-25+(wet?0:-10));c.lineTo(v+(wet?10:0),vl-25+(wet?0:10));c.stroke()
    }else{
      // A loaded wooden flap held up by a visibly taut rope on the peg.
      poly(c,[[v-13,vl-17],[v+13,vl-17],[v+13,vl-8],[v-13,vl-8]],wet?'#39454a':'#8a6349')
      c.strokeStyle='#d0ac79';c.lineWidth=3
      c.beginPath()
      if(wet){
        c.moveTo(v-11,vl-35);c.lineTo(v-13,vl-23);c.lineTo(v-16,vl-21)
        c.moveTo(v+11,vl-8);c.lineTo(v+14,vl-3)
      }else{
        c.moveTo(v-11,vl-35);c.lineTo(v+11,vl-8)
        c.lineTo(v-7,vl-5)
      }
      c.stroke()
      if(!wet){
        dot(c,v,vl-19,5,4,'#dfb47b')
        c.fillStyle='#9e805f';c.fillRect(v-3,vl-22,6,3)
      }
    }
    prop(c,imgs,'barrel',v-46,vl-42,.48)
  }
}

function paintFrozenRiver(c,game,bounds,imgs,time) {
  if(RIVER_RIGHT<bounds.left-110||RIVER_LEFT>bounds.right+110)return
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const l=RIVER_LEFT,r=RIVER_RIGHT,w=game.width+14
  // Dark open water is the collision boundary; the frost and stone routes
  // occupy the very same coordinates as the movement checks.
  // Above and below the road the river continues into the landscape. Bank
  // irregularity is kept beyond the actual collision corridor.
  const farTop=Math.min(-w-70,bounds.top-yAt(l)-35,bounds.top-yAt(r)-35)
  const farBottom=Math.max(w+70,bounds.bottom-yAt(l)+35,bounds.bottom-yAt(r)+35)
  const nearShore=[q(l-28,farTop),q(l-17,-w-49),q(l,-w),q(l,w),q(l-12,w+46),q(l-39,farBottom)]
  const farShore=[q(r+26,farTop),q(r+14,-w-49),q(r,-w),q(r,w),q(r+11,w+46),q(r+33,farBottom)]
  poly(c,[...nearShore,...farShore.slice().reverse()],'#2e4654')
  for(const [edge,sign] of [[l,-1],[r,1]]){
    for(let o=-w-51;o<w+50;o+=17){
      const dx=Math.abs(o)>w?sign*Math.min(13,(Math.abs(o)-w)*.3):0
      const px=edge+dx,depth=4+Math.round(seed(edge,o,18)*7)
      poly(c,[q(px,o),q(px+sign*(9+depth),o+4),q(px+sign*7,o+13),q(px,o+15)],'#536f7a')
      poly(c,[q(px,o),q(px+sign*(9+depth),o+4),q(px+sign*7,o+7)],'#bbc9cb')
    }
  }
  for(let o=Math.floor(farTop/13)*13;o<farBottom;o+=13){
    const x=l+Math.round(seed(o,24,8)*62)
    const span=25+Math.round(seed(o,19,3)*53)
    const wave=(time?Math.sin(time*1.3+o*.17)*4:0)
    poly(c,[q(x,o+wave),q(Math.min(r,x+span),o-3+wave),q(Math.min(r,x+span+11),o-1+wave),q(x+5,o+2+wave)],'#527382')
    if(Math.abs(o)<w){
      poly(c,[q(l,o),q(l+8+seed(o,2,7)*8,o+2),q(l+5,o+7),q(l,o+8)],'#96aab3')
      poly(c,[q(r-5,o),q(r,o-2),q(r,o+9),q(r-12,o+8)],'#96aab3')
    }
  }
  if(!game.riverBroken){
    const lo=ICE_OFFSET-ICE_HALF,hi=ICE_OFFSET+ICE_HALF
    poly(c,[q(l,lo),q(r,lo),q(r,hi),q(l,hi)],'#9ebac7')
    for(let x=l;x<r;x+=18){
      const end=Math.min(r,x+18),inset=3+seed(x,3,11)*7
      poly(c,[q(x,lo),q(end,lo),q(end,lo+inset),q(x,lo+inset+3)],'#d0dce0')
      poly(c,[q(x,hi-inset),q(end,hi-inset-2),q(end,hi),q(x,hi)],'#698c9e')
      // Submerged cloudy bands, not crisp repeated stripes.
      const cloud=ICE_OFFSET+(seed(x,21,6)-.5)*18
      poly(c,[q(x,cloud),q(end,cloud-4),q(end,cloud-1),q(x,cloud+4)],'#bbd0d4')
      if(seed(x,5,19)>.45)poly(c,[q(x+2,lo+14),q(end-1,lo+9),q(end-3,lo+14),q(x+5,lo+18)],'#aac4ce')
    }
    const stress=game.riverStress/ICE_BREAK
    for(let i=0;i<Math.floor(stress*7);i++){
      const x=l+18+i*25
      c.beginPath();const a=q(x,lo+3);c.moveTo(...a)
      for(let j=1;j<=4;j++)c.lineTo(...q(x+(seed(i,j,22)-.5)*20,lo+3+j*13))
      c.strokeStyle='#466878';c.lineWidth=2;c.stroke()
      c.beginPath();c.moveTo(...q(x,ICE_OFFSET));c.lineTo(...q(x+13,ICE_OFFSET+8));c.lineTo(...q(x+22,ICE_OFFSET+5));c.stroke()
    }
  }else{
    // The shattered shelf leaves only small floating scraps; they are not
    // walkable platforms, and the clear solid causeway points around them.
    for(let i=0;i<8;i++){
      const x=l+7+i*25,o=ICE_OFFSET+(seed(i,2,9)-.5)*37
      poly(c,[q(x,o-5),q(x+13,o-8),q(x+19,o+2),q(x+4,o+8)],'#7294a4')
      poly(c,[q(x,o-5),q(x+13,o-8),q(x+17,o-5),q(x+2,o-2)],'#b6cbd0')
    }
  }
  for(let x=l;x<r;x+=15){
    const e=Math.min(r,x+15),a=stoneOffset(x),b=stoneOffset(e),h=5+Math.floor(seed(x,4,3)*4)
    const hi=STONE_HALF,lo=-STONE_HALF
    poly(c,[q(x,a+lo),q(e,b+lo),q(e,b+hi),q(x,a+hi)],'#374b55')
    const top=['#788c95','#84999e','#728b92','#8aa0a3'][Math.floor(seed(x,34,7)*4)]
    poly(c,[q(x,a+lo,h),q(e,b+lo,h),q(e,b+hi,h),q(x,a+hi,h)],top)
    poly(c,[q(x,a+lo,h),q(x,a+hi,h),q(x,a+hi),q(x,a+lo)],'#435b65')
    poly(c,[q(x,a+hi,h),q(e,b+hi,h),q(e,b+hi),q(x,a+hi)],'#536c77')
    const seam=(seed(x,4,8)-.5)*12
    poly(c,[q(x+2,a+lo+3,h),q(e-2,b+lo+3,h),q(e-2,b+lo+8,h),q(x+2,a+lo+8,h)],'#c5d4d3')
    poly(c,[q(x+1,a+seam,h),q(e-1,b+seam+2,h),q(e-1,b+seam+4,h),q(x+1,a+seam+2,h)],'#4d6972')
    poly(c,[q(e-2,b+lo+2,h),q(e,b+lo+2,h),q(e,b+hi-2,h),q(e-2,b+hi-2,h)],'#4e6771')
  }
  // Boundary-marker stones show the safe entrances and read as a crossing,
  // not a new HUD. The upper shelf is left deliberately exposed.
  for(const x of [l-16,r+17]){
    const y=yAt(x)+stoneOffset(x)
    dot(c,x,y+26,14,6,'#344956')
    poly(c,[[x-9,y+23],[x+11,y+23],[x+9,y-6],[x-8,y-10]],'#778d96')
    poly(c,[[x-8,y-10],[x+9,y-6],[x+15,y-11],[x-3,y-15]],'#cedbdc')
    c.fillStyle='#a1957f';c.fillRect(x-5,y+6,11,2)
  }
}

// Snow-laden roofs, glazed loading stones and the closed grain gate are
// derived from the same footprints used for collision and sliding.
function paintGranaryYard(c,game,bounds,imgs,layer){
  const {left,right}=bounds,yAt=x=>pathY(game.data.path,x)
  if(left>-1400||right<-4400)return
  const visible=(a,b,pad=80)=>a<right+pad&&b>left-pad
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const slab=(a,b,lo,hi,h,top,front)=>{
    poly(c,[q(a,lo),q(b,lo),q(b,hi),q(a,hi)],'#455460')
    poly(c,[q(a,hi,h),q(b,hi,h),q(b,hi),q(a,hi)],front)
    poly(c,[q(a,lo,h),q(b,lo,h),q(b,hi,h),q(a,hi,h)],top)
  }
  if(layer==='static'){
    const ice=GRANARY_ICE
    if(visible(ice.left,ice.right)){
      // A frosted loading surface: not a bottomless river. Its packed
      // outer strips remain grippy and the interior retains momentum.
      poly(c,[q(ice.left,-ice.half),q(ice.right,-ice.half),q(ice.right,ice.half),q(ice.left,ice.half)],'#607f8d')
      // Broad compacted glaze with long irregular streaks left by runners.
      // No fractures or hole motifs here: this is solid loading ice.
      for(let x=ice.left;x<ice.right;x+=18){
        const z=Math.min(ice.right,x+18)
        for(let o=-ice.half;o<ice.half;o+=45){
          const end=Math.min(ice.half,o+45)
          const a=o===-ice.half?o:Math.max(-ice.half,o+Math.sin(x/57+o/40)*10)
          const b=o===-ice.half?o:Math.max(-ice.half,o+Math.sin(z/57+o/40)*10)
          const h=end===ice.half?end:Math.min(ice.half,end+Math.sin(x/57+end/40)*10)
          const j=end===ice.half?end:Math.min(ice.half,end+Math.sin(z/57+end/40)*10)
          const tone=(Math.floor((o+ice.half)/45)%3)
          poly(c,[q(x,a),q(z,b),q(z,j),q(x,h)],['#789aaa','#7193a3','#6e8e9f'][tone])
        }
      }
      for(let x=ice.left+9;x<ice.right-14;x+=41){
        const z=Math.min(ice.right,x+35+Math.round(seed(x,8,51)*52))
        for(let o=-ice.half+10;o<ice.half-10;o+=33){
          if(seed(x,o,88)<.48)continue
          const shift=Math.floor(seed(x,o,16)*18),v=Math.min(ice.half-3,o+shift)
          poly(c,[q(x,v),q(z,v-2),q(z-5,v),q(x+6,v+2)],'#aac2c9')
          if(seed(x,o,3)>.7)poly(c,[q(x+8,v+5),q(z-6,v+4),q(z-12,v+5),q(x+11,v+6)],'#91b0bd')
        }
        for(const side of [-1,1]){
          const u=Math.min(ice.right,x+41),a=side*ice.half,b=a+side*(10+Math.round(seed(x,side,12)*8))
          poly(c,[q(x-9,a),q(u,a),q(u,b),q(x-9,b)],'#bdc9cc')
        }
      }
    }
    // Low exterior roofs, pines and snowbanks outside the actual playable
    // strip frame the settlement without hiding the walkable edges.
    for(let x=-4260;x<-1630;x+=182){
      if(!visible(x,x+95))continue
      const w=granaryWidth(x)
      if(w<195)continue
      const side=Math.floor((x+4260)/182)%3
      // Drift against the yard boundary; no decorative mound on passable ice.
      for(const sign of [-1,1]){
        const o=sign*(w+9)
        poly(c,[q(x-38,o),q(x-18,o+sign*18),q(x+20,o+sign*25),q(x+67,o+sign*12),q(x+87,o),q(x+35,o-sign*3)],'#9eafb6')
        poly(c,[q(x-30,o+sign*5),q(x-10,o+sign*19),q(x+21,o+sign*21),q(x+63,o+sign*8),q(x+20,o+sign*10)],'#c1ccd0')
      }
      if(side===0){
        // Existing pixel-art cottage silhouettes, muted for an abandoned
        // winter village. Their entire footprint is outside the road.
        c.save();c.filter='saturate(48%) brightness(86%)'
        prop(c,imgs,'cottage',x+48,yAt(x)-w-28,.51+seed(x,1,9)*.08)
        c.restore()
        poly(c,[q(x-5,-w-13),q(x+93,-w-17),q(x+78,-w-10),q(x+3,-w-10)],'#a9b9bf')
      }else{
        dot(c,x,yAt(x)-w-21,27,6,'#72858e')
        prop(c,imgs,'pine',x,yAt(x)-w-26,.47+seed(x,3,7)*.16)
      }
      if(side===1){
        prop(c,imgs,'pine',x+71,yAt(x)+w+112,.48)
        prop(c,imgs,'pine',x+122,yAt(x)+w+141,.36)
      }
    }
    for(const {x0:a,x1:z,o0:lo,o1:hi,kind} of GRANARY_BLOCKS){
      if(!visible(a,z))continue
      if(kind==='granary'){
        const mid=(lo+hi)/2
        // The empty store is a raised timber granary with a stone sill,
        // boarded intake doors and a steep frost-laden shingle roof.
        poly(c,[q(a,lo),q(z,lo),q(z,hi),q(a,hi)],'#53656d')
        poly(c,[q(a,hi,48),q(z,hi,48),q(z,hi),q(a,hi)],'#60544c')
        poly(c,[q(a,lo,48),q(a,hi,48),q(a,hi),q(a,lo)],'#443f40')
        poly(c,[q(a,hi,12),q(z,hi,12),q(z,hi),q(a,hi)],'#75848a')
        for(let x=a+5;x<z-4;x+=22){
          const e=Math.min(z-2,x+20)
          poly(c,[q(x,hi,46),q(e,hi,46),q(e,hi,13),q(x,hi,13)],seed(x,hi,4)>.5?'#786654':'#6a5a50')
          poly(c,[q(x+3,hi,43),q(x+5,hi,43),q(x+5,hi,14),q(x+3,hi,14)],'#51483f')
          poly(c,[q(x,hi,10),q(e,hi,10),q(e,hi,3),q(x,hi,3)],'#879296')
        }
        for(let x=a+37;x<z-36;x+=113){
          poly(c,[q(x,hi,41),q(x+48,hi,41),q(x+48,hi,11),q(x,hi,11)],'#383b3e')
          for(let j=3;j<45;j+=8)poly(c,[q(x+j,hi,39),q(x+j+6,hi,39),q(x+j+6,hi,12),q(x+j,hi,12)],'#544841')
          poly(c,[q(x+4,hi,36),q(x+44,hi,17),q(x+44,hi,12),q(x+4,hi,31)],'#948275')
          poly(c,[q(x-3,hi,43),q(x+51,hi,43),q(x+51,hi,39),q(x-3,hi,39)],'#ae9780')
        }
        for(let x=a;x<=z;x+=92){
          poly(c,[q(x,hi,48),q(Math.min(z,x+5),hi,48),q(Math.min(z,x+5),hi,8),q(x,hi,8)],'#403a39')
        }
        const ridge=102,eave=48
        poly(c,[q(a,lo,eave),q(z,lo,eave),q(z,mid,ridge),q(a,mid,ridge)],'#9eafb3')
        poly(c,[q(a,mid,ridge),q(z,mid,ridge),q(z,hi,eave),q(a,hi,eave)],'#687b82')
        poly(c,[q(a,lo,eave),q(a,mid,ridge),q(a,hi,eave)],'#534c48')
        // Individually staggered shingle courses still visible where wind
        // scoured the roof bare. Snow stays collected at the ridge and eaves.
        for(const side of [-1,1]){
          const edgeO=side<0?lo:hi
          for(let row=0;row<8;row++){
            const t=row/8,u=(row+1)/8,o=mid+(edgeO-mid)*t,b=mid+(edgeO-mid)*u
            const h=ridge-(ridge-eave)*t,h2=ridge-(ridge-eave)*u
            for(let x=a+(row%2?-12:0);x<z;x+=24){
              const x0=Math.max(a,x),x1=Math.min(z,x+23)
              const r=seed(x,row,21),snow=row<2||row===7||Math.sin(x/41+row*.8)>.16+r*.35
              const fill=snow?(side<0?(r>.4?'#c6d1d3':'#b3c3c7'):(r>.5?'#b1c4c9':'#9cB2b8')):(side<0?'#788c92':r>.5?'#6b7d84':'#66747c')
              poly(c,[q(x0,o,h),q(x1,o,h),q(x1,b,h2),q(x0,b,h2)],fill)
              if(snow&&r>.57)poly(c,[q(x0+1,b,h2+1),q(x1-3,b,h2+1),q(x1-3,b,h2-1),q(x0+2,b,h2-1)],'#d9e0df')
            }
          }
        }
        poly(c,[q(a,mid-2,ridge+3),q(z,mid-2,ridge+3),q(z,mid+3,ridge),q(a,mid+3,ridge)],'#e2e8e6')
        // Thin eave shadow and uneven icicles terminate above the wall.
        poly(c,[q(a,hi,eave),q(z,hi,eave),q(z,hi,eave-4),q(a,hi,eave-4)],'#3c4d55')
        for(let x=a+8;x<z-5;x+=12){
          if(seed(x,hi,5)<.4)continue
          const h=3+Math.floor(seed(x,hi,9)*8)
          poly(c,[q(x,hi,eave),q(x+4,hi,eave),q(x+2,hi,eave-h)],'#c5d8da')
        }
      }else if(kind==='sacks'){
        slab(a,z,lo,hi,8,'#888477','#5b5750')
        for(let x=a+10;x<z-3;x+=16){
          for(let o=lo+7;o<hi-3;o+=15){
            const h=4+Math.floor(seed(x,o,7)*7)
            dot(c,x,yAt(x)+o-h,9,6,'#9f9784','#716e68')
            c.fillStyle='#d4d4c7';c.fillRect(x-5,yAt(x)+o-h-4,9,2)
          }
        }
      }else{
        slab(a,z,lo,hi,24,'#9caeb3','#50616c')
        for(let x=a+4;x<z-5;x+=19){
          for(let o=lo+3;o<hi-4;o+=20){
            const e=Math.min(z-2,x+17),f=Math.min(hi-2,o+18),h=22+Math.floor(seed(x,o,3)*4)
            slab(x,e,o,f,h,'#9daeb3','#687b83')
            poly(c,[q(x+1,o+1,h+1),q(e-1,o+1,h+1),q(e-2,o+5,h+1),q(x+2,o+4,h+1)],'#cfdcdd')
          }
        }
      }
    }
    const g=GRANARY_GATE,w=granaryWidth(g.x)+5
    if(visible(g.x-g.half,g.x+g.half)){
      // A continuous windbreak of dressed stones, its opening framed
      // by dark post sockets. Every stone stays on the solid fence line.
      for(const [lo,hi] of [[-w,g.gap-g.opening],[g.gap+g.opening,w]]){
        slab(g.x-g.half,g.x+g.half,lo,hi,25,'#a7b5b6','#596b72')
        for(let o=lo;o<hi;o+=13){
          const z=Math.min(hi,o+11),h=24+Math.floor(seed(g.x,o,6)*3)
          slab(g.x-g.half+1,g.x+g.half-1,o,z,h,'#98a9ae','#65767b')
          poly(c,[q(g.x-9,o+1,h+1),q(g.x+6,o+1,h+1),q(g.x+8,z-1,h),q(g.x-7,z-1,h)],'#cad4d3')
        }
      }
      for(const o of [g.gap-g.opening,g.gap+g.opening]){
        slab(g.x-15,g.x+15,o-5,o+5,37,'#d0dad9','#65757b')
        slab(g.x-7,g.x+7,o-3,o+3,51,'#62564d','#433b3a')
        slab(g.x-8,g.x+8,o-4,o+4,53,'#b5c4c5','#65564c')
      }
    }
    return
  }
  const g=GRANARY_GATE
  if(visible(g.x-70,g.x+70)){
    const open=game.granaryPhase>=g.opens,lo=g.gap-g.opening,hi=g.gap+g.opening
    if(!open){
      slab(g.x-g.half,g.x+g.half,lo,hi,27,'#75624e','#493c36')
      for(let o=lo+4;o<hi;o+=9){
        poly(c,[q(g.x-11,o,28),q(g.x+11,o,28),q(g.x+11,o+6,28),q(g.x-11,o+6,28)],'#9b876e')
      }
      poly(c,[q(g.x-14,lo,27),q(g.x-14,hi,27),q(g.x-14,hi,20),q(g.x-14,lo,20)],'#443b37')
      poly(c,[q(g.x-14,lo+3,25),q(g.x-14,hi-3,25),q(g.x-14,hi-3,28),q(g.x-14,lo+3,28)],'#b59a6b')
      slab(g.x-13,g.x-9,g.gap-5,g.gap+5,32,'#b9a57c','#685b4d')
    }else slab(g.x+13,g.x+79,lo-5,lo+5,26,'#9b876e','#645950')
    const x=g.x-47,y=yAt(x)+g.gap
    dot(c,x,y,10,5,'#465561');c.fillStyle='#827568';c.fillRect(x-3,y-25,6,25)
    c.fillStyle=open?'#82988a':'#e0c398';c.fillRect(x-8,y-21,16,4)
  }
}

function paintNorthPass(c, game, bounds, imgs) {
  const yAt = x => pathY(game.data.path,x)
  for (const cut of NORTH_CUTS) {
    const {x,half,gap,opening,kind} = cut
    if (x < bounds.left - 150 || x > bounds.right + 150) continue
    const rect = (x1,x2,a,b,fill) => poly(c, [
      [x1,yAt(x1)+a],[x2,yAt(x2)+a],[x2,yAt(x2)+b],[x1,yAt(x1)+b]
    ],fill)
    for (const [a,b] of [[-game.width-8,gap-opening],[gap+opening,game.width+8]]) {
      if (kind === 'wall') {
        rect(x-half,x+half,a,b,'#34434d')
        for (let off=a; off<b; off+=14) {
          const end = Math.min(b,off+13), yy=yAt(x)
          const seam=x-5+Math.round(seed(x,off,9)*10)
          const rise=7+Math.round(seed(x,off,4)*4)
          for (const [l,r] of [[x-half,seam-1],[seam+1,x+half]]) {
            const t=yy+off, bot=yy+end
            poly(c,[[l,t-rise],[r,t-rise+3],[r,bot],[l,bot-2]], '#43535f')
            poly(c,[[l,t-rise],[r,t-rise+3],[r,bot-rise+3],[l,bot-rise]], '#84969d')
            poly(c,[[l+1,t-rise],[r-1,t-rise+3],[r-2,t-rise+6],[l+2,t-rise+3]], '#c9d5da')
          }
        }
      } else {
        rect(x-half,x+half,a,b,'#202f3a')
        for (let off=a;off<b;off+=10) {
          const end=Math.min(b,off+10)
          const l=3+Math.round(seed(x,off,2)*6),r=3+Math.round(seed(x,off,3)*6)
          rect(x-half,x-half+l,off,end,'#627e8b')
          rect(x+half-r,x+half,off,end,'#a6bdc5')
          if(seed(x,off,8)>.44) {
            const px=x-14+Math.round(seed(x,off,5)*22)
            rect(px,px+4+Math.round(seed(x,off,1)*10),off+2,Math.min(off+4,end),'#425d6d')
          }
        }
      }
    }
    if (kind === 'gully') {
      rect(x-half-8,x+half+8,gap-opening,gap+opening,'#423c35')
      for (let off=gap-opening+2;off<gap+opening;off+=8)
        rect(x-half-7,x+half+7,off,Math.min(off+6,gap+opening),'#b2a58f')
      for (const off of [gap-opening+1,gap+opening-3])
        rect(x-half-9,x+half+9,off,off+3,'#6b5746')
    } else {
      for (const off of [gap-opening-5,gap+opening+5])
        dot(c,x,yAt(x)+off,13,5,'#324048')
    }
  }
  const x=NORTH_BARRIER, y=yAt(x)
  if (x > bounds.left-120 && x < bounds.right+120) {
    for(const end of [-1,1]) {
      const yy=y+end*(game.width-6)
      c.fillStyle='#4a4038'; c.fillRect(x-8,yy-39,16,39)
      c.fillStyle='#bfccd1'; c.fillRect(x-9,yy-40,18,4)
    }
    if (game.index <= 1) {
      // Set close timber pickets with joints and a single heavy retaining bar.
      for(let off=-game.width;off<=game.width;off+=14) {
        const h=24+Math.round(seed(x,off,7)*9), yy=y+off
        poly(c,[[x-10,yy],[x+10,yy+4],[x+10,yy-h+4],[x-10,yy-h]],'#463d33')
        poly(c,[[x-10,yy-h],[x+10,yy-h+4],[x+6,yy-h-1],[x-7,yy-h-5]],'#b2bdbd')
        c.fillStyle='#7f705c'; c.fillRect(x-7,yy-h+4,4,h-6)
        c.fillStyle='#89745a'; c.fillRect(x+3,yy-h+8,2,h-10)
      }
      poly(c,[[x-14,y-89],[x-7,y-88],[x-7,y+91],[x-14,y+90]],'#a68b66')
      // The liftable timber bar crosses the closed gate; its bronze handle
      // is on the approach side, not behind the collision boundary.
      c.fillStyle='#a58d67'; c.fillRect(x-24,y-28,7,37)
      c.fillStyle='#d5b87f'; c.fillRect(x-29,y-28,17,5)
      c.fillStyle='#443a30'; c.fillRect(x-27,y+4,16,6)
    }
  }
  for (const [x,offset] of [[-1020,-77],[-979,70],[-690,-75]]) {
    const y=yAt(x)+offset
    dot(c,x,y,23,6,'#2b394b88')
    prop(c,imgs,'crate',x,y,0.50)
    if (x===-1020) prop(c,imgs,'lamp',x+25,y+10,0.46)
  }
}

let groundCache
function paintVaultSpan(c, imgs, span, center, swung, crossed, width) {
  const deck = spanGeometry(span, center, swung)
  const x = span.x, y = deck.y
  const top = center - width - 14, bottom = center + width + 14
  const lip = VAULT_LIP
  // Coins are far below the slab. The only bright edge identifies usable timber.
  poly(c, [[x-lip,top],[x+lip,top-5],[x+lip,bottom-5],[x-lip,bottom]], '#181412')
  poly(c, [[x-lip,top],[x-lip+7,top+9],[x-lip+7,bottom-4],[x-lip,bottom]], '#31241f')
  for (let k = 0; k < 22; k++) {
    const cy = top + k * (bottom - top) / 22
    dot(c, x - 5 + ((k * 11) % 17), cy, k % 4 ? 1 : 2, 1, k % 3 ? '#68512c' : '#a47c3f')
  }
  if (crossed) {
    poly(c, [[x-23,center-17],[x+24,center-17],[x+24,center+17],[x-23,center+17]], '#655039')
  }
  const w = deck.halfWidth
  poly(c, [[x-25,y-w],[x+25,y-w-3],[x+25,y+w-3],[x-25,y+w]], swung ? '#a67d50' : '#927250')
  for (let py = -w + 4; py < w; py += 7) {
    poly(c, [[x-24,y+py],[x+24,y+py-3],[x+24,y+py-1],[x-24,y+py+2]], '#56422e')
  }
  c.fillStyle = '#c49a5c'
  c.fillRect(deck.lever.x-6, deck.lever.y-8, 12, 6)
  poly(c, [[deck.lever.x-4,deck.lever.y-5],[deck.lever.x-1,deck.lever.y-6],
    [deck.lever.x+(swung?9:-9),deck.lever.y-22],[deck.lever.x+(swung?12:-6),deck.lever.y-23]], '#e2bf79')
  prop(c, imgs, 'lamp', x - 45, y - 26, 0.42)
}

function paintBannerFord(c,game,bounds,time) {
  if(bounds.right<1600||bounds.left>2140)return
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const margin=game.width+15,first=FORD_CHANNELS[0],second=FORD_CHANNELS[1]
  // Upstream the two cuts join around the gravel bar, outside walkable
  // space. Their on-screen collision edges stay exact within the field.
  const north=Math.min(-margin-85,bounds.top-yAt(first.left)-25,bounds.top-yAt(second.right)-25)
  poly(c,[q(first.left-18,north),q(second.right+20,north),q(second.right,-margin),
    q(second.left,-margin),q(1847,-margin-24),q(first.right,-margin),q(first.left,-margin)],'#435964')
  for(const b of FORD_CHANNELS){
    const l=b.left,r=b.right,w=game.width+15
    if(r<bounds.left-80||l>bounds.right+80)continue
    // Flow continues past the bounds of the usable field. The light strip
    // and submerged stones agree with the actual walking aperture.
    const top=Math.min(-w-35,bounds.top-yAt(l)-15,bounds.top-yAt(r)-15)
    const bot=Math.max(w+35,bounds.bottom-yAt(l)+15,bounds.bottom-yAt(r)+15)
    poly(c,[q(l-15,top),q(l,-w),q(l,w),q(l-20,bot),q(r+20,bot),q(r,w),q(r,-w),q(r+14,top)],'#435964')
    const a=b.offset-b.half,z=b.offset+b.half
    poly(c,[q(l,a),q(r,a),q(r,z),q(l,z)],'#658084')
    for(let x=l;x<r;x+=16){
      const end=Math.min(r,x+16),o=b.offset+(seed(x,a,11)-.5)*18
      poly(c,[q(x,o-13),q(end,o-16),q(end,o+10),q(x+1,o+15)],'#84938d')
      poly(c,[q(x+2,o-9),q(end-2,o-13),q(end-1,o-9),q(x+3,o-4)],'#a5a79a')
      poly(c,[q(x+5,o+9),q(end,o+4),q(end,o+9),q(x+5,o+14)],'#6e8281')
      const crest=b.offset+(seed(x,b.offset,12)-.5)*39
      poly(c,[q(x+2,crest),q(end,crest-4),q(end-2,crest-2),q(x+4,crest+2)],'#bdc5b39c')
    }
    for(let i=0;i<19;i++){
      const px=l+7+seed(i,l,4)*(r-l-15)
      const start=Math.max(top, -w-44)
      const span=Math.min(bot,w+44)-start
      const o=start+(seed(i,l,6)*span+(time||0)*(36+seed(i,l,7)*20))%span
      if(o>=a-4&&o<=z+2&&i%3===0)continue
      poly(c,[q(px,o),q(px+3,o+8),q(px+4,o+18),q(px+1,o+12)],'#a7b4b267')
    }
    for(let o=-w;o<w;o+=15){
      const depth=4+seed(o,l,2)*9
      poly(c,[q(l,o),q(l-depth,o+2),q(l-4,o+8),q(l,o+11)],'#776866')
      poly(c,[q(r,o),q(r+depth,o+2),q(r+5,o+8),q(r,o+12)],'#80706d')
    }
  }
  const phase=game.index<11?0:game.index===11?game.ford:8
  const a=fordPoint(FORD_NEAR,yAt),b=fordPoint(FORD_FAR,yAt)
  for(const p of [a,b]){
    dot(c,p.x,p.y+3,15,6,'#303039')
    c.fillStyle='#766350';c.fillRect(p.x-5,p.y-36,10,36)
    c.fillStyle='#b09374';c.fillRect(p.x-8,p.y-36,16,5)
    c.fillStyle='#4e4549';c.fillRect(p.x-7,p.y-15,14,4)
    poly(c,[[p.x-6,p.y-22],[p.x+5,p.y-18],[p.x+5,p.y-15],[p.x-6,p.y-19]],'#bd9c72')
    poly(c,[[p.x-5,p.y-11],[p.x-13,p.y+4],[p.x-8,p.y+7],[p.x+1,p.y-9]],'#5f514a')
  }
  if(phase<4){
    for(let i=0;i<3;i++)dot(c,a.x+9,a.y+3-i,13-i*3,4-i*.6,'#ab9877','#61574e')
  }else{
    const p=phase>=6?b:game.player
    const mx=(a.x+p.x)*.5,my=(a.y+p.y)*.5+8
    c.beginPath();c.moveTo(a.x,a.y-14);c.lineTo(mx,my-9);c.lineTo(p.x,p.y-(phase>=6?14:22))
    c.strokeStyle='#37333a';c.lineWidth=5;c.stroke()
    c.strokeStyle='#c5ac81';c.lineWidth=2;c.stroke()
  }
}

// The broken camp is a traversable fieldwork, not a decorative procession.
// Its ditch, planks and gate all use the authored collision geometry.
function paintFieldRedoubt(c,game,bounds,imgs,layer){
  const {left,right}=bounds,yAt=x=>pathY(game.data.path,x)
  if(left>-1700||right<-4500)return
  const visible=(a,b,pad=65)=>a<right+pad&&b>left-pad
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  const slab=(a,b,lo,hi,h,top,front)=>{
    poly(c,[q(a,lo),q(b,lo),q(b,hi),q(a,hi)],'#49383d')
    poly(c,[q(a,hi,h),q(b,hi,h),q(b,hi),q(a,hi)],front)
    poly(c,[q(a,lo,h),q(b,lo,h),q(b,hi,h),q(a,hi,h)],top)
  }
  if(layer==='static'){
    const t=REDOUBT_TRENCH,w=redoubtWidth(t.left)+4
    if(visible(t.left,t.right)){
      const lo=t.gap-t.opening,hi=t.gap+t.opening
      for(const [a,z] of [[-w,lo],[hi,w]]){
        poly(c,[q(t.left,a),q(t.right,a),q(t.right,z),q(t.left,z)],'#30282f')
        for(let o=a;o<z;o+=18){
          const e=Math.min(z,o+18),h=6+Math.floor(seed(o,2,7)*10)
          poly(c,[q(t.left,o,h),q(t.left+12,o+2),q(t.left+10,e),q(t.left,e,h)],'#806252')
          poly(c,[q(t.right-15,o),q(t.right,o,h),q(t.right,e,h),q(t.right-18,e)],'#654c46')
          if(seed(o,5,9)>.55)poly(c,[q(t.left+17,o+4),q(t.left+39,o+1),q(t.left+48,o+4),q(t.left+21,o+7)],'#55413f')
        }
      }
      slab(t.left-4,t.right+4,lo,hi,3,'#9c825f','#58443c')
      for(let o=lo+2;o<hi;o+=8){
        const e=Math.min(hi,o+7),k=seed(o,t.left,7)
        poly(c,[q(t.left-3,o,4),q(t.right+3,o+1,4),q(t.right+2,e,4),q(t.left-2,e,4)],k>.5?'#b59c72':'#8f7658')
      }
      poly(c,[q(t.left-8,lo,6),q(t.right+8,lo,6),q(t.right+8,lo+4,6),q(t.left-8,lo+4,6)],'#54423b')
      poly(c,[q(t.left-8,hi-4,6),q(t.right+8,hi-4,6),q(t.right+8,hi,6),q(t.left-8,hi,6)],'#54423b')
    }
    for(const {x0:a,x1:z,o0:lo,o1:hi,kind} of REDOUBT_BLOCKS){
      if(!visible(a,z))continue
      if(kind==='shelter'){
        // Collapsed wagon shelter with missing canvas and broken rafters.
        slab(a,z,lo,hi,7,'#65534a','#423538')
        const mid=(lo+hi)/2
        // Exposed planks where the roof has torn away; torn cloth covers
        // just three irregular runs of bays, not the entire structure.
        for(let x=a+5;x<z-2;x+=14){
          const e=Math.min(z-2,x+13),k=seed(x,7,39)
          poly(c,[q(x,lo+5,8),q(e,lo+5,8),q(e,hi-7,8),q(x,hi-7,8)],k>.5?'#81684f':'#715941')
          poly(c,[q(x+3,lo+11,9),q(x+5,lo+11,9),q(x+5,hi-23,9),q(x+3,hi-23,9)],'#a68b62')
        }
        const covered=x=>(x<a+112)||(x>a+178&&x<a+268)||(x>a+343&&x<a+425)
        for(let x=a+4;x<z-8;x+=28){
          const h=29+Math.floor(seed(x,3,7)*18),end=Math.min(z,x+27)
          const gone=seed(x,3,11)<.23
          // Exposed ribs arch from the old wooden frame; some are snapped.
          if(!gone){
            poly(c,[q(x,lo+4,8),q(x+5,lo+4,8),q(x+11,mid,h+12),q(x+6,mid,h+12)],'#ac8a64')
            poly(c,[q(x+6,mid,h+12),q(x+11,mid,h+12),q(x+15,hi-5,8),q(x+10,hi-5,8)],'#8a6a50')
          }else{
            poly(c,[q(x,lo+4,8),q(x+5,lo+4,8),q(x+4,lo+31,23),q(x+1,lo+28,23)],'#bd9a71')
            poly(c,[q(x+9,hi-15,8),q(x+14,hi-12,8),q(end,hi-48,10),q(end-4,hi-50,10)],'#7b5d45')
          }
          if(!covered(x))continue
          const tear=12+Math.floor(seed(x,7,19)*24)
          // Two different lengths of actual wrinkled canvas and the
          // dark space under their ragged edges on the original footprint.
          poly(c,[q(x,lo+5,9),q(end,lo+6,10),q(end+1,mid,h+8),q(x+5,mid,h+10)],'#6d555d')
          poly(c,[q(x+5,mid,h+10),q(end+1,mid,h+8),q(end-2,hi-tear,15+tear*.35),
            q(end-9,hi-tear-10,18+tear*.35),q(x+12,hi-8,12),q(x+6,hi-12,13)],'#977972')
          for(let row=1;row<3;row++){
            const o=mid+(hi-mid-tear)*row/3,roof=h+10-(h-6)*row/3
            poly(c,[q(x+7,o,roof),q(end-3,o+1,roof-2),q(end-5,o+3,roof-2),q(x+9,o+2,roof)],row%2?'#b0907f':'#6a5158')
          }
          poly(c,[q(x+6,mid,h+10),q(end,mid,h+8),q(end-3,mid+3,h+8),q(x+7,mid+3,h+10)],'#c2a082')
        }
        for(let x=a+18;x<z-23;x+=67){
          // Splintered axle and a shaded wheel stay within the ruin's
          // footprint: no bright stock sprites pasted on the roof.
          const y=yAt(x)+hi-13
          dot(c,x,y,12,13,'#42343a','#897054')
          dot(c,x,y,3,4,'#b79b78')
          poly(c,[q(x+7,hi-7,8),q(x+47,hi-17,5),q(x+44,hi-12,4),q(x+5,hi-2,5)],'#ad8d66')
        }
      }else if(kind==='wagon'){
        // The wreck has a low bed, fractured sideboards and real wheel
        // hubs. All surfaces still use the authored solid footprint.
        slab(a,z,lo,hi,8,'#615041','#403431')
        for(let o=lo+4;o<hi-3;o+=12){
          const e=Math.min(hi-3,o+10),k=seed(a,o,15)
          poly(c,[q(a+3,o,9),q(z-3,o,9),q(z-3,e,9),q(a+3,e,9)],k>.5?'#997b56':'#84694b')
          poly(c,[q(a+5,o+2,10),q(a+22+Math.floor(k*28),o+2,10),q(a+25+Math.floor(k*28),o+3,10),q(a+5,o+3,10)],'#bd966b')
        }
        for(const [o,end] of [[lo+2,false],[hi-3,true]]){
          for(let x=a+3;x<z-3;x+=19){
            const e=Math.min(z-3,x+17),h=15+Math.floor(seed(x,o,9)*15)
            poly(c,[q(x,o,7),q(e,o,7),q(e,o,h-3),q(x+5,o,h),q(x,o,h-5)],end?'#775c45':'#9b7e58')
            poly(c,[q(x+3,o,h-5),q(e-2,o,h-5),q(e-2,o,h-3),q(x+3,o,h-3)],'#b09266')
          }
        }
        for(const x of [a+16,z-16]){
          const y=yAt(x)+hi-13
          dot(c,x,y,12,13,'#382d30','#9e8058')
          for(let i=0;i<6;i++){
            const t=i*Math.PI/3,dx=Math.cos(t)*9,dy=Math.sin(t)*10
            poly(c,[[x-1,y-1],[x+dx-1,y+dy-1],[x+dx+1,y+dy+1],[x+1,y+1]],'#9e8058')
          }
          dot(c,x,y,3,4,'#d0aa72')
        }
        const x=a+(z-a)*.46
        poly(c,[q(x-17,lo+14,12),q(x-12,lo+10,12),q(x+25,hi-9,14),q(x+20,hi-4,14)],'#47372f')
        poly(c,[q(x-16,lo+14,14),q(x-11,lo+11,14),q(x+25,hi-9,15),q(x+19,hi-5,15)],'#b09770')
      }else{
        // The earthwork is an uneven raised mound, with darker exposed
        // cuts and a crooked crest instead of broad flat roof tiles.
        slab(a,z,lo,hi,4,'#816551','#553e3c')
        for(let x=a;x<z;x+=16){
          const e=Math.min(z,x+16),k=seed(x,lo,4)
          const c0=lo+Math.max(3,(hi-lo)*(.26+k*.12)),c1=hi-Math.max(3,(hi-lo)*(.22+k*.08))
          const h=9+Math.floor(k*8)
          poly(c,[q(x,lo,4),q(e,lo,4),q(e,c0,h),q(x,c0,h+2)],'#9a7d5e')
          poly(c,[q(x,c0,h+2),q(e,c0,h),q(e,c1,h),q(x,c1,h)],k>.5?'#8c7155':'#a18564')
          poly(c,[q(x,c1,h),q(e,c1,h),q(e,hi,4),q(x,hi,4)],'#674c43')
          for(let o=lo+7;o<hi-6;o+=20){
            const d=seed(x,o,10)
            if(d>.42)poly(c,[q(x+2,o,h*.65),q(Math.min(e,x+8),o+1,h*.65),q(e,o+4,h*.65),q(x+5,o+6,h*.65)],'#b19872')
          }
        }
        if(kind==='stakes'){
          for(let x=a+6;x<z-4;x+=15){
            const h=23+Math.floor(seed(x,hi,41)*12),tip=x+3+Math.floor(seed(x,hi,5)*5)
            poly(c,[q(x,hi-5),q(x+7,hi-5),q(x+7,hi-5,h-7),q(tip,hi-5,h),q(x,hi-5,h-8)],'#73583f')
            poly(c,[q(x+1,hi-5,4),q(x+3,hi-5,4),q(tip,hi-5,h-4),q(x+1,hi-5,h-8)],'#b09165')
          }
          poly(c,[q(a+3,hi-5,13),q(z-3,hi-5,13),q(z-3,hi-5,16),q(a+3,hi-5,16)],'#644a39')
        }

      }
    }
    const g=REDOUBT_GATE,w2=redoubtWidth(g.x)+4
    if(visible(g.x-g.half,g.x+g.half)){
      for(const [a,b] of [[-w2,g.gap-g.opening],[g.gap+g.opening,w2]]){
        slab(g.x-g.half,g.x+g.half,a,b,13,'#806957','#5b4542')
        for(let o=a;o<b;o+=17){
          const end=Math.min(b,o+16),h=15+Math.round(seed(g.x,o,7)*8)
          slab(g.x-g.half,g.x+g.half,o,end,h,seed(g.x,o,5)>.55?'#9d826a':'#8a715f','#665047')
          poly(c,[q(g.x-10,o+2,h+1),q(g.x+9,o+1,h+1),q(g.x+8,o+4,h+1),q(g.x-9,o+5,h+1)],'#bb9f80')
        }
      }
      for(const o of [g.gap-g.opening,g.gap+g.opening])slab(g.x-18,g.x+18,o-4,o+4,36,'#b19773','#69523f')
    }
    return
  }
  const g=REDOUBT_GATE
  if(visible(g.x-90,g.x+90)){
    const lo=g.gap-g.opening,hi=g.gap+g.opening
    if(!game.redoubtOpen){
      slab(g.x-g.half,g.x+g.half,lo,hi,23,'#a08562','#654b3b')
      for(let o=lo+2;o<hi;o+=10){
        const h=25+Math.floor(seed(o,g.x,4)*10)
        poly(c,[q(g.x-10,o),q(g.x+10,o+2),q(g.x+10,o+2,h-4),q(g.x,o,h),q(g.x-10,o,h-4)],'#806448')
        poly(c,[q(g.x-8,o+1,h-5),q(g.x-5,o+2,h-5),q(g.x-5,o+2,3),q(g.x-8,o+1,3)],'#b79b72')
      }
    }else{
      // Broken fragments settle against the two posts; the middle is
      // visibly and physically clear after the mounted body crosses.
      for(const [o,sign] of [[lo,-1],[hi,1]])for(let n=0;n<4;n++){
        const x=g.x-25+n*13,off=o+sign*(n*3+1)
        poly(c,[q(x,off),q(x+23,off+sign*5),q(x+22,off+sign*8),q(x-2,off+3)],'#a38764')
      }
    }
  }
}

function paintChargeField(c,game,bounds,imgs) {
  const yAt=x=>pathY(game.data.path,x)
  const q=(x,o,h=0)=>[x,yAt(x)+o-h]
  for(const b of FIELD_BANKS){
    if(b.right<bounds.left-80||b.left>bounds.right+80)continue
    // Wheel ruts end where the two solid earth banks begin.
    for(let x=b.left-38;x<b.right+29;x+=18){
      const o=b.offset+(b.offset>0?34:-37)
      const end=x+14+seed(x,o,8)*7
      poly(c,[q(x,o-9),q(end,o-11),q(end,o-5),q(x,o-3)],'#42353b')
      poly(c,[q(x+2,o+8),q(end-2,o+5),q(end,o+11),q(x,o+13)],'#493b3d')
    }
    for(let x=b.left;x<b.right;x+=18){
      const end=Math.min(b.right,x+18),a=b.offset-b.half,d=b.offset+b.half
      const h=8+Math.round(seed(x,b.offset,19)*9),seam=x+5+seed(x,b.offset,3)*6
      poly(c,[q(x,a),q(end,a),q(end,d),q(x,d)],'#443437')
      poly(c,[q(x,a,h),q(end,a,h-2),q(end,d,h),q(x,d,h)],'#7b6659')
      poly(c,[q(x,d,h),q(end,d,h),q(end,d),q(x,d)],'#534044')
      poly(c,[q(x+3,a+2,h),q(end-2,a+3,h),q(end-3,a+5,h),q(x+2,a+5,h)],'#a2826c')
      poly(c,[q(seam,a+6,h),q(seam+3,a+5,h),q(seam+4,d-3,h),q(seam+1,d-3,h)],'#63504b')
    }
    for(const x of [b.left+13,b.right-11]){
      const y=yAt(x)+b.offset,dir=b.offset>0?1:-1
      poly(c,[[x-3,y+dir*7],[x+2,y+dir*9],[x+7,y-23],[x+2,y-26]],'#71604d')
      poly(c,[[x+2,y-25],[x+15,y-23],[x+11,y-14],[x+3,y-16]],'#866357')
    }
  }
  const lanes=[...OPENING_CHARGES,...CAPTAIN_CHARGES,REDOUBT_CHARGE]
  const active=new Map(game.chargeLanes.map(lane=>[lane.id,lane]))
  for(const lane of lanes){
    if(lane.from<bounds.left-60||lane.to>bounds.right+60)continue
    const state=active.has(lane.id)?chargeFrame(active.get(lane.id),game.elapsed):null
    const warning=state?.kind==='warning',off=lane.offset,half=lane.half
    const from=Math.max(lane.to,Math.floor((bounds.left-35)/29)*29),to=Math.min(lane.from,bounds.right+35)
    for(let x=from;x<to;x+=29){
      const end=Math.min(to,x+24)
      // Footprints are not the warning; the salmon stroke shows the exact
      // occupied width only before the rider enters it.
      for(const side of [-1,1]){
        const y=off+side*(8+Math.round(seed(x,off,10)*5))
        poly(c,[q(x,y),q(x+6,y-3),q(x+11,y+1),q(x+3,y+4)],'#473b41')
      }
      if(warning){
        poly(c,[q(x,off-half),q(end,off-half),q(end,off+half),q(x,off+half)],'#c8765c45')
        const warm=state.clock>CHARGE_WARNING*.65?'#e6a280b9':'#b777648f'
        poly(c,[q(x,off-half),q(end,off-half),q(end,off-half+2),q(x,off-half+2)],warm)
        poly(c,[q(x,off+half-2),q(end,off+half-2),q(end,off+half),q(x,off+half)],warm)
      }
    }
  }
}
export function drawFieldRider(c, rider, time) {
  const x=Math.round(rider.x),y=Math.round(rider.y)
  const stride=time?Math.floor(rider.clock*16)%4:1
  const p=(points,fill)=>poly(c,points.map(([a,b])=>[x+a,y+b]),fill)
  dot(c,x+1,y+3,38,8,'#2b252f80')
  for(let i=0;i<5;i++){
    const dx=39+i*7,dust=6+seed(x/16,i,11)*7
    p([[dx,dust-5],[dx+8,dust-4],[dx+5,dust+1],[dx-1,dust]],i<2?'#98746594':'#8b6e6768')
  }
  c.drawImage(fieldRiderSprite(stride),x-60,y-90,124,98)
}
const riderSprites=new Map()
function fieldRiderSprite(stride){
  if(riderSprites.has(stride))return riderSprites.get(stride)
  const sprite=document.createElement('canvas')
  sprite.width=62;sprite.height=49
  const c=sprite.getContext('2d')
  c.setTransform(.5,0,0,.5,30,45)
  const bob=[0,-2,-3,-1][stride]
  const p=(points,fill)=>poly(c,points,fill)
  // Staggered joints, dark far legs, then the chestnut body and rider.
  const gait=[[-17,13,11,-14],[-22,-7,17,7],[5,-21,6,25],[17,4,-17,-5]][stride]
  for(const [i,base] of [-21,-12,17,27].entries()){
    const toe=base+gait[i],knee=base+gait[i]*.49,top=-29+bob,end=i%2?-2:1
    p([[base-4,top],[base+4,top-1],[knee+4,-13],[toe+4,end],
      [toe-4,end+1],[knee-3,-10]],i%2?'#493039':'#352a34')
    p([[toe-4,end-2],[toe+4,end-2],[toe+6,end+1],[toe-4,end+3]],'#291e29')
  }
  p([[-27,-43+bob],[-12,-49+bob],[20,-45+bob],[36,-38+bob],[38,-25+bob],
    [26,-19+bob],[-18,-21+bob],[-29,-29+bob]],'#412b33')
  p([[-25,-40+bob],[-11,-46+bob],[19,-43+bob],[32,-36+bob],[34,-27+bob],
    [22,-23+bob],[-16,-25+bob],[-27,-32+bob]],'#8a594c')
  p([[-18,-41+bob],[-3,-44+bob],[17,-41+bob],[25,-36+bob],[3,-34+bob],[-17,-35+bob]],'#ad745e')
  p([[31,-39+bob],[44,-33+bob],[55,-29+bob],[50,-24+bob],[36,-24+bob],[32,-30+bob]],'#4b3439')
  // Head points into the lane, not in the direction of dust.
  p([[-25,-27+bob],[-32,-44+bob],[-39,-51+bob],[-48,-48+bob],[-53,-41+bob],[-49,-35+bob],
    [-39,-35+bob],[-29,-24+bob]],'#57383a')
  p([[-33,-38+bob],[-39,-49+bob],[-46,-47+bob],[-49,-42+bob],[-47,-37+bob],[-39,-37+bob]],'#ac795e')
  p([[-38,-48+bob],[-40,-57+bob],[-35,-53+bob],[-33,-47+bob]],'#503441')
  p([[-47,-43+bob],[-44,-44+bob],[-42,-42+bob],[-46,-41+bob]],'#e1b290')
  p([[-45,-39+bob],[-30,-36+bob],[-27,-33+bob],[-45,-36+bob]],'#c19b73')
  p([[-6,-44+bob],[12,-45+bob],[19,-27+bob],[3,-24+bob],[-9,-31+bob]],'#643c48')
  p([[-6,-43+bob],[11,-44+bob],[17,-40+bob],[-6,-39+bob]],'#c68570')
  // Bent helmet and cloak match the chapter's red-brown field palette.
  p([[-10,-65+bob],[-2,-72+bob],[10,-68+bob],[16,-52+bob],[6,-40+bob],
    [-7,-44+bob],[-15,-54+bob]],'#393341')
  p([[-11,-59+bob],[-3,-67+bob],[9,-65+bob],[13,-54+bob],[5,-48+bob],[-8,-49+bob]],'#746872')
  p([[-4,-71+bob],[2,-80+bob],[13,-78+bob],[19,-72+bob],[14,-66+bob],[1,-66+bob]],'#554a55')
  p([[0,-72+bob],[5,-77+bob],[13,-75+bob],[15,-71+bob],[5,-69+bob]],'#b3a18e')
  p([[-9,-61+bob],[-30,-49+bob],[-32,-45+bob],[-26,-44+bob],[-4,-55+bob]],'#776068')
  p([[10,-64+bob],[27,-58+bob],[37,-51+bob],[22,-47+bob],[14,-52+bob]],'#98585d')
  p([[16,-58+bob],[30,-54+bob],[35,-50+bob],[22,-51+bob]],'#b87771')
  // Small pixel highlights on tack, joints and a chipped visor.
  p([[-22,-39+bob],[-17,-42+bob],[-12,-42+bob],[-13,-39+bob]],'#d09672')
  p([[12,-39+bob],[24,-37+bob],[28,-33+bob],[15,-34+bob]],'#a96b52')
  p([[8,-33+bob],[12,-33+bob],[14,-30+bob],[10,-29+bob]],'#e5a16c')
  p([[-46,-44+bob],[-43,-44+bob],[-43,-42+bob],[-46,-42+bob]],'#312630')
  p([[-51,-40+bob],[-48,-39+bob],[-49,-36+bob],[-52,-38+bob]],'#d39a79')
  p([[1,-71+bob],[13,-70+bob],[13,-68+bob],[4,-68+bob]],'#d1c3b2')
  p([[-2,-64+bob],[7,-64+bob],[11,-59+bob],[8,-58+bob],[0,-59+bob]],'#91838c')
  p([[14,-60+bob],[26,-57+bob],[24,-54+bob],[14,-55+bob]],'#c17b71')
  for(const x of [-8,0,8])p([[x,-41+bob],[x+3,-41+bob],[x+3,-38+bob],[x,-38+bob]],'#c49c7d')
  riderSprites.set(stride,sprite)
  return sprite
}

function paintBannerStop(c, imgs, point, index, reached) {
  const { x, y } = point
  const side = index ? 1 : -1
  // A rain-slick bank and a broken wagon make each rest visibly different.
  for (let k = 0; k < 4; k++) {
    const px = x - 53 + k * 29
    const py = y + side * (30 + (k % 3) * 4)
    poly(c, [[px-13,py-3],[px+15,py-10],[px+23,py+5],[px-9,py+11]], '#39333b')
    poly(c, [[px-13,py-3],[px+15,py-10],[px+10,py-14],[px-16,py-7]], '#70646a')
  }
  if (index) prop(c, imgs, 'cart', x + 47, y + 64, 0.62)
  else prop(c, imgs, 'rock', x - 47, y - 49, 0.59)
  const pole = { x: x - 29, y: y + side * 27 }
  c.fillStyle = '#8a7260'
  c.fillRect(pole.x, pole.y-37, 3, 36)
  poly(c, [[pole.x+3,pole.y-36],[pole.x+24,pole.y-33],[pole.x+18,pole.y-25],[pole.x+3,pole.y-27]],
    reached ? '#b97168' : '#73505b')
  dot(c, pole.x, pole.y, 9, 4, '#302a36')
}

function paintRollingCargo(c, imgs, loads) {
  for (const load of loads) {
    const { x, y, center } = load
    // Scuffed plank strips follow the actual travel, not a decorative danger ring.
    for (const lane of [-1,1]) {
      for (let k=0;k<7;k++) {
        const at=center-ROLL_AMPLITUDE+k*19
        const dx=lane*(18+(k%3))
        poly(c, [[x+dx,at],[x+dx+2,at-2],[x+dx+3,at+14+(k%2)*3],
          [x+dx,at+14+(k%2)*3]], '#28242880')
      }
    }
    for (const side of [-1,1]) {
      const edge = center + side*(ROLL_AMPLITUDE+14)
      c.fillStyle = '#403733'
      c.fillRect(x-23,edge-3,46,6)
      c.fillStyle = '#a08668'
      c.fillRect(x-23,edge-4,46,2)
    }
    if (load.tied) {
      const end = center + (y < center ? -77 : 77)
      poly(c, [[x-20,y-8],[x-16,y-10],[x-12,end],[x-16,end+2]], '#d0b48b')
      poly(c, [[x+12,y-10],[x+16,y-9],[x+21,end-1],[x+17,end+1]], '#c9a57a')
    } else if (Math.abs(load.velocity)>43 && !load.braced) {
      const sign=Math.sign(load.velocity)
      for(let i=0;i<3;i++)
        poly(c, [[x-18+i*10,y-sign*(18+i*4)],[x-14+i*10,y-sign*(18+i*4)],[x-14+i*10,y-sign*(30+i*5)],[x-17+i*10,y-sign*(29+i*5)]], '#a5977d75')
    }
    dot(c,x,y,24,6,'#16151b90')
    prop(c, imgs, load.id === 1 ? 'crate' : 'barrel', x, y, 0.72)
    if (load.tied) {
      c.fillStyle='#c8aa7e'
      c.fillRect(x-17,y-22,34,3)
      c.fillRect(x-17,y-13,34,2)
    }
  }
}

export function drawCampaignTerrain(c, game, bounds, imgs, time) {
  const { left, top, right, bottom } = bounds
  const salt = game.chapter + (game.memory ? 19 : 0)
  const edge = PALETTES[game.data.style][0]
  c.fillStyle = edge
  c.fillRect(left, top, right - left, bottom - top)
  // Cache visible strips only; the expanded ship does not allocate one long canvas.
  if (groundCache?.data !== game.data) groundCache = { data: game.data, tiles: new Map() }
  const y = Math.min(...game.data.path.map((p) => p[1])) - (game.maxGroundWidth??game.width) - 350
  const b = Math.max(...game.data.path.map((p) => p[1])) + (game.maxGroundWidth??game.width) + 220
  for (let col = Math.floor(left / TILE_W); col <= Math.floor(right / TILE_W); col++) {
    const x = col * TILE_W
    let tile = groundCache.tiles.get(col)
    if (!tile) {
      tile = document.createElement('canvas')
      tile.width = TILE_W
      tile.height = b - y
      const ctx = tile.getContext('2d', { alpha: false })
      ctx.setTransform(1, 0, 0, 1, -x, -y)
      ctx.imageSmoothingEnabled = false
      paintGround(ctx, game, { left: x, top: y, right: x + TILE_W, bottom: b }, imgs)
    }
    groundCache.tiles.delete(col)
    groundCache.tiles.set(col, tile)
    c.drawImage(tile, x, y)
  }
  while (groundCache.tiles.size > 4) groundCache.tiles.delete(groundCache.tiles.keys().next().value)
  if (game.chapter === 12 && !game.memory) {
    paintPublicApproach(c,game,bounds,'dynamic')
    paintWestPass(c,game,bounds,imgs)
    paintRoyalStair(c,game,bounds,imgs)
  }
  if (game.chapter === 11 && !game.memory) {paintClothArcade(c,game,bounds,imgs,'dynamic');paintMarketCrossing(c,game,bounds,imgs)}
  if (game.chapter === 6 && !game.memory) {paintOuterNave(c,game,bounds,'dynamic',imgs);paintOssuary(c,game,bounds,imgs)}
  if (game.chapter === 7 && !game.memory) {paintMintTransfer(c,game,bounds,imgs,'dynamic');paintAssay(c,game,bounds)}
  if (game.chapter === 5 && !game.memory) paintTwinWatch(c,game,bounds,'dynamic',time)
  if(game.chapter===5&&!game.memory&&left<-630&&right>-900){
    const x=-772,y=pathY(game.data.path,x)-game.width-6
    dot(c,x,y,35,9,'#30382d')
    prop(c,imgs,game.index>0?'litbeacon':'beacon',x,y,.62)
  }

  if (game.chapter === 10 && !game.memory) {paintMenderYard(c,game,bounds,'dynamic');paintTextileQuarter(c,game,bounds,imgs,'gates');paintCistern(c,game,bounds,imgs,time)}
  if (game.chapter === 9 && !game.memory) {
    paintGranaryYard(c,game,bounds,imgs,'dynamic')
    paintNorthPass(c,game,bounds,imgs)
    paintFrozenRiver(c,game,bounds,imgs,time)
  }
  const target = game.sled && !game.sled.hitched ? game.sled : game.target
  if (game.sled) {
    for (let i = 0; i < GRAIN_STOPS.length; i++) {
      const { x, y } = game.grainStop(i)
      if (x < left - 80 || x > right + 80) continue
      const lampY = y + (i ? -36 : 46)
      const lampX = x + 32
      const pool = c.createRadialGradient(lampX, lampY - 31, 9, lampX, lampY - 31, 123)
      pool.addColorStop(0, '#edc37b49')
      pool.addColorStop(1, '#edc37b00')
      c.fillStyle = pool
      c.fillRect(lampX - 124, lampY - 155, 248, 248)
      if (i === 2) {
        const planks = [[x-47,y-12],[x+37,y-31],[x+61,y+9],[x-23,y+29]]
        poly(c, planks.map(([x,y]) => [x,y+7]), '#46392e')
        poly(c, planks, '#776a55')
        for (let j = 4; j < 39; j += 7)
          poly(c, [[x-47+j*0.6,y-12+j],[x+37+j*0.6,y-31+j],[x+37+j*0.6,y-29+j],[x-47+j*0.6,y-10+j]], '#a49578')
        prop(c, imgs, 'barrel', x + 46, y + 19, 0.56)
      } else {
        const side = Math.sign(GRAIN_STOPS[i].offset)
        for (let j = 0; j < 6; j++) {
          const px = x - 60 + j * 23, py = y + side * 36 - j * 3
          c.fillStyle = i ? '#788587' : '#6a5e50'
          c.fillRect(px, py - (i ? 18 : 31), i ? 18 : 5, i ? 20 : 34)
          c.fillStyle = '#d0dce0'
          c.fillRect(px + 1, py - (i ? 19 : 32), i ? 16 : 3, 3)
        }
        if (!i) poly(c, [[x-60,y+22],[x+56,y+7],[x+56,y+15],[x-60,y+28]], '#958778')
      }
      prop(c, imgs, 'lamp', lampX, lampY, 0.46)
    }
  }
  if (game.chapter===4&&!game.memory&&game.index>6&&left<689&&right>529) {
    const x=609,y=pathY(game.data.path,x)-game.width-5
    c.strokeStyle='#a18560';c.lineWidth=3;c.beginPath()
    c.moveTo(x-5,y-55);c.lineTo(x-5,y-62);c.lineTo(x+18,y-75);c.stroke()
    c.fillStyle='#bea278';c.fillRect(x+15,y-77,7,4)
  }
  if (game.chapter === 4 && !game.memory && game.index >= 12 && left < 2300 && right > 1850) {
    const loads = game.rollingCargo ?? SHIP_LOADS.map((load,id) => {
      const center=pathY(game.data.path,load.x)
      return {...load,id,center,y:center+(id===1?55:-55),tied:true,velocity:0}
    })
    paintRollingCargo(c,imgs,loads)
  }
  if (game.chapter === 8 && !game.memory) {
    paintFieldRedoubt(c,game,bounds,imgs,'dynamic')
    paintChargeField(c,game,bounds,imgs)
    paintBannerFord(c,game,bounds,time)
  }
  if (game.chapter === 8 && !game.memory && game.index >= 4) {
    for (const [i, mark] of BANNER_STOPS.entries()) {
      if (mark.x < left - 100 || mark.x > right + 100) continue
      paintBannerStop(c, imgs, bannerPoint(mark, pathY(game.data.path, mark.x)), i,
        game.index > 5 || game.rally > i)
    }
  }
  if (game.chapter === 7 && !game.memory && game.index >= 6) {
    for (const [i, span] of VAULT_FLOOR.entries()) {
      if (span.x < left - 70 || span.x > right + 70) continue
      const crossed = game.index > 7 || i < (game.vault >> 1)
      const swung = game.vaultSpan === span && !!(game.vault & 1)
      paintVaultSpan(c, imgs, span, pathY(game.data.path, span.x), swung, crossed, game.width)
    }
  }
  if (game.chapter === 10 && !game.memory) {
    const wheelBeat = game.data.beats.findIndex((b) => b.kind === 'capstan')
    const mark = game.data.beats[wheelBeat]
    if (mark.x > left - 150 && mark.x < right + 120 && game.index >= wheelBeat)
      paintCapstan(c, game.capstan ?? { ...mark, engaged: true, cleared: true, turn: TAU })
  }
  if (game.chapter === 11 && !game.memory) {
    const awningBeat = game.data.beats.findIndex((beat) => beat.kind === 'awnings')
    const past = awningBeat >= 0 && game.index > awningBeat
    if (game.beat?.kind === 'awnings' || past) {
      for (const [i, row] of MARKET_AWNINGS.entries()) {
        if (row.x > left - 70 && row.x < right + 70)
          paintMarketAwning(c, imgs, { ...row, y: pathY(game.data.path, row.x) }, past || i < game.awningIndex, game.width)
      }
    }
  }
  if (game.chapter === 6 && !game.memory && right > 15 && left < 340) {
    const relayBeat = game.data.beats.findIndex((b) => b.kind === 'relay')
    if (game.index >= relayBeat)
      paintChoirRelay(c, imgs, game.index > relayBeat ? 5 : game.relay, game.index > relayBeat)
  }
  if (game.chapter === 12 && !game.memory && right > -730 && left < -450 && game.index > 0)
    paintGateBraces(c, imgs, game.beat?.kind === 'brace-gate' ? game.braces : WEST_BRACED)
  if (game.chapter === 5 && !game.memory) {
    paintDraftPass(c,game,bounds,imgs,time)
    paintSignalOptic(c,game,bounds,imgs)
  }
  if (game.chapter === 5 && !game.memory && game.index >= 3 && left < 30 && right > -280)
    paintEmberPass(c, game, imgs, time)
  if (target) {
    if (game.data.style === 'ship' && game.memory && game.index > 0 && game.index % 3 === 2) {
      poly(
        c,
        [
          [target.x + 30, target.y - 24],
          [target.x + 26, target.y - 115],
          [target.x + 33, target.y - 118],
          [target.x + 37, target.y - 24],
        ],
        '#735940',
      )
      poly(
        c,
        [
          [target.x + 26, target.y - 115],
          [target.x + 94, target.y - 102],
          [target.x + 33, target.y - 88],
        ],
        '#6d4548',
      )
    }
    const active = game.beat.kind === 'hold' && game.squadStarted
    const p = game.player
    const dx = target.x - p.x,
      dy = target.y - p.y
    const dist = Math.hypot(dx, dy)
    if (dist > 58) {
      for (let i = 1; i < 5; i++) {
        const f = Math.min(0.9, (i * 27) / dist)
        if (f < 0.88) dot(c, p.x + dx * f, p.y + dy * f, 3, 1.5, '#f2c76caa')
      }
    }
    dot(c, target.x, target.y, active ? 68 : 21, active ? 38 : 10, '#f4c96416', '#cfac66')
    if (active) {
      c.beginPath()
      c.ellipse(
        target.x,
        target.y,
        67,
        37,
        0,
        -Math.PI / 2,
        -Math.PI / 2 + (TAU * game.held) / game.beat.seconds,
      )
      c.strokeStyle = '#ffe1a0'
      c.lineWidth = 3
      c.stroke()
    }
  }
  if (game.conductor) {
    const { x, y, charged } = game.conductor
    const edge = charged ? '#f8dd9e' : '#89c5dc'
    dot(c, x, y, 22, 7, '#292639')
    c.fillStyle = '#644534'
    c.fillRect(x - 6, y - 84, 11, 84)
    c.fillStyle = edge
    c.fillRect(x - 3, y - 82, 3, 76)
    dot(c, x, y - 80, 5, 3, edge)
  }
  if (game.patrol) {
    const { x, y, radius } = game.patrol
    dot(c, x, y, radius, radius * 0.63, '#ffd37b32', '#e4ac69')
    prop(c, imgs, 'lamp', x, y, 0.4)
  }
  if (game.mirrorSweep) {
    const a = game.mirrorSweep,
      nx = -a.dy * a.width,
      ny = a.dx * a.width,
      sx = a.x + a.dx * a.travel,
      sy = a.y + a.dy * a.travel,
      ex = a.x + a.dx * a.range,
      ey = a.y + a.dy * a.range
    // A bright, shrinking lane is readable even in rain and without motion
    // effects. The blade cannot hit behind the travelled segment again.
    poly(c, [[sx+nx,sy+ny],[ex+nx,ey+ny],[ex-nx,ey-ny],[sx-nx,sy-ny]], '#b73c4a72')
    c.beginPath()
    c.moveTo(sx+nx,sy+ny);c.lineTo(ex+nx,ey+ny)
    c.lineTo(ex-nx,ey-ny);c.lineTo(sx-nx,sy-ny)
    c.strokeStyle='#ffd49b';c.lineWidth=2;c.stroke()
    const progress=a.left>0?1-a.left/a.windup:1
    const tx=sx+(ex-sx)*progress,ty=sy+(ey-sy)*progress
    c.beginPath();c.moveTo(sx,sy);c.lineTo(tx,ty)
    c.strokeStyle='#fff1c6';c.lineWidth=3;c.stroke()
  }
  if (game.warning) {
    const { x, y, radius, life } = game.warning
    dot(c, x, y, radius, radius * 0.6, '#f7764b55', '#ffa47b')
    dot(
      c,
      x,
      y,
      Math.max(2, radius * (1 - life / 0.85)),
      Math.max(2, radius * 0.6 * (1 - life / 0.85)),
      '#ffb16b51',
    )
  }
  if (game.memory || game.data.style === 'cathedral' || internalShip(game, game.player.x)) {
    const p = game.player,
      lit = game.data.style === 'cathedral' && game.flare > 0
    const lamp=game.cryptLamp
    const center=lamp && !lamp.carried ? lamp : p
    const radius = lit ? 315 : lamp ? lamp.carried ? 210 : 275 : game.memory ? 225 : game.naveStop ? 245 : game.chapter===4&&!game.memory ? 230 : 145
    const g = c.createRadialGradient(center.x, center.y - 12, 24, center.x, center.y - 12, radius)
    g.addColorStop(0, '#12152200')
    g.addColorStop(1, game.memory ? '#12152276' : game.chapter===6&&game.naveStop ? '#10131c91' : '#10131cc4')
    c.fillStyle = g
    c.fillRect(left, top, right - left, bottom - top)
  }
  if (time && ['storm', 'snow', 'rain'].includes(game.sky)) {
    const snow = game.sky === 'snow'
    for (let i = 0; i < 75; i++) {
      const px = left + fract(seed(i, 1, salt) + time * (snow ? -0.017 : -0.079)) * (right - left)
      const py = top + fract(seed(i, 2, salt) + time * (snow ? 0.037 : 0.28)) * (bottom - top)
      c.fillStyle = snow ? '#dae4eb92' : '#a5cfee45'
      if (snow) c.fillRect(Math.round(px), Math.round(py), 2, 2)
      else
        poly(
          c,
          [
            [px, py],
            [px + 2, py],
            [px - 3, py + 9],
          ],
          '#a5cfee48',
        )
    }
  }
}

const CIVILIAN = {
  Kael: ['#322e34', '#685753', '#995957'],
  Danek: ['#302c3b', '#62606c', '#9d784d'],
  Sabin: ['#34322b', '#665a45', '#bdad76'],
  Isidor: ['#2c2938', '#555365', '#a397a5'],
  Corvin: ['#3a2e36', '#694751', '#ba945e'],
  Hadda: ['#342d37', '#785050', '#c67d65'],
  Danek: ['#2e3035', '#5a6b73', '#cbba8f'],
  Mathis: ['#293843', '#557385', '#b9a778'],
  Brask: ['#343231', '#7c6654', '#aa8b66'],
  Lucan: ['#333644', '#59647b', '#b1a28d'],
  Aled: ['#382a36', '#75505f', '#a96d5e'],
}
export function drawGrainSled(c, sled) {
  c.save()
  c.translate(Math.round(sled.x), Math.round(sled.y))
  dot(c, 0, 0, 36, 15, '#20263268')
  // Iron runners under an ash frame. Two canvas sacks are lashed across it.
  poly(c, [[-31,0],[32,-11],[37,-19],[38,-12],[33,-6],[-30,5]], '#394957')
  poly(c, [[-19,12],[44,1],[49,-7],[49,0],[43,7],[-18,17]], '#333e4a')
  poly(c, [[-33,-8],[28,-19],[44,0],[-18,12]], '#86725a')
  poly(c, [[-18,12],[44,0],[43,5],[-18,17]], '#534537')
  for (const [x, y] of [[-25,-14],[0,-17]]) {
    poly(c, [[x,y],[x+4,y-8],[x+21,y-11],[x+27,y-7],[x+28,y+6],[x+21,y+10],[x+3,y+12]], '#80705b')
    poly(c, [[x,y],[x+4,y-8],[x+21,y-11],[x+27,y-7],[x+23,y+2],[x+5,y+6]], '#c4b58c')
    c.fillStyle = '#eadcb4'
    c.fillRect(x+5,y-7,14,2)
  }
  c.lineWidth = 2
  c.strokeStyle = '#b49a68'
  c.beginPath()
  c.moveTo(-21,-16)
  c.lineTo(-6,12)
  c.moveTo(4,-21)
  c.lineTo(20,8)
  c.stroke()
  c.restore()
}

export function drawCampaignWalker(c, game, imgs, time) {
  const p = game.player
  const role = game.data.role || 'Kael'
  if(role==='Kael'&&game.chapter===11&&!game.memory){
    drawUnarmedKael(c,p,time)
    return true
  }
  const im = { Varric: imgs.varric, Ilse: imgs.ilse }[role]
  const walking = p.moving && time
  const step = walking ? Math.floor(time * 10) % 4 : 0
  const bob = walking && step % 2 ? -1 : 0
  c.save()
  c.translate(Math.round(p.x), Math.round(p.y) + bob)
  c.scale(p.fx < 0 ? -1 : 1, 1)
  if (im) {
    const size = 144
    c.filter = 'saturate(78%) brightness(90%)'
    c.drawImage(im, step * size, walking ? 144 : 0, size, size, -72, -110, 144, 144)
  } else {
    const [ink, coat, cuff] = CIVILIAN[role] || CIVILIAN.Kael
    const rect = (x, y, w, h, color) => {
      c.fillStyle = color
      c.fillRect(x, y, w, h)
    }
    if (role === 'Hadda') {
      c.save()
      c.translate(12, -18)
      c.rotate(p.bannerLow ? -0.91 : -0.12)
      rect(-2, -72, 4, 75, '#b3a083')
      rect(-2, -75, 4, 4, '#dab47a')
      const sway = walking ? (step % 2 ? 3 : 0) : 0
      poly(c, [[2,-71],[24,-68+sway],[43,-61+sway],[31,-48],[39,-41],[2,-46]], '#713b47')
      poly(c, [[2,-71],[24,-68+sway],[43,-61+sway],[34,-61],[2,-67]], '#c47a76')
      rect(9, -61, 13, 3, '#cc906f')
      rect(14, -65, 3, 12, '#cc906f')
      c.restore()
    }
    rect(-13, -6, 25, 5, '#131620')
    rect(-12, -15, 8, 14 + (step % 2), ink)
    rect(4, -17, 8, 14 - (step % 2), ink)
    rect(-13, -37, 27, 23, ink)
    rect(-10, -39, 19, 23, coat)
    rect(-6, -38, 10, 20, cuff)
    rect(7, -34, 6, 12, ink)
    rect(10, -26, 5, 6, cuff)
    rect(-10, -48, 16, 13, ink)
    rect(-8, -50, 12, 4, coat)
    rect(0, -44, 9, 7, '#ae846e')
    rect(5, -43, 4, 2, ink)
    rect(-7, -17, 15, 2, '#aa8963')
    if (role === 'Kael') {
      rect(-13, -43, 5, 31, '#754445')
      rect(-17, -35, 5, 25, '#503941')
    }
    if (role === 'Isidor' || role === 'Lucan' || role === 'Mathis') {
      rect(12, -26, 4, 8, cuff)
      rect(14, -25, 3, 6, '#d1b88d')
    }
  }
  c.restore()
  return true
}

// Edrean's face is reserved for the final room. The crown sits low, above one tired eye.
export function drawCampaignSpeaker(canvas, name) {
  if (name !== 'edrean') return false
  canvas.width = canvas.height = 48
  const c = canvas.getContext('2d')
  const rect = (x, y, w, h, color) => {
    c.fillStyle = color
    c.fillRect(x, y, w, h)
  }
  rect(0, 0, 48, 48, '#211f2a')
  rect(4, 35, 40, 13, '#252c37')
  rect(9, 32, 29, 16, '#444354')
  rect(9, 34, 8, 14, '#615645')
  rect(31, 33, 7, 15, '#8e6e48')
  rect(15, 10, 19, 24, '#3a2930')
  rect(17, 12, 16, 20, '#c09374')
  rect(15, 13, 4, 16, '#8a645c')
  rect(29, 15, 4, 15, '#93675c')
  rect(16, 26, 4, 8, '#595056')
  rect(20, 29, 12, 5, '#685858')
  rect(19, 18, 4, 2, '#453442')
  rect(28, 18, 4, 2, '#453442')
  rect(21, 25, 6, 2, '#9c6d64')
  rect(20, 31, 8, 2, '#3a3039')
  rect(23, 33, 4, 2, '#b09279')
  rect(13, 7, 21, 6, '#926d43')
  rect(14, 5, 3, 8, '#d3b17a')
  rect(22, 3, 4, 10, '#ddc090')
  rect(31, 6, 3, 6, '#bc9362')
  rect(18, 9, 12, 2, '#e2c793')
  rect(23, 7, 2, 2, '#7d635f')
  rect(23, 39, 4, 7, '#b99162')
  rect(24, 40, 2, 5, '#e7ca90')
  return true
}
