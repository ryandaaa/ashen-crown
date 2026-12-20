import test from 'node:test'
import assert from 'node:assert/strict'
import {
  encodeBackup,
  decodeBackup,
  readJourney,
  chapterFromSave,
  formatTime,
} from '../src/releaseSave.js'
test('backup round trips older fields including Ironhold winches without bringing unknown data', () => {
  const raw = {
    x: 360,
    y: 192,
    area: 'ironhold',
    ironholdStage: 'run',
    woodsStage: 'complete',
    chainsCut: ['warehouse', 'east', 'east', 'unknown'],
    ironholdTasks: {
      tollWinches: ['toll-west', 'bad url'],
      craneWinches: ['crane-north'],
      gangplankDown: true,
      warehouseSluice: true,
    },
    interludes: ['bread', 'other-private'],
    secret: 'not a game field',
  }
  const restored = decodeBackup(encodeBackup(raw))
  assert.equal(chapterFromSave(restored), 3)
  assert.deepEqual(restored.chainsCut, ['warehouse', 'east'])
  assert.deepEqual(restored.ironholdTasks, {
    tollWinches: ['toll-west'],
    craneWinches: ['crane-north'],
    gangplankDown: true,
    warehouseSluice: true,
  })
  assert.deepEqual(restored.interludes, ['bread'])
  assert.equal('secret' in restored, false)
})
test('backup preserves a partial set piece and campaign playtime', () => {
  const raw = {
    campaign: { chapter: 4, beat: 0, circuit: 1 },
    journey: { chapters: { 4: 92.8, 19: 500 }, complete: false },
  }
  assert.deepEqual(decodeBackup(encodeBackup(raw)), {
    campaign: { chapter: 4, memory: null, beat: 0, layout: 2, circuit: 1 },
    journey: { chapters: { 4: 92.8 }, complete: false },
  })
  assert.equal(formatTime(92.8), '1:32')
  assert.deepEqual(readJourney({ chapters: { 1: -2, 2: Infinity, 3: 12 } }).chapters, { 3: 12 })
})
test('invalid save import fails closed', () => {
  for (const bad of [
    '[]',
    'not json',
    'x'.repeat(65537),
    '{"game":"ashen-crown","version":2,"save":{"x":0,"y":0}}',
    '{"game":"ashen-crown","version":1,"save":{"campaign":{"chapter":99,"beat":0}}}',
  ]) {
    assert.throws(() => decodeBackup(bad))
  }
})
