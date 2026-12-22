import { test } from 'node:test'
import assert from 'node:assert/strict'
import { CampaignGame, pathY, readCampaignSave } from '../src/campaign.js'
import { ROYAL_SPANS, ROYAL_STOPS, royalStairBlocked, royalSpanDown, royalPoint } from '../src/royalStair.js'

const seed={chapter:12,layout:2,beat:11}
const phaseMatrix=[
  [false,false],[true,false],[true,false],[false,true],[false,true],[true,true],[true,true],
]
test('the counterweight cannot lower both spans until the far prop is set',()=>{
  for(const [phase,expected] of phaseMatrix.entries())
    assert.deepEqual(ROYAL_SPANS.map((_,i)=>royalSpanDown(i,phase)),expected)
})

test('each lowered deck admits only its own lane; the whole unbridged width is blocked',()=>{
  for(const [phase,down] of phaseMatrix.entries()){
    for(const [i,s] of ROYAL_SPANS.entries()){
      const mid=(s.left+s.right)/2
      assert.equal(royalStairBlocked(mid,s.offset,phase),!down[i])
      assert.equal(royalStairBlocked(mid,s.offset+s.halfWidth+1,phase),true)
      assert.equal(royalStairBlocked(mid,s.offset-s.halfWidth-1,phase),true)
      assert.equal(royalStairBlocked(s.left-1,s.offset,phase),false)
      assert.equal(royalStairBlocked(s.right+1,s.offset,phase),false)
    }
  }
})

test('checkpoints always reopen the same deck and spawn on a solid landing',()=>{
  for(let royal=0;royal<ROYAL_STOPS.length;royal++){
    const g=new CampaignGame({...seed,royal})
    const s=g.checkpointState()
    assert.equal(s.royal??0,royal)
    assert.equal(g.blocked(g.player.x,g.player.y),false)
    const reloaded=new CampaignGame(s)
    assert.deepEqual(reloaded.checkpoint(),g.checkpoint())
    assert.equal(reloaded.royalPhase,royal)
  }
})

test('legacy and late saves never appear inside a missing span',()=>{
  const legacy=new CampaignGame({chapter:12,beat:5})
  assert.equal(legacy.index,10)
  assert.equal(legacy.royalPhase,0)
  const later=new CampaignGame({...seed,beat:12})
  assert.equal(later.royalPhase,ROYAL_STOPS.length)
  assert.ok(later.player.x>ROYAL_SPANS[1].right)
  assert.equal(later.blocked(later.player.x,later.player.y),false)
  assert.equal(readCampaignSave({...seed,royal:9}).royal,undefined)
  assert.equal(readCampaignSave({...seed,beat:13,royal:3}).royal,undefined)
})

test('the prop is an action at the far stair, not an automatic event or remote use',()=>{
  const game=new CampaignGame({...seed,royal:4})
  assert.equal(game.prompt(),null)
  assert.deepEqual(game.act(),[])
  for(let i=0;i<90;i++)game.step(.1)
  assert.equal(game.royal,4)
  Object.assign(game.player,royalPoint(ROYAL_STOPS[4],x=>pathY(game.data.path,x)))
  assert.ok(game.act().some(e=>e.type==='checkpoint'))
  assert.equal(game.royal,5)
  assert.deepEqual(ROYAL_SPANS.map((_,i)=>royalSpanDown(i,game.royalPhase)),[true,true])
})

test('reopening the stair does not change the king’s door or the ending sequence',()=>{
  const g=new CampaignGame({...seed,beat:13})
  Object.assign(g.player,g.target)
  const lines=g.speak()
  assert.equal(lines[0][0],'King Edrean')
  assert.match(lines[1][1],/come up the steps to read it themselves/)
  g.advance([])
  assert.equal(g.beat,undefined)
})
