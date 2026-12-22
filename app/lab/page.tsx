'use client'
import {useAuth} from '../Account'
import Study from './Study'
import Nav from '../Nav'
import {useEffect,useState} from 'react'
import solve from '../../lib/solver.cjs'
import {historyOf,type Run} from '../../lib/store'

const demo=[[-7,4],[-6,1],[-4,5],[-3,3],[-6,3],[2,5],[5,4],[7,2],[3,2],[6,0],[-4,-3],[-2,-5],[1,-4],[3,-5],[5,-3]].map(([x,y],i)=>[x,y,8+i%5,i%4*8,90+i*7])
const defaults=[3,60,9,24]
const colors=['#007c71','#5355d8','#db5929','#ad389b','#336699']
const csv=(rows:number[][])=>rows.map(r=>r.join(',')).join('\n')
function compare(data:number[][],settings:number[],timed:boolean){
  return ['Greedy','Greedy + 2-Opt','GA','ACO','Hybrid','Rebalance'].map(name=>{
    const start=timed?performance.now():0
    const result=solve(data,settings[0],settings[1],name)
    return {...result,name,ms:timed?performance.now()-start:-1}
  })
}
export default function Planner(){
  const user=useAuth(),storageName=user?'Supabase · my account':'IndexedDB · this browser'
  const [plan,setPlan]=useState(()=>({data:demo,settings:defaults,runs:compare(demo,defaults,false)}))
  const [inputs,setInputs]=useState(defaults.map(String))
  const [text,setText]=useState(csv(demo))
  const [selected,select]=useState('Rebalance')
  const [saved,setSaved]=useState<Run[]>([])
  const [status,message]=useState('')
  const [busy,setBusy]=useState(false)
  const {data,settings,runs}=plan
  useEffect(()=>{
    let live=true
    historyOf(undefined,user?.id).then(rows=>{if(live)setSaved(rows)}).catch(()=>message('Storage unavailable. Check browser or Supabase settings.'))
    return ()=>{live=false}
  },[])
  function calculate(rows:number[][],values=inputs.map(Number)){
    if(values.some(x=>!Number.isFinite(x)||x<=0||x>1e6)||!Number.isInteger(values[0])||values[0]>20)
      return message('Use 1–20 whole vehicles and positive settings up to 1,000,000.')
    if(!rows.length||rows.length>200||rows.some(r=>r.length!==5||r.some(x=>!Number.isFinite(x)||Math.abs(x)>1e6)||r[2]<=0||r[3]<0||r[4]<r[3]))
      return message('Check your CSV. Use 1–200 rows of five numbers with positive loads and valid time windows.')
    setPlan({data:rows,settings:values,runs:compare(rows,values,true)})
    setText(csv(rows));setInputs(values.map(String));message('')
  }
  const dirty=inputs.some((x,i)=>Number(x)!==settings[i])||text!==csv(data)
  async function save(){
    setBusy(true)
    try{
      setSaved(await historyOf({...plan,selected,id:Date.now()},user?.id))
      message('Run saved.')
    }catch{message('Save failed. Check database access and configuration.')}
    finally{setBusy(false)}
  }
  const r=runs.find(x=>x.name===selected)!,base=runs[0]
  const litres=r.km*settings[2]/100
  const scale=Math.min(34,...data.flatMap(([x,y])=>[275/Math.abs(x),190/Math.abs(y)]))
  const xy=(i:number)=>i?[300+scale*data[i-1][0],215-scale*data[i-1][1]]:[300,215]
  const grid=scale<8?scale*10**Math.ceil(Math.log10(8/scale)):scale
  const metrics=[['Distance',r.km.toFixed(1)+' km'],['Est. fuel',litres.toFixed(2)+' L'],['Est. fuel cost',(litres*settings[3]).toFixed(2)+' MDL'],['Stops served',(data.length-r.missed.length)+' / '+data.length]]
  function apply(){calculate(text.trim().split(/\r?\n/).map(line=>line.split(',').map(s=>s.trim()?Number(s):NaN)))}
  return <>
    <Nav lab/>
    <main className="experiment">
      <div className="row"><div><h1>Research lab</h1><p>Compare six methods on the same simulated deliveries.</p></div>
      <div><button onClick={()=>{select('Rebalance');calculate(demo,defaults)}}>Reset demo</button>{' '}
      <button className="primary" disabled={busy||dirty} onClick={save}>Save run</button></div></div>
      <Study/>
      <h2>Run your own experiment</h2>
      <article className="row">
        {['Vehicles','Capacity (kg)','L / 100 km','MDL / litre'].map((label,i)=>
          <label key={label}>{label}<input type="number" min={i?0:1} step={i?'any':1} value={inputs[i]} onChange={e=>{setInputs(inputs.map((x,k)=>i===k?e.target.value:x));message('')}}/></label>)}
        <button className="primary" onClick={apply}>Compare routes →</button>
      </article>
      <p role="status">{status||(dirty?'Changes pending. Compare routes to update the results.':'')}</p>
      <section>{metrics.map(([name,value])=><article key={name}><small>{name}</small><strong>{value}</strong></article>)}</section>
      <div className="grid">
        <article><div className="row"><h2>Simulation map</h2><small>{selected} · {r.routes.length} vehicles used</small></div>
          <svg className="routePlot" viewBox="0 0 600 430" aria-label="Delivery routes with depot at centre" onClick={e=>{
            if(dirty)return message('Apply pending changes before adding stops.')
            const p=new DOMPoint(e.clientX,e.clientY).matrixTransform(e.currentTarget.getScreenCTM()!.inverse())
            calculate([...data,[+((p.x-300)/scale).toFixed(2),+((215-p.y)/scale).toFixed(2),10,0,240]])
          }}>
            <defs><pattern id="grid" x="300" y="215" width={grid} height={grid} patternUnits="userSpaceOnUse"><path d={'M0 '+grid+' V0 H'+grid} stroke="#cee6eb" fill="none"/></pattern></defs>
            <rect width="600" height="430" fill="url(#grid)"/>
            {r.routes.map((route,j)=><polyline key={j} points={[0,...route,0].map(xy).join(' ')} stroke={colors[j%5]} fill="none" strokeWidth="3"/>)}
            {data.map((row,j)=><g key={j} transform={'translate('+xy(j+1)+')'}>
              <title>{'Stop '+(j+1)+' · '+row[2]+' kg'}</title>
              <circle r="14" fill={colors[r.routes.findIndex(route=>route.includes(j+1))%5]||'#ae1829'} stroke="white" strokeWidth="2"/>
              <text y="4" textAnchor="middle" fill="white" fontSize="12" fontWeight="700">{j+1}</text></g>)}
            <path d="M300 200l15 15-15 15-15-15Z" fill="#11253c" stroke="white"/>
          </svg>
          <p>◆ Depot · Grid spacing {Math.round(grid/scale)} km. Click to add a 10 kg stop or use the editor below.</p>
          {!!r.missed.length&&<div id="note">Unassigned stops: {r.missed.join(', ')}</div>}
        </article>
        <aside><h2>Algorithm comparison</h2><small>Select a method to inspect it. Compare routes to measure runtime.</small>
          <table><thead><tr><th>Method</th><th>Served</th><th>km</th><th>ms</th></tr></thead>
          <tbody>{runs.map(x=><tr key={x.name} className={x===r?'on':''}>
            <td><button aria-pressed={x===r} onClick={()=>select(x.name)}>{x.name}</button></td>
            <td>{data.length-x.missed.length}</td><td>{x.km.toFixed(2)}</td><td>{x.ms<0?'—':x.ms.toFixed(1)}</td></tr>)}</tbody></table>
          <p>{r.missed.length||base.missed.length?'Savings unavailable until both plans serve all stops.':base.km?'Distance change vs. greedy: '+((r.km/base.km-1)*100).toFixed(1)+'%':'Zero baseline distance.'}</p>
          <h2>Vehicle assignments</h2><div id="legs">{r.routes.map((route,j)=><p key={j} style={{borderColor:colors[j%5]}}>Van {j+1} · {route.reduce((s,i)=>s+data[i-1][2],0).toFixed(1)} kg<br/>{route.join(' → ')}</p>)}</div>
        </aside>
      </div>
      <details><summary>Edit or import deliveries</summary>
        <p>CSV without headers. Enter km east, km north, kg, earliest and latest service start in minutes after 08:00. Up to 200 stops. <a href="/demo.csv" download>Example CSV</a></p>
        <input aria-label="CSV file" style={{width:'100%'}} type="file" accept=".csv" onChange={async e=>{const file=e.target.files?.[0];if(file)setText(await file.text())}}/>
        <textarea aria-label="Delivery data" rows={9} value={text} onChange={e=>setText(e.target.value)}/>
        <button onClick={apply}>Apply deliveries</button>
      </details>
      <details><summary>Saved runs · {storageName} ({saved.length})</summary>
        <p>Select a run to repeat it with fresh timings. Latest 100 runs shown.</p>
        <nav>{saved.map(item=><button key={item.id} onClick={()=>{select(item.selected);calculate(item.data,item.settings)}}>{new Date(item.id).toLocaleString()} · {item.data.length} stops</button>)}</nav>
        <button disabled={!saved.length} onClick={()=>{
          const a=document.createElement('a')
          a.href=URL.createObjectURL(new Blob([JSON.stringify(saved,null,2)],{type:'application/json'}))
          a.download='routeoptima.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
        }}>Export history as JSON</button>
      </details>
      <p>Simulation · Straight-line travel at 30 km/h · 4 minutes per stop · Return included · Seed 17 · Hybrid combines ACO and 2-Opt. Rebalance then tries to fit missed stops and moves deliveries between vans. Use synthetic data only.</p>
    </main>
  </>
}

