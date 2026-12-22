// The removable windlass crank lives in the northern loading court. The
// staggered cargo lanes let Kael approach from either side of the pickets.
export const QUAY_CRANK = Object.freeze({x:1810,y:-320})
export const QUAY_APPROACH = Object.freeze({x:1800,y:-155})
export const QUAY_STORE_STACKS = Object.freeze([
  [1675,-218],[1730,-218],[1845,-238],[1900,-238],
  [1665,-345],[1720,-345],[1805,-395],[1925,-352],
].map(([x,y])=>({name:'crate',x,y,rx:24,ry:14,ground:true})))
export const inQuayStore = p=>p.x>1540&&p.x<2024&&p.y<-160&&p.y>-550
export const quayCrankState = (raw,down,phase) => ({
  cleared:down||(phase>=1&&raw?.eastStoreCleared===true),
  taken:down||(phase>=1&&raw?.eastStoreCleared===true&&raw?.eastCrankTaken===true),
})

// Clip a locked bow line against the same cargo footprints that obstruct
// movement. Use the nearest intersection, so shooting from a flank works.
export function clipQuayBolt(e,tx,ty){
  let hit=1
  for(const o of QUAY_STORE_STACKS){
    let near=0,far=1
    for(const [start,d,lo,hi] of [
      [e.x,tx-e.x,o.x-o.rx,o.x+o.rx],
      [e.y,ty-e.y,o.y-o.ry,o.y+o.ry],
    ]){
      if(Math.abs(d)<1e-6){if(start<lo||start>hi){near=2;break}}
      else{
        const a=(lo-start)/d,b=(hi-start)/d
        near=Math.max(near,Math.min(a,b))
        far=Math.min(far,Math.max(a,b))
      }
    }
    if(near<=far&&far>=0&&near<hit)hit=near
  }
  return {x:e.x+(tx-e.x)*hit,y:e.y+(ty-e.y)*hit,covered:hit<1}
}
