'use client'
import {useState} from 'react'
import type {Plan,Point,Stop} from '../lib/roads'
import {palette} from '../lib/roads'
export type Options={fleet:number,capacity:number,method:string,price:number,rate:number}
export type Snapshot={id:number,name:string,stops:Stop[],opts:Options,plan:Plan,base:Point,baseName:string}
export function archive(action?:Snapshot|number){
 return new Promise<Snapshot[]>((resolve,reject)=>{
   const open=indexedDB.open('RouteOptimaDispatch',1)
   open.onupgradeneeded=()=>open.result.createObjectStore('plans',{keyPath:'id'})
   open.onerror=()=>reject(open.error)
   open.onsuccess=()=>{
     const db=open.result,tx=db.transaction('plans',action===undefined?'readonly':'readwrite')
     const table=tx.objectStore('plans')
     if(typeof action==='number')table.delete(action)
     else if(action)table.put(action)
     const all=table.getAll()
     tx.oncomplete=()=>{db.close();resolve(all.result.reverse())}
     tx.onabort=()=>{db.close();reject(tx.error)}
   }
 })
}
export function clock(t:number){
 const m=Math.floor(480+t)
 return (m>=1440?'+'+Math.floor(m/1440)+'d ':'')+String(Math.floor(m/60)%24).padStart(2,'0')+':'+String(m%60).padStart(2,'0')
}
const fix=(n:number)=>n.toLocaleString('en-US',{maximumFractionDigits:2})
type Props={plan:Plan,opts:Options,stops:Stop[],time:number,playing:boolean,play:(v:boolean)=>void,seek:(v:number)=>void,replan:(fleet:number)=>void,save:(name:string)=>void}
export default function Impact({plan,opts,stops,time,playing,play,seek,replan,save}:Props){
 const [name,setName]=useState(''),[days,daysTo]=useState('240'),[initial,setInitial]=useState(''),[monthly,setMonthly]=useState('0')
 const [fuel,choose]=useState('Diesel')
 const factor=(fuel==='Diesel'?10.18:8.887)/3.785411784
 const {baseline,selected,missed,oneLess}=plan.comparison
 const complete=!missed.length&&!plan.missed.length&&baseline>0
 const saving=baseline-selected,litres=saving*opts.rate/100,delta=litres*opts.price
 const finish=Math.max(0,...plan.minutes)
 const done=plan.timeline.flat().filter(l=>l.id&&l.end<=time).length
 const valid=Number.isInteger(+days)&&+days>0&&+days<=366&&monthly!==''&&+monthly>=0&&+initial>=0
 const net=delta*Number(days)-12*Number(monthly)
 return <div className="impact">
 {finish>0&&<div className="replay">
 <div className="summary"><strong>Trip replay · {clock(time)}</strong><button onClick={()=>{if(time>=finish)seek(0);play(!playing)}}>{playing?'Pause':time>=finish?'Replay':'Play'}</button></div>
 <input aria-label="Simulated minutes from departure" type="range" min={0} max={finish} step="any" value={time} onChange={e=>{play(false);seek(+e.target.value)}}/>
 <small>Simulation · {done} of {stops.length} delivered · 5 min/sec</small>
 </div>}
 {plan.missed.length>0&&<div className="problem"><strong>Unassigned deliveries</strong>
 {plan.missed.map(id=><p key={id}>{id}. {stops[id-1].name} · {stops[id-1].kg>opts.capacity?'Exceeds van capacity':'Check deadlines, workload or fleet size'}</p>)}</div>}
 <div className="benchmark">
 <h2>Same deliveries, two plans</h2>
 {complete?<><strong>{fix(Math.abs(saving/baseline*100))}% {saving>=0?'shorter':'longer'} than greedy</strong>
 {[['Greedy',baseline],[opts.method,selected]].map(([label,km],i)=><div className="distance" key={i}><div>{label}<span>{fix(+km)} km</span></div><i style={{width:(100*Number(km)/Math.max(selected,baseline))+'%'}}/></div>)}
 <div className="difference"><div>Fuel<strong>{fix(litres)} L</strong></div><div>Cost<strong>{fix(delta)} MDL</strong></div><div>CO₂<strong>{fix(litres*factor)} kg</strong></div></div>
 <p>Estimated savings per run. Negative values mean an increase. Both use the same OSRM distance table. Turn-by-turn totals above can differ.</p></>:<p>Comparison withheld. Greedy missed {missed.length}, {opts.method} missed {plan.missed.length}. Both must finish every stop and the baseline must have positive distance.</p>}
 <details><summary>Cost & emissions assumptions</summary>
 <label>Fuel<select value={fuel} onChange={e=>choose(e.target.value)}><option>Diesel</option><option>Petrol</option></select></label>
 <p>Tailpipe estimate · {factor.toFixed(3)} kg CO₂/L from <a href="https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle">US EPA fuel factors</a>. Assumes constant consumption, excluding idling and upstream emissions.</p>
 {complete&&<>
 <label>Identical runs per year<input type="number" min="1" max="366" value={days} onChange={e=>daysTo(e.target.value)}/></label>
 <label>Setup cost (MDL)<input type="number" min="0" placeholder="Enter actual cost" value={initial} onChange={e=>setInitial(e.target.value)}/></label>
 <label>Recurring cost per month (MDL)<input type="number" min="0" value={monthly} onChange={e=>setMonthly(e.target.value)}/></label>
 {valid?<p>Projected annual fuel savings less recurring costs: <b>{fix(net)} MDL</b>. {+initial>0?'First-year ROI after setup: '+fix(100*(net-Number(initial))/Number(initial))+'%.':'Enter a positive setup cost for first-year ROI.'} Excludes labour and maintenance.</p>:<p>Use 1–366 full runs and nonnegative costs.</p>}
 </>}
 </details></div>
 {opts.fleet>1&&<div className="contingency"><h2>One van unavailable</h2>
 <p>Before departure, {opts.fleet-1} vans could serve {stops.length-oneLess.length} of {stops.length} deliveries in the matrix simulation. {oneLess.length?'Unassigned: '+oneLess.join(', ')+'.':''}</p>
 <button onClick={()=>replan(opts.fleet-1)}>Replan with {opts.fleet-1} {opts.fleet===2?'van':'vans'}</button></div>}
 <details><summary>Delivery times & loads</summary>
 {plan.timeline.map((trip,i)=><div key={i} className="schedule" style={{borderColor:palette[i]}}>
 <strong>Van {i+1} · {fix(plan.routes[i].reduce((s,id)=>s+stops[id-1].kg,0))}/{opts.capacity} kg</strong>
 {trip.map(leg=><p key={leg.id}>{clock(leg.start)} · {leg.id?leg.id+'. '+stops[leg.id-1].name:'Return to depot'}{leg.start>leg.arrival?' · wait '+fix(leg.start-leg.arrival)+' min':''}</p>)}</div>)}
 </details>
 <div className="keep"><input aria-label="Plan name" placeholder="Plan name" maxLength={50} value={name} onChange={e=>setName(e.target.value)}/><button onClick={()=>save(name.trim()||'Dispatch')}>Save plan</button></div>
 <small>Saved in this browser. Open Settings to restore or delete.</small>
 </div>
}
