// Kael has put away his sword in the occupied capital. A travel-worn red
// cloak and bare hands preserve his silhouette without suggesting combat.
const body=[
'.........iii.........',
'.......iihhhii.......',
'......ihHHHHhhi......',
'.....ihHHhhhhHhi.....',
'.....ihhhhhhHhhi.....',
'.....ihhhsssssii.....',
'.....ihhsSSSSssi.....',
'.....ihhsSSiisSi.....',
'......ihsSSssssi.....',
'......ihssSSsssi.....',
'.......iissssi.......',
'.......iiccci........',
'......irrccCCii......',
'.....irrrcCCCCci.....',
'....irRrcCCccCCci....',
'....irRrcCCcmmCCci...',
'...irRRrcCmmMmcCCi...',
'...irRrrcCmmMmcssi...',
'...irRrcCCmmMmssis...',
'..irRrrcCCmmmmsssi...',
'..irRrcCCmmmmmcii....',
'..irrRcCmmMmmmci.....',
'..irrRcCCmmmmcci.....',
'..irrRcCkKKKKkci.....',
'.irrRrcCcCccCCci.....',
'.irrRrcCCcCCcCci.....',
'.irRrrcCccCCCcci.....',
'..irrriiiccccii......',
'...iiii..iccci.......',
]
const legs=[
['.......ibbi.ibbi.....','.......ibBi.ibBi.....','.......ibbi.ibbi.....','......ibbbi.ibbi.....','......iBBBi.ibBBi....','......iiiii.iiiii....'],
['......ibbi...ibbi....','.....ibBi....ibbi....','....ibbbi.....ibBi...','...ibbBi.......ibbi..','...iBBBi.......ibBBi.','...iiiii.......iiiii.'],
['........ibbi.ibbi....','.........ibbiibBi....','.........ibbiibbi....','.........ibbbiibi....','.........ibBBiBBBi...','.........iiiiiiiii...'],
]
const palette={i:'#24242d',h:'#48404a',H:'#79636a',s:'#b78369',S:'#e1b28e',r:'#743e48',R:'#b36360',c:'#494853',C:'#77717a',m:'#6d5d52',M:'#9b8571',k:'#81624e',K:'#b49a72',b:'#383b46',B:'#706068'}
const frames=new Map()
function frame(step){
  if(frames.has(step))return frames.get(step)
  const canvas=document.createElement('canvas')
  canvas.width=21;canvas.height=body.length+legs[step].length
  const c=canvas.getContext('2d')
  for(const [y,row] of [...body,...legs[step]].entries())for(const [x,pixel] of [...row].entries()){
    if(!palette[pixel])continue
    c.fillStyle=palette[pixel];c.fillRect(x,y,1,1)
  }
  frames.set(step,canvas);return canvas
}
export function drawUnarmedKael(c,p,time){
  const walk=Boolean(p.moving&&time)
  const step=walk?[0,1,0,2][Math.floor(time*10)%4]:0
  const im=frame(step)
  c.save()
  c.imageSmoothingEnabled=false
  c.translate(Math.round(p.x),Math.round(p.y)-(walk&&step?1:0))
  c.scale(p.fx<0?-1:1,1)
  c.drawImage(im,-21,-im.height*2,42,im.height*2)
  c.restore()
}
