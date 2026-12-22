import assert from 'node:assert/strict'
import {route,sample,depot} from '../lib/roads.ts'
let origin=depot
let mode='ok',calls=0
globalThis.fetch=async url=>{
  calls++
  let u=new URL(url)
  const coords=u.pathname.split('/').at(-1).split(';').map(p=>p.split(',').map(Number))
  assert.deepEqual(coords[0],[origin[1],origin[0]])
  assert.equal(u.pathname.includes('/driving/'),true)
  if(mode==='offline')return {ok:false,status:503}
  if(u.pathname.startsWith('/table/')){
    const distances=[[0,2000,8000],[9000,0,1000],[3000,6000,0]]
    if(mode==='disconnect')distances[0][1]=null
    return {ok:true,json:async()=>({code:'Ok',sources:coords.map(location=>({location,distance:0})),distances,durations:[[0,300,1200],[1200,0,240],[360,600,0]]})}
  }
  assert.equal(coords.length,4)
  const legs=coords.slice(1).map((p,i)=>({duration:[300,240,360][i],distance:[2000,1000,3000][i],steps:[{geometry:{coordinates:[coords[i],[28.84,47.02],p]}}]}))
  return {ok:true,json:async()=>({code:'Ok',routes:[{legs}]})}
}
const run=()=>route(sample.slice(0,2),1,65,'Hybrid',new AbortController().signal)
const result=await run()
assert.deepEqual(result.routes,[[1,2]])
assert.deepEqual(result.minutes,[23])
assert.deepEqual(result.km,[6])
assert.deepEqual(result.lines[0][1],[47.02,28.84])
assert.equal(calls,2)
origin=[47.03,28.81]
const moved=await route(sample.slice(0,2),1,65,'Hybrid',new AbortController().signal,origin)
assert.deepEqual(moved.lines[0][0],origin)
assert.deepEqual(moved.lines[0].at(-1),origin)
assert.deepEqual(moved.snapped[0],origin)
origin=depot
mode='disconnect'
await assert.rejects(run,/unreachable/)
mode='offline'
await assert.rejects(run,/503/)
console.log('Road matrix, geometry, travel time, unreachable pair and service error tests passed')

assert.equal(result.comparison.baseline,6)
assert.equal(result.comparison.selected,6)
assert.deepEqual(result.comparison.oneLess,[1,2])
assert.deepEqual(result.timeline[0].map(l=>[l.id,l.depart,l.arrival,l.end]),[[1,0,5,9],[2,9,13,17],[0,17,23,23]])
mode='ok'
const waiting=await route([{...sample[0],start:10},sample[1]],1,65,'Rebalance',new AbortController().signal)
assert.equal(waiting.timeline[0][0].start,10)
assert.equal(waiting.minutes[0],28)
const failed=await route(sample.slice(0,2),1,1,'Rebalance',new AbortController().signal)
assert.equal(failed.missed.length,2)
assert.equal(failed.lines.length,0)
console.log('Rebalance, service, waiting and infeasible trip checks passed')
