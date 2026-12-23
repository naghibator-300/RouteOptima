import assert from 'node:assert/strict'
import {readFileSync} from 'node:fs'
import {manifest} from '../lib/manifest.ts'
const sample=readFileSync('public/planner.csv','utf8')
const stops=manifest('\ufeff'+sample.replaceAll('\n','\r\n'))
assert.deepEqual(stops[1],{name:'Râșcani, north',pt:[47.0518,28.8658],kg:12,start:30,end:180})
assert.deepEqual(manifest(sample.replace('08:30','30')),stops)
for(const value of ['no headers',sample.replace('17,','-1,'),sample.replace('47.0247','0'),sample.replace('10:30','07:00'),sample.replace('08:30','11:01'),sample.replace('08:30',''),sample.repeat(41),'x'.repeat(65537)])assert.throws(()=>manifest(value))
console.log('Manifest cases passed')
