import {useState} from 'react'
import {manifest} from '../lib/manifest'
import type {Stop} from '../lib/roads'

export default function ImportStops({stops,change}:{stops:Stop[],change:(next:Stop[])=>void}){
 const [rows,preview]=useState<Stop[]>([]),[status,note]=useState(''),[busy,reading]=useState(false)
 function apply(append:boolean){
   if(!append&&stops.length&&!confirm('Replace all '+stops.length+' saved stops with '+rows.length+' imported stops?'))return
   change(append?[...stops,...rows]:rows)
   note('Imported '+rows.length+' stops.');preview([])
 }
 return <details className="importStops">
  <summary>Import stops from CSV</summary>
  <p>Use public locations only. Up to 40 stops, 64 KB. Times are local HH:MM or minutes after 08:00. Coordinates go to the routing service when you optimize.</p>
  <a href="/planner.csv" download>Download CSV template</a>
  <input aria-label="Select stops CSV" type="file" accept=".csv,text/csv" disabled={busy} onChange={async e=>{
   const file=e.currentTarget.files?.[0]
   e.currentTarget.value=''
   if(!file)return
   reading(true);preview([]);note('')
   try{
    if(file.size>65536)throw Error('Use a CSV up to 64 KB.')
    preview(manifest(await file.text()))
   }catch(err){note(err instanceof Error?err.message:'Could not read this file.')}
   finally{reading(false)}
  }}/>
  <div role="status">{status}</div>
  {rows.length>0&&<>
    <p>{rows.length} stops · {+rows.reduce((s,r)=>s+r.kg,0).toFixed(2)} kg · First stop: {rows[0].name}</p>
    {rows.length+stops.length>40?<p>Appending would exceed 40 stops.</p>:<button onClick={()=>apply(true)}>Append stops</button>}
    {stops.length>0&&<button onClick={()=>apply(false)}>Replace stops</button>}
    <button onClick={()=>preview([])}>Cancel import</button>
  </>}
 </details>
}
