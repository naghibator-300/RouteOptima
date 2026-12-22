'use client'
import dynamic from 'next/dynamic'
import {useEffect,useRef,useState} from 'react'
import {Route,Truck,FlaskConical,MapPin,Plus,RotateCcw,Download,Navigation,Clock3,Fuel,PackageCheck,Trash2,SlidersHorizontal,MapPinned,LoaderCircle,ChevronRight} from 'lucide-react'
import {sample,palette,route,type Plan,type Stop,type Point} from '../lib/roads'
const CityMap=dynamic(()=>import('./CityMap'),{ssr:false,loading:()=> <div className="mapbox">Opening map…</div>})
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0)
const config={fleet:3,capacity:65,rate:9,price:24,method:'Hybrid'}
export default function Dashboard(){
 const [stops,setStops]=useState(sample),[opts,setOpts]=useState(config)
 const [plan,setPlan]=useState<Plan|null>(null),[focus,setFocus]=useState(-1)
 const [adding,add]=useState(false),[panel,view]=useState('Stops')
 const [busy,loading]=useState(false),[error,report]=useState('')
 const job=useRef<AbortController|null>(null)
 useEffect(()=>()=>job.current?.abort(),[])
 function reset(){
   job.current?.abort();setPlan(null);setFocus(-1);report('');loading(false);add(false)
 }
 function change(next:Stop[]){reset();setStops(next);view('Stops')}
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
     setPlan(result);view('Routes')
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
 return <div className="dispatch">
 <div className="topbar"><div className="brand"><span><Route/></span>RouteOptima</div>
 <a href="/" className="current"><MapPinned/> Planner</a><a href="/lab"><FlaskConical/> Research lab</a>
 <div className="city"><MapPin/> Chișinău, MD</div></div>
 <div className="workspace">
 <div className="heading"><div><small>DISPATCH / DAILY PLAN</small><h1>Route planner</h1></div>
 <div className="actions"><button onClick={()=>{change(sample);setOpts(config)}}><RotateCcw/> Reset</button>
 <button onClick={download}><Download/> Export</button>
 <button className="go" onClick={busy?reset:run}>{busy?<LoaderCircle/>:<Navigation/>}{busy?'Cancel routing':'Optimize routes'}</button></div></div>
 <div className="cards">{stats.map(({label,icon:Icon,value,unit,sub})=><div key={label} className="metric">
 <div><Icon/>{label}</div><strong>{value} <small>{unit}</small></strong><small>{sub}</small></div>)}</div>
 <div className="console">
 <div className="surface">
 <div className="maphead"><h2>Chișinău <span>· 08:00 departure</span></h2>
 <button className={adding?'active':''} disabled={busy||stops.length>=40} onClick={()=>add(!adding)}><Plus/>{adding?'Cancel pin':'Add stop'}</button></div>
 <CityMap stops={stops} plan={plan} focus={focus} adding={adding} onAdd={pin}/>
 <div className="mapfoot" role="status">{error?<em>{error}</em>:adding?'Click the map to place a delivery.':busy?'Calculating road distances and directions…':plan?'OSRM driving routes · '+plan.missed.length+' unassigned':'Select Optimize routes to send pin coordinates to OSRM.'}
 <span> D · Depot</span></div>
 </div>
 <div className="surface right">
 <div className="tabs">{['Stops','Routes','Settings'].map((s,i)=><button key={s} className={panel===s?'tabon':''} onClick={()=>view(s)}>{i===0?<MapPin/>:i===1?<Truck/>:<SlidersHorizontal/>}{s}</button>)}</div>
 <div className="scroll">
 {panel==='Stops'&&<>
 <div className="summary"><strong>{stops.length} deliveries</strong><small>{opts.fleet} vans · {opts.capacity} kg each</small></div>
 <p>Open a stop to edit its load or service window.</p>
 {stops.map((s,i)=><details key={i}><summary><span className="num">{i+1}</span>{s.name}<small>{s.kg} kg</small><ChevronRight/></summary>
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
 </div></div></div>
 <div className="bottom">Planning demo · Sample locations · Up to 40 stops · Use public coordinates only. Export your plan before leaving this page.</div>
 </div></div>
}
