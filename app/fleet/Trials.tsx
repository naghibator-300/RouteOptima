'use client'
import {useEffect,useState,type FormEvent} from 'react'
import {client} from '../../lib/cloud'
import {useAuth} from '../Account'
type Run={date:string,km:number,litres:number}
type Trial={name:string,stops:number,fuel:string,price:number,usual:Run,optimized:Run,source:string}
function measures(t:Trial){
 const km=t.usual.km-t.optimized.km,litres=t.usual.litres-t.optimized.litres
 return {km,percent:km/t.usual.km*100,litres,mdl:litres*t.price,kgCO2:litres*(t.fuel==='Diesel'?10.18:8.887)/3.785411784}
}
function Result({trial:t}:{trial:Trial}){
 const m=measures(t)
 function download(){
   const url=URL.createObjectURL(new Blob([JSON.stringify({observations:t,differences:measures(t),method:'Usual minus RouteOptima. Fuel cost uses one MDL/L price. Estimated tailpipe CO2 uses US EPA factors, 10.18 kg/US gal diesel or 8.887 for petrol.'},null,2)],{type:'application/json'}))
   const a=document.createElement('a');a.href=url;a.download='routeoptima-field-trial.json';a.click();setTimeout(()=>URL.revokeObjectURL(url),1000)
 }
 return <div className="trialResult"><h2>{t.name} · {t.stops} stops</h2>
 <p>Usual · {t.usual.date} · {t.usual.km} km · {t.usual.litres} L</p>
 <p>RouteOptima · {t.optimized.date} · {t.optimized.km} km · {t.optimized.litres} L</p>
 <strong>{m.percent.toFixed(1)}% distance reduction</strong>
 <p>{m.km.toFixed(2)} km · {m.litres.toFixed(2)} L · {m.mdl.toFixed(2)} MDL · {m.kgCO2.toFixed(2)} kg CO₂</p>
 <p>Usual minus RouteOptima. Negative values mean an increase. {t.fuel} at {t.price} MDL/L. Estimated tailpipe emissions use <a href="https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle">EPA factors</a>. A single comparison cannot establish causation.</p>
 <p>Evidence · {t.source}</p><button onClick={download}>Export comparison</button></div>
}
export default function Trials(){
 const user=useAuth()
 const [trial,set]=useState<Trial|null>(null),[rows,list]=useState<{id:string,data:Trial}[]>([]),[message,note]=useState(''),[busy,wait]=useState(false)
 useEffect(()=>{
   if(client&&user)client.from('field_trials').select('id,data').order('created_at',{ascending:false}).limit(50).then(({data,error})=>{if(error)note('Cannot load studies.');else list(data)})
 },[user?.id])
 function compare(e:FormEvent<HTMLFormElement>){
   e.preventDefault()
   const data=new FormData(e.currentTarget)
   const value=(key:string)=>String(data.get(key)).trim()
   const run=(key:string)=>({date:value(key+'date'),km:+value(key+'km'),litres:+value(key+'litres')})
   set({name:value('name'),stops:+value('stops'),source:value('source'),price:+value('price'),fuel:value('fuel'),usual:run('usual'),optimized:run('optimized')});note('')
 }
 async function save(){
   if(!client||!trial)return
   wait(true)
   const {data,error}=await client.from('field_trials').insert({data:trial}).select('id,data').single()
   wait(false)
   if(error)return note('Could not save. Export the comparison to keep it.')
   list([data,...rows]);set(null);note('Saved privately.')
 }
 return <div className="studyGrid">
 <article><h2>Compare two completed runs</h2><p>Use an anonymous route label and fleet totals from the depot back to the depot. Keep customer details out of this form.</p>
 <form onSubmit={compare} onChange={()=>{set(null);note('')}}>
 <label>Route label<input name="name" maxLength={60} required/></label>
 <div className="pair"><label>Stops per run<input name="stops" type="number" min="1" max="10000" required/></label>
 <label>Fuel<select name="fuel"><option>Diesel</option><option>Petrol</option></select></label></div>
 <label>Common price (MDL/L)<input type="number" min=".01" step=".01" max="1000" name="price" required/></label>
 {['usual','optimized'].map((key,i)=><fieldset key={key}><legend>{i?'RouteOptima':'Usual route'}</legend>
 <label>Run date<input type="date" name={key+'date'} required/></label>
 <div className="pair">{['km','litres'].map(k=><label key={k}>{k==='km'?'Actual km':'Litres used'}<input type="number" min=".001" max="100000" step="any" name={key+k} required/></label>)}</div></fieldset>)}
 <label>Evidence and differences in conditions<input name="source" maxLength={240} placeholder="Odometer logs, fuel records, traffic…" required/></label>
 <label className="check"><input required type="checkbox"/>Both runs served the same stops with comparable loads and vehicles.</label>
 <button className="launch">Compare runs</button></form></article>
 <div>{message&&<p role="status">{message}</p>}
 <article>{trial?<><Result trial={trial}/>{user&&<button disabled={busy} onClick={save}>Save study</button>}</>:<><h2>Field evidence</h2><p>Enter measured totals for both runs. The comparison will show distance, fuel, cost and estimated emissions. Export a copy for the competition or sign in to save it privately.</p></>}</article>
 {rows.map(row=><details key={row.id}><summary>{row.data.name} · {row.data.optimized.date}</summary><Result trial={row.data}/><button onClick={async()=>{
   if(!confirm('Delete this comparison?'))return
   const {error}=await client!.from('field_trials').delete().eq('id',row.id)
   if(error)note('Could not delete.');else list(rows.filter(x=>x.id!==row.id))
 }}>Delete comparison</button></details>)}</div></div>
}
