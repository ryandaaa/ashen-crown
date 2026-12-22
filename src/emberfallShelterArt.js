// Village work clothes in the same hard-edged two-pixel scale as Emberfall's
// existing character sheets. Both residents share the walk cycle, but their
// caps, coat colors and aprons distinguish them at a glance.
const rows = [
'.......dddd........',
'.....ddhhhhd.......',
'....dhHHHhhhd......',
'...dhHHhhhhhhd.....',
'...dHHhddddddd.....',
'...ddhhssSSssd.....',
'....dssSSSSscd.....',
'...dsSSSScsscd.....',
'...dsSSsssscd......',
'....dssssccd.......',
'.....ddsssd........',
'.....dccccdd.......',
'....dCCcmmccdd.....',
'...dCCcMmmmcccd....',
'..dCCcMmmmaaacd....',
'..dCccMmmaaAacd....',
'.dCCcsmmAaAAacd....',
'.dCcssdAaAAaMccd...',
'..dssddAaAAaMmcd...',
'..ddcddAaAaaMmcd...',
'...dcddAaaaMmmcd...',
'...dccdAaamMmmcd...',
'...dccdMammMMmcd...',
'...dccdmmmmmmccd...',
'....dcccccccccdd...',
'....dCCccccCCcd....',
'....dccccccCCcd....',
'.....ddcddccdd.....',
]
const legs = [
['.....dbbd.dbbd.....','.....dbBd.dbbd.....','.....dbbd.dbBd.....','.....dbbd.dbbd.....','....dbBBd.dbbd.....','....dddd.ddddd.....'],
['....dbbd..dbbd.....','...dbBbd...dbbd....','...dbbd....dbBd....','..dbBBd.....dbd....','..dddd......dbBd...','............dddd...'],
['......dbbd.dbbd....','......dbbd.dbbd....','.......dbd.dbbd....','.......dbd.dbBbd...','.......dbd..dbBd...','......dddd..dddd...'],
]
const base = {d:'#302631',s:'#c78f66',S:'#f4c790',c:'#513c36',b:'#513d39',B:'#967353'}
const colors = {
  ochre:{...base,h:'#73503b',H:'#b28a52',C:'#ad824e',m:'#966540',M:'#c19558',a:'#c2ab83',A:'#e5d5aa'},
  indigo:{...base,h:'#43404f',H:'#7b7891',C:'#6e7f91',m:'#495d71',M:'#8497a0',a:'#7d7c69',A:'#bcb697'},
}
const cache=new Map()
function sprite(coat,phase) {
  const key=coat+phase
  if(cache.has(key))return cache.get(key)
  const canvas=document.createElement('canvas')
  canvas.width=19;canvas.height=34
  const ctx=canvas.getContext('2d')
  const pal=colors[coat]
  for(const [y,row] of [...rows,...legs[phase]].entries())for(const [x,ch] of [...row].entries()){
    if(pal[ch]){ctx.fillStyle=pal[ch];ctx.fillRect(x,y,1,1)}
  }
  // Dark eye, lower cap shadow, and a single exposed apron seam.
  ctx.fillStyle='#3b3032';ctx.fillRect(5,7,1,1)
  ctx.fillStyle='#b77c56';ctx.fillRect(4,8,2,1)
  cache.set(key,canvas)
  return canvas
}
export function drawResident(c,a) {
  const phase=a.waiting?0:Math.floor(a.stride)%3
  const im=sprite(a.coat,phase)
  const x=Math.round(a.x),y=Math.round(a.y)
  const crouch=a.waiting?4:0
  c.save()
  c.imageSmoothingEnabled=false
  c.drawImage(im,x-19,y-68+crouch,38,68-crouch)
  c.restore()
}
