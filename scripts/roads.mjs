import assert from 'node:assert/strict'
import './driver-demo.mjs'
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

import {recover} from '../lib/roads.ts'
import {readFileSync} from 'node:fs'
const snapshot=JSON.parse(readFileSync('public/sample-roads.json','utf8')).plan
const rescue=(stops=sample,at=14)=>recover(snapshot,stops,65,0,at,new AbortController().signal)
globalThis.fetch=async()=>{throw new TypeError('Offline')}
const restored=await rescue()
assert.deepEqual(restored.routes[0],[2])
assert.deepEqual(restored.timeline[0][0],snapshot.timeline[0][0])
assert.equal(restored.rescue.estimated,true)
assert.deepEqual(restored.rescue.transfers.flat().sort(),[1,3])
assert.equal(new Set(restored.routes.flat()).size,9)
assert.equal(restored.routes.flat().length,9)
assert.equal(snapshot.rescue,undefined)
for(const [i,ids] of restored.rescue.transfers.entries()){
  const events=restored.timeline[i].map(l=>l.id)
  for(const id of ids)assert(events.includes(-1)&&events.indexOf(-1)<events.indexOf(id))
  assert(restored.rescue.peak[i]<=65)
}
const tight=await rescue(sample.map((s,i)=>i===0?{...s,end:14}:s))
assert(tight.missed.includes(1))
await assert.rejects(rescue(sample,500),/no undelivered/)
globalThis.fetch=async url=>{
 const coords=new URL(url).pathname.split('/').at(-1).split(';').map(p=>p.split(',').map(Number))
 const durations=coords.map((_,i)=>coords.map((_,j)=>i===j?0:60))
 const legs=coords.slice(1).map((p,i)=>({duration:60,distance:500,steps:[{geometry:{coordinates:[coords[i],p]}}]}))
 return {ok:true,json:async()=>({code:'Ok',durations,routes:[{legs}]})}
}
const online=await rescue(sample,snapshot.timeline[0][0].start+1)
assert.equal(online.rescue.estimated,false)
assert.deepEqual(online.routes[0],[])
assert.equal(online.rescue.transfers.flat().length,3)
assert.equal(online.missed.length,0)
console.log('Mid-trip transfers, load limits, interrupted service and missed deadlines passed')
const solo=await recover(result,sample.slice(0,2),65,0,3,new AbortController().signal)
assert.deepEqual(solo.missed,[2,1])
const spare=await recover(result,sample.slice(0,2),65,0,3,new AbortController().signal,3)
assert.equal(spare.missed.length,0)
assert.deepEqual(spare.routes[0],[])
assert.equal(spare.routes.flat().length,2)
assert(spare.timeline[1].some(l=>l.id===-1))
console.log('Idle van takeover and no backup checks passed')

const actual=snapshot.routes.map((r,i)=>({done:i===0?1:0,pt:i===0?[47.03,28.84]:depot}))
const dispatch=await recover(snapshot,sample,65,0,60,new AbortController().signal,3,actual)
assert.deepEqual(dispatch.routes[0],[2])
assert.deepEqual(dispatch.rescue.point,actual[0].pt)
assert.deepEqual(dispatch.rescue.transfers.flat().sort(),[1,3])
assert.equal(new Set(dispatch.routes.flat()).size,9)
console.log('Confirmed driver progress overrides the simulated clock')
import {profile,departures,trafficMinutes,predict,unforecast} from '../lib/roads.ts'
const weekday=profile('2027-01-04',40,[])
const weekendDay=profile('2027-01-03',40,[])
assert.equal(weekday.factors[16],1.4)
assert.equal(weekendDay.factors[16],1)
assert(Math.abs(profile('2027-01-04',40,[{hour:8,ratio:2,weekend:false}]).factors[16]-1.6)<1e-6)
assert(Math.abs(trafficMinutes(20,526,weekday.factors)-26)<1e-6)
const choices=departures(snapshot,sample,weekday,480,660,'duration')
assert.equal(choices.options.length,13)
assert.equal(choices.best.departure,570)
assert.equal(departures(snapshot,sample,weekday,480,660,'finish').best.departure,480)
assert(choices.best.total<choices.options[0].total)
assert.deepEqual(unforecast(choices.best.updated),snapshot)
assert.deepEqual(predict(choices.best.updated,sample,weekday,570).updated,choices.best.updated)
assert.equal(departures(snapshot,sample,weekday,720,780,'duration').best,undefined)
const early=predict(snapshot,sample,weekday,360)
assert.equal(early.updated.timeline[0][0].start,120)
const rerouted=await recover(choices.best.updated,sample,65,0,15,new AbortController().signal)
assert.equal(rerouted.forecast.departure,570)
assert.equal(rerouted.routes.flat().length,9)
console.log('Traffic bands, observations, windows, objective selection and forecast recovery passed')
