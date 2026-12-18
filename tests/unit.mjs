import test from 'node:test'
import assert from 'node:assert/strict'
import { clock, gap, recommend, minute } from '../lib/gap.ts'

const now=Date.parse('2026-12-16T12:18Z')
const deadline=now+30*minute
const next={id:'class',title:'Class',start:deadline,end:deadline+minute,place:'king'}
const plan={id:'plan',title:'Study',detail:'',place:'dreadnought',duration:21,kind:'Study',tags:[],capacity:2,min:1,members:[],expires:deadline}
const options={origin:'dreadnought',buffer:5,interests:[],filters:[],maxWalk:15}

test('accepts exact fit and rejects a one-minute overrun',()=>{
  assert.equal(recommend(now,[next],[plan],options)[0].leave,now+21*minute)
  assert.equal(recommend(now,[next],[{...plan,duration:22}],options).length,0)
})
test('rejects full, expired and missed fixed-start activities',()=>{
  assert.equal(recommend(now,[next],[{...plan,members:['a','b']},{...plan,expires:now},{...plan,start:now-1}],options).length,0)
})
test('uses active commitments even when timetables overlap',()=>{
  const earlier={...next,start:now-minute,end:deadline}
  assert.equal(gap(now,[earlier,next]).minutes,0)
  assert.equal(recommend(now,[earlier,next],[plan],options).length,0)
})
test('London display crosses the DST jump',()=>{
  assert.equal(clock(Date.parse('2026-03-29T00:59Z')),'00:59')
  assert.equal(clock(Date.parse('2026-03-29T01:00Z')),'02:00')
})
