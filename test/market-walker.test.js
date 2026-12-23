import test from 'node:test'
import assert from 'node:assert/strict'
import { drawUnarmedKael } from '../src/marketWalker.js'

test('unarmed Kael caches three pixel poses and anchors each at his feet', () => {
  const canvases=[]
  const original=globalThis.document
  globalThis.document={
    createElement(kind){
      assert.equal(kind,'canvas')
      const fills=[]
      const canvas={fills,getContext(){return {set fillStyle(c){assert.match(c,/^#[0-9a-f]{6}$/)},fillRect(x,y,w,h){fills.push([x,y,w,h])}}}}
      canvases.push(canvas);return canvas
    },
  }
  try{
    const calls=[]
    const ctx={save(){calls.push('save')},restore(){calls.push('restore')},translate(...args){calls.push(['translate',...args])},scale(...args){calls.push(['scale',...args])},drawImage(...args){calls.push(['image',...args])}}
    for(const t of [0,.1,.2,.3,.4,.5,.7])drawUnarmedKael(ctx,{x:31.4,y:77.7,fx:-1,moving:true},t)
    assert.equal(canvases.length,3)
    for(const can of canvases){
      assert.equal(can.width,21)
      assert.equal(can.height,35)
      assert.ok(can.fills.length>300)
      for(const [x,y,w,h] of can.fills)assert.ok(x>=0&&y>=0&&x+w<=can.width&&y+h<=can.height)
    }
    assert.equal(calls.filter(c=>c==='save').length,7)
    assert.equal(calls.filter(c=>c==='restore').length,7)
    assert.ok(calls.filter(c=>Array.isArray(c)&&c[0]==='scale').every(c=>c[1]===-1))
    for(const call of calls.filter(c=>Array.isArray(c)&&c[0]==='image'))assert.deepEqual(call.slice(2),[-21,-70,42,70])
    assert.equal(ctx.imageSmoothingEnabled,false)
  }finally{
    if(original===undefined)delete globalThis.document
    else globalThis.document=original
  }
})
