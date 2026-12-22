// Run with --write to refresh the downloadable manifest after a demo change.
import assert from 'node:assert/strict'
import {readFileSync, writeFileSync} from 'node:fs'
import {sample} from '../lib/roads.ts'
import {drivers, parcels} from '../lib/driverDemo.ts'

const {plan} = JSON.parse(readFileSync('public/sample-roads.json','utf8'))
const clock = t => new Date((480 + Math.floor(t))*60000).toISOString().slice(11,16)
const rows = [['driver','van','sequence','pin','parcel_id','area','kg','contents','handoff','latitude','longitude','eta','service_end','return_to_depot']]
assert.equal(plan.routes.length, drivers.length)
assert.deepEqual(plan.routes.flat().sort((a,b)=>a-b), sample.map((_,i)=>i+1))
assert.equal(new Set(Object.values(parcels).map(p=>p.id)).size, sample.length)
for (const [v, trip] of plan.timeline.entries()) {
  assert.equal(trip.at(-1).id, 0)
  assert.deepEqual(trip.slice(0,-1).map(l=>l.id), plan.routes[v])
  assert(plan.routes[v].reduce((kg,id)=>kg+sample[id-1].kg,0)<=65)
  for (const [i,leg] of trip.slice(0,-1).entries()) {
    const stop = sample[leg.id-1]
    const parcel = parcels[stop.name]
    assert(leg.start>=stop.start && leg.start<=stop.end)
    rows.push([drivers[v], v+1, i+1, leg.id, parcel.id, stop.name, stop.kg, parcel.contents,
      parcel.note, ...stop.pt, clock(leg.arrival), clock(leg.end), clock(plan.minutes[v])])
  }
}
const csv = rows.map(row=>row.map(value=>'"'+String(value).replaceAll('"','""')+'"').join(',')).join('\n')+'\n'
const file = 'public/driver-demo.csv'
if (process.argv.includes('--write')) writeFileSync(file,csv)
assert.equal(readFileSync(file,'utf8'),csv)
console.log('Checked driver assignments, loads and delivery times against the demo snapshot')
