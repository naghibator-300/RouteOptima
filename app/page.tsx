'use client'
import Nav from './Nav'
import dynamic from 'next/dynamic'
import {useEffect,useRef,useState} from 'react'
import {Route,Truck,Search,MapPin,Plus,RotateCcw,Download,Navigation,Clock3,Fuel,PackageCheck,Trash2,SlidersHorizontal,LocateFixed,ChevronUp,LoaderCircle,ChevronRight} from 'lucide-react'
import {sample,palette,route,type Plan,type Stop,type Point} from '../lib/roads'
const CityMap=dynamic(()=>import('./CityMap'),{ssr:false,loading:()=> <div className="mapbox">Opening map…</div>})
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0)
const config={fleet:3,capacity:65,rate:9,price:24,method:'Hybrid'}
export default function Dashboard(){
 const [stops,setStops]=useState(sample),[opts,setOpts]=useState(config)
 const [plan,setPlan]=useState<Plan|null>(null),[focus,setFocus]=useState(-1)
 const [adding,add]=useState(false),[panel,view]=useState('Stops')
 const [busy,loading]=useState(false),[error,report]=useState('')
 const [compact,collapse]=useState(false),[query,search]=useState(''),[center,recenter]=useState(0)
 const job=useRef<AbortController|null>(null)
 useEffect(()=>()=>job.current?.abort(),[])
 function reset(){
   job.current?.abort();setPlan(null);setFocus(-1);report('');loading(false);add(false)
 }
 function change(next:Stop[]){reset();setStops(next);view('Stops');collapse(false);search('')}
 function pin(pt:Point){
   if(pt[0]<46.9||pt[0]>47.15||pt[1]<28.65||pt[1]>29.04)return report('Select a location in the Chișinău area.')
   change([...stops,{pt,name:'Delivery '+(stops.length+1),kg:10,start:0,end:240}])
 }
 async function run(){
   reset()
   if(!stops.length||stops.some(s=>s.kg<=0||s.start<0||s.end<s.start)||opts.capacity<=0||opts.rate<=0||opts.price<=0)return report('Check loads, delivery windows and vehicle settings.')
   const ctrl=new AbortController();job.current=ctrl;loading(true)
   try{
     const result=await route(stops,opts.fleet,opts.capacity,opts.method,ctrl.signal)
     if(ctrl.signal.aborted)return
     setPlan(result);view('Routes');collapse(false)
   }catch(e){
     if(!ctrl.signal.aborted)report(e instanceof TypeError?'Cannot reach OSRM. Check the network or routing endpoint. No road data available.':e instanceof Error?e.message:'Routing failed. Retry.')
   }finally{if(!ctrl.signal.aborted)loading(false)}
 }
 function download(){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({stops,opts,plan},null,2)],{type:'application/json'}))
   a.download='chisinau-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 const km=plan?sum(plan.km):0,litres=km*opts.rate/100
 const stats=[
   {label:'Road distance',icon:Route,value:plan?km.toFixed(1):'—',unit:'km',sub:'Includes depot returns'},
   {label:'Stops assigned',icon:PackageCheck,value:plan?stops.length-plan.missed.length:'—',unit:'/ '+stops.length,sub:sum(stops.map(s=>s.kg))+' kg requested'},
   {label:'Fleet time',icon:Clock3,value:plan?Math.round(sum(plan.minutes)):'—',unit:'min',sub:'Travel, waiting & service'},
   {label:'Fuel estimate',icon:Fuel,value:plan?litres.toFixed(1):'—',unit:'L',sub:plan?(litres*opts.price).toFixed(2)+' MDL fuel cost':opts.price+' MDL per litre'}
 ]
 return <div className={'dispatch '+(compact?'compact':'')}>
 <Nav/>
 <div className="workspace">
 <div className="mapstage">
 <CityMap stops={stops} plan={plan} focus={focus} adding={adding} onAdd={pin} center={center}/>
 <div className="maptools">
 <button className="locate" aria-label="Fit all stops" title="Fit all stops" onClick={()=>{setFocus(-1);recenter(center+1)}}><LocateFixed/></button>
 <button className={adding?'addpin active':'addpin'} disabled={busy||stops.length>=40} onClick={()=>{add(!adding);collapse(!adding);report('')}}><Plus/>{adding?'Cancel pin':'Add stop'}</button>
 </div>
 <div className="mapnotice" role="status">{error?<em>{error}</em>:adding?'Tap the map to place your stop':busy?'Finding driving routes…':plan?plan.missed.length?plan.missed.length+' unassigned stops':'All stops assigned':'Chișinău · 08:00 departure'}</div>
 </div>
 <div className="sheet">
 <button className="handle" aria-expanded={!compact} onClick={()=>collapse(!compact)} aria-label={compact?'Expand planner':'Collapse planner'}><ChevronUp size={20}/></button>
 <div className="heading"><h1>Route planner</h1>
 <button onClick={()=>{change(sample);setOpts(config)}} aria-label="Reset demo" title="Reset demo"><RotateCcw/></button>
 <button onClick={download} aria-label="Export plan" title="Export plan"><Download/></button></div>
 {plan&&<div className="totals">{stats.map(({label,icon:Icon,value,unit,sub})=><div key={label} title={sub}><span><Icon size={14}/>{label}</span><strong>{value} {unit}</strong></div>)}</div>}
 <div className="tabs">{['Stops','Routes','Settings'].map((s,i)=><button key={s} className={panel===s?'tabon':''} onClick={()=>{view(s);collapse(false)}}>{i===0?<MapPin/>:i===1?<Truck/>:<SlidersHorizontal/>}{s}</button>)}</div>
 <div className="scroll">
 {panel==='Stops'&&<>
 <div className="summary"><strong>{stops.length} deliveries</strong><small>{opts.fleet} vans · {opts.capacity} kg each</small></div>
 <label className="searchbox"><Search size={18}/><input type="search" placeholder="Find a stop" aria-label="Filter stops by name" value={query} onChange={e=>search(e.target.value)}/></label>
 {!stops.some(s=>s.name.toLowerCase().includes(query.trim().toLowerCase()))&&<p>{stops.length?'No matching stops.':'Choose Add stop to drop a pin.'}</p>}
 {stops.map((s,i)=>s.name.toLowerCase().includes(query.trim().toLowerCase())&&<details key={s.name+i}><summary><span className="num">{i+1}</span>{s.name}<small>{s.kg} kg</small><ChevronRight/></summary>
 <p>{s.pt.map(n=>n.toFixed(5)).join(', ')} · minutes after 08:00</p>
 <div className="edits">{(['kg','start','end'] as const).map(k=><label key={k}>{k}<input type="number" min={0} value={s[k]} onChange={e=>change(stops.map((o,j)=>i===j?{...o,[k]:+e.target.value}:o))}/></label>)}</div>
 <button className="remove" onClick={()=>change(stops.filter((_,j)=>j!==i))}><Trash2/> Remove stop</button></details>)}
 </>}
 {panel==='Routes'&&(plan?<>
 <div className="summary"><strong>{opts.method} · {plan.routes.length} vans</strong><button onClick={()=>setFocus(-1)}>Show all</button></div>
 {plan.missed.length>0&&<p className="alert">Unassigned stops: {plan.missed.join(', ')}</p>}
 {plan.routes.map((trip,i)=><button key={i} className={'trip '+(focus===i?'active':'')} style={{borderLeftColor:palette[i]}} onClick={()=>setFocus(i===focus?-1:i)}>
 <strong>Van 0{i+1} · {plan.km[i].toFixed(1)} km</strong>
 <p>{Math.round(plan.minutes[i])} min · {sum(trip.map(id=>stops[id-1].kg))} kg</p>
 D → {trip.join(' → ')} → D</button>)}
 </>:<p>Optimize routes to see van assignments and driving times.</p>)}
 {panel==='Settings'&&<div className="settings">
 <h2>Fleet & costs</h2>
 <label>Vehicles<select value={opts.fleet} onChange={e=>{reset();setOpts({...opts,fleet:+e.target.value})}}>{palette.map((_,i)=><option key={i}>{i+1}</option>)}</select></label>
 {(['capacity','rate','price'] as const).map((k,i)=><label key={k}>{['Capacity per van (kg)','Consumption (L / 100 km)','Fuel price (MDL / L)'][i]}<input type="number" min="0" value={opts[k]} onChange={e=>{reset();setOpts({...opts,[k]:+e.target.value})}}/></label>)}
 <label>Algorithm<select value={opts.method} onChange={e=>{reset();setOpts({...opts,method:e.target.value})}}>{['Hybrid','ACO','GA','Greedy'].map(m=><option key={m}>{m}</option>)}</select></label>
 <p>Hybrid combines ant colony optimization and 2-Opt. Each delivery takes four minutes. Driving times exclude live traffic.</p></div>}
 </div>

 <div className="footer"><button className="go" onClick={busy?reset:run}>{busy?<LoaderCircle/>:<Navigation fill="currentColor"/>}{busy?'Cancel routing':'Optimize routes'}</button>
 <small>Demo · Public pins only · Routing by OSRM</small></div>
 </div></div></div>
}
