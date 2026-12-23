'use client'
import ImportStops from './ImportStops'
import {inCity} from '../lib/manifest'
import {useAuth} from './Account'
import {launch} from '../lib/fleet'
import AddressSearch from './AddressSearch'
import Departure from './Departure'
import Impact,{clock,archive,type Snapshot} from './Impact'
import Nav from './Nav'
import dynamic from 'next/dynamic'
import {useEffect,useRef,useState} from 'react'
import {Maximize2,Minimize2,Route,Truck,Search,MapPin,Plus,RotateCcw,Download,Navigation,Clock3,Fuel,PackageCheck,Trash2,SlidersHorizontal,LocateFixed,ChevronUp,LoaderCircle,ChevronRight} from 'lucide-react'
import {depot,sample,palette,recover,route,type Plan,type Stop,type Point} from '../lib/roads'
const CityMap=dynamic(()=>import('./CityMap'),{ssr:false,loading:()=> <div className="mapbox">Opening map…</div>})
const sum=(a:number[])=>a.reduce((s,n)=>s+n,0)
const config={fleet:3,capacity:65,rate:9,price:24,method:'Rebalance'}
function Numeric({value,update}:{value:number,update:(v:number)=>void}){
 const [draft,setDraft]=useState<string|null>(null)
 return <input type="text" inputMode="decimal" autoComplete="off" value={draft??(Number.isFinite(value)?String(value):'')}
   onBlur={()=>setDraft(null)} onChange={e=>{
     const raw=e.target.value
     if(!/^\d*(?:[.,]\d*)?$/.test(raw))return
     setDraft(raw)
     update(/\d/.test(raw)?Number(raw.replace(',','.')):NaN)
   }}/>
}
export default function Dashboard(){
 const user=useAuth(),suffix=user?'.'+user.id:''
 const stopsKey='routeoptima.stops.v1'+suffix,depotKey='routeoptima.depot'+suffix
 const [rescuing,setRescuing]=useState(false)
 const [stops,renderStops]=useState<Stop[]>(sample),[opts,setOpts]=useState(config)
 const [plan,setPlan]=useState<Plan|null>(null),[focus,setFocus]=useState(-1)
 const [adding,add]=useState(false),[panel,view]=useState('Stops')
 const [busy,loading]=useState(false),[error,report]=useState('')
 const [tall,expand]=useState(false)
 const [compact,collapse]=useState(false),[query,search]=useState(''),[center,recenter]=useState(0)
 const scroller=useRef<HTMLDivElement>(null)
 const [baseName,setBaseName]=useState('')
 const [removed,remember]=useState<{items:Stop[],index:number}|null>(null)
 const [storageWarning,warn]=useState('')
 function setStops(next:Stop[]){
   renderStops(next)
   try{
     localStorage.setItem(stopsKey,JSON.stringify(next))
     warn('')
   }catch{warn('Could not save stops. Allow browser storage before refreshing.')}
 }
 const [base,setBase]=useState<Point>(depot),[moving,move]=useState(false)
 useEffect(()=>{
   try{
     const raw=localStorage.getItem(stopsKey)
     if(raw!==null){
       const cached=JSON.parse(raw)
       if(!Array.isArray(cached)||cached.length>40||!cached.every(s=>
         inCity(s?.pt)&&typeof s.name==='string'&&[s.kg,s.start,s.end].every(n=>n===null||Number.isFinite(n))
       ))throw Error()
       renderStops(cached.map(s=>({...s,kg:s.kg??NaN,start:s.start??NaN,end:s.end??NaN})))
     }
   }catch{warn('Could not restore saved stops. Showing demo stops.')}
   try{const saved=JSON.parse(localStorage.getItem(depotKey)||'null');if(inCity(saved))setBase(saved);else if(inCity(saved?.pt)){setBase(saved.pt);setBaseName(typeof saved.name==="string"?saved.name:"")}}catch{}
 },[])
 function relocate(pt:Point,name=""){
   reset();setBaseName(name);setBase(pt);collapse(false)
   try{localStorage.setItem(depotKey,JSON.stringify({pt,name}))}catch{report('Depot updated for this session only.')}
 }
 const [elapsed,seek]=useState(0),[playing,play]=useState(false)
 const [saved,history]=useState<Snapshot[]>([]),[dbStatus,notify]=useState('')
 const [cached,markCached]=useState('')
 useEffect(()=>{archive(undefined,user?.id).then(history).catch(()=>notify(user?'Could not load cloud plans.':'Browser database unavailable.'))},[])
 useEffect(()=>{
   if(!playing||!plan)return
   const end=Math.max(0,...plan.minutes)
   const id=setInterval(()=>seek(t=>Math.min(end,t+0.25)),50)
   return ()=>clearInterval(id)
 },[playing,plan])
 useEffect(()=>{if(plan&&playing&&elapsed>=Math.max(...plan.minutes))play(false)},[elapsed,playing,plan])
 async function persist(action:Snapshot|number){
   try{history(await archive(action,user?.id));notify(typeof action==='number'?'Removed from history.':'Plan saved in Settings.')}
   catch{notify(user?'Cloud save or refresh failed. Check your connection and try Export plan.':'Could not write to the browser database. Try Export plan.')}
 }
 function restore(item:Snapshot){
   relocate(item.base,item.baseName);change(item.stops);setOpts(item.opts);setPlan(item.plan);view('Routes')
   markCached('Saved plan · '+new Date(item.id).toLocaleDateString())
 }
 const job=useRef<AbortController|null>(null)
 useEffect(()=>()=>job.current?.abort(),[])
 function reset(){
   setRescuing(false);job.current?.abort();play(false);seek(0);markCached('');notify('');setPlan(null);setFocus(-1);report('');loading(false);add(false);move(false)
 }
 function change(next:Stop[]){reset();remember(null);setStops(next);view('Stops');collapse(false);search('')}
 function chooseAddress(pt:Point,name:string,isDepot:boolean){
   if(!inCity(pt))return report('Choose an address in Chișinău.')
   if(isDepot){relocate(pt,name);view('Settings')}
   else if(stops.length<40){
     change([...stops,{pt,name,kg:10,start:0,end:240}])
     requestAnimationFrame(()=>scroller.current?.scrollTo({top:scroller.current.scrollHeight}))
   }
 }
 function pin(pt:Point){
   if(!inCity(pt))return report('Select a location in the Chișinău area.')
   if(moving)return relocate(pt)
   change([...stops,{pt,name:'Delivery '+(stops.length+1),kg:10,start:0,end:240}])
 }
 const incomplete=![opts.capacity,opts.rate,opts.price,...stops.flatMap(s=>[s.kg,s.start,s.end])].every(Number.isFinite)
 function isDemo(fleet:number){
   return fleet===3&&opts.capacity===65&&opts.method==='Rebalance'&&JSON.stringify(stops)===JSON.stringify(sample)&&String(base)===String(depot)
 }
 async function run(fleet=opts.fleet){
   reset()
   if(incomplete||!stops.length||stops.some(s=>s.kg<=0||s.start<0||s.end<s.start)||opts.capacity<=0||opts.rate<=0||opts.price<=0)return report('Check loads, delivery windows and vehicle settings.')
   const ctrl=new AbortController();job.current=ctrl;loading(true)
   try{
     let result:Plan|undefined
     if(isDemo(fleet)){
       try{
         const res=await fetch('/api/demo',{signal:ctrl.signal})
         if(res.ok){
           const snapshot=await res.json()
           if(!ctrl.signal.aborted){result=snapshot.plan;markCached('Sample snapshot · '+new Date(snapshot.generated).toLocaleDateString())}
         }
       }catch{}
     }
     if(!result)result=await route(stops,fleet,opts.capacity,opts.method,ctrl.signal,base)
     if(ctrl.signal.aborted)return
     setOpts({...opts,fleet});setPlan(result);view('Routes');collapse(false);scroller.current?.scrollTo({top:0})
   }catch(e){
     if(!ctrl.signal.aborted)report(e instanceof TypeError?'Cannot reach OSRM. Check the network or routing endpoint. No road data available.':e instanceof Error?e.message:'Routing failed. Retry.')
   }finally{if(!ctrl.signal.aborted)loading(false)}
 }
 async function fail(v:number){
   if(!plan||rescuing||busy)return
   play(false);report('');notify('')
   const ctrl=new AbortController()
   job.current?.abort();job.current=ctrl;setRescuing(true)
   try{
     const updated=await recover(plan,stops,opts.capacity,v,elapsed,ctrl.signal,opts.fleet)
     if(ctrl.signal.aborted)return
     setPlan(updated);setFocus(-1);markCached('');seek(elapsed)
   }catch(e){
     if(!ctrl.signal.aborted)report(e instanceof Error?e.message:'Reassignment failed. Original plan retained.')
   }finally{if(!ctrl.signal.aborted)setRescuing(false)}
 }
 function download(){
   const a=document.createElement('a')
   a.href=URL.createObjectURL(new Blob([JSON.stringify({depot:base,depotName:baseName,stops,opts,plan},null,2)],{type:'application/json'}))
   a.download='chisinau-plan.json';a.click();setTimeout(()=>URL.revokeObjectURL(a.href),1000)
 }
 const km=plan?sum(plan.km):0,litres=km*opts.rate/100
 const stats=[
   {label:plan?.rescue?.estimated?'Est. distance':'Road distance',icon:Route,value:plan?km.toFixed(1):'—',unit:'km',sub:'Includes depot returns'},
   {label:'Stops assigned',icon:PackageCheck,value:plan?stops.length-plan.missed.length:'—',unit:'/ '+stops.length,sub:sum(stops.map(s=>s.kg))+' kg requested'},
   {label:'Fleet time',icon:Clock3,value:plan?Math.round(sum(plan.minutes)):'—',unit:'min',sub:'Travel, waiting & service'},
   {label:'Fuel estimate',icon:Fuel,value:plan?litres.toFixed(1):'—',unit:'L',sub:plan?(litres*opts.price).toFixed(2)+' MDL fuel cost':opts.price+' MDL per litre'}
 ]
 return <div className={'dispatch '+(compact?'compact':tall?'tall':'')}>
 <Nav/>
 <div className="workspace">
 <div className="mapstage">
 <CityMap elapsed={elapsed} base={base} stops={stops} plan={plan} focus={focus} adding={adding||moving} onAdd={pin} center={center}/>
 <div className="maptools">
 <button className="locate" aria-label="Fit all stops" title="Fit all stops" onClick={()=>{setFocus(-1);recenter(center+1)}}><LocateFixed/></button>
 <button className={adding||moving?'addpin active':'addpin'} disabled={busy||(!moving&&stops.length>=40)} onClick={()=>{const start=!adding&&!moving;move(false);add(start);collapse(start);report('')}}><Plus/>{adding||moving?'Cancel pin':'Add stop'}</button>
 </div>
 {plan&&plan.routes.length>0&&<div className="mapKey" aria-label="Filter van routes"><button aria-pressed={focus===-1} onClick={()=>setFocus(-1)}>All</button>{plan.routes.map((_,i)=><button key={i} aria-pressed={focus===i} onClick={()=>setFocus(focus===i?-1:i)}><i style={{background:palette[i]}}/>Van {i+1}</button>)}</div>}
 <div className="mapnotice" role="status">{error?<em>{error}</em>:rescuing?'Reassigning deliveries…':moving?'Tap the map to move the depot':adding?'Tap the map to place your stop':busy?'Finding driving routes…':plan?.rescue?.estimated?'Estimated recovery · '+plan.missed.length+' unassigned':plan?plan.missed.length?plan.missed.length+' unassigned stops':plan.forecast?'Departure '+clock(0,plan)+' · '+plan.forecast.date:'All stops assigned':'Chișinău · 08:00 departure'}</div>
 </div>
 <div className="sheet">
 <button className="handle" aria-expanded={!compact} onClick={()=>collapse(!compact)} aria-label={compact?'Expand planner':'Collapse planner'}><ChevronUp size={20}/></button>
 <div className="heading"><div className="place"><small>CHIȘINĂU · MD</small><h1>Route planner</h1></div>
 <button className="tallToggle" aria-label={tall?'Show map':'Enlarge planner'} onClick={()=>{collapse(false);expand(!tall)}}>{tall?<Minimize2/>:<Maximize2/>}</button>
 <button onClick={()=>{change(sample);setOpts(config);relocate(depot)}} aria-label="Reset demo" title="Reset demo"><RotateCcw/></button>
 <button disabled={incomplete} onClick={download} aria-label="Export plan" title="Export plan"><Download/></button></div>
 {plan&&<div className="totals">{stats.map(({label,icon:Icon,value,unit,sub})=><div key={label} title={sub}><span><Icon size={14}/>{label}</span><strong>{value} {unit}</strong></div>)}</div>}
 <div className="tabs">{['Stops','Routes','Settings'].map((s,i)=><button key={s} className={panel===s?'tabon':''} onClick={()=>{view(s);play(false);collapse(false)}}>{i===0?<MapPin/>:i===1?<Truck/>:<SlidersHorizontal/>}{s}</button>)}</div>
 <div className="scroll" key={panel} ref={scroller}>
 {panel!=='Routes'&&<AddressSearch full={stops.length>=40} onPick={chooseAddress}/>}
 {panel==='Stops'&&removed&&<div className="undo" role="status">{removed.items.length===1?'Stop removed':'Cleared '+removed.items.length+' stops'}<button onClick={()=>{const next=stops.slice();next.splice(removed.index,0,...removed.items);change(next)}}>Undo</button></div>}
 {panel==='Stops'&&<>
 <ImportStops stops={stops} change={next=>{change(next);recenter(center+1)}}/>
 {storageWarning&&<p className="alert" role="alert">{storageWarning}</p>}
 <div className="summary"><div><strong>{stops.length} {stops.length===1?'delivery':'deliveries'}</strong><small>{opts.fleet} vans · {Number.isFinite(opts.capacity)?opts.capacity:"—"} kg each</small></div>
 <button className="clearAll" disabled={!stops.length} onClick={()=>{
   change([]);remember({items:stops,index:0});scroller.current?.scrollTo({top:0})
 }}><Trash2 size={16}/>Clear all</button></div>
 {stops.length>0&&<label className="searchbox"><Search size={18}/><input type="search" placeholder="Filter existing stops" aria-label="Filter stops by name" value={query} onChange={e=>search(e.target.value)}/></label>}
 {!stops.some(s=>s.name.toLowerCase().includes(query.trim().toLowerCase()))&&<p>{stops.length?'No matching stops.':'Search for an address or add a pin on the map.'}</p>}
 {stops.map((s,i)=>s.name.toLowerCase().includes(query.trim().toLowerCase())&&<div className="stoprow" key={s.name+i}><details><summary><span className="num">{i+1}</span><span className="stopname">{s.name}</span><small>{Number.isFinite(s.kg)?s.kg:"—"} kg</small><ChevronRight/></summary>
 <p>{s.pt.map(n=>n.toFixed(5)).join(', ')} · minutes after 08:00</p>
 <div className="edits">{(['kg','start','end'] as const).map(k=><label key={k}>{k}<Numeric value={s[k]} update={v=>{reset();setStops(stops.map((o,j)=>i===j?{...o,[k]:v}:o))}}/></label>)}</div>
 </details><button className="deleteStop" title="Remove stop" aria-label={'Remove stop '+(i+1)+' '+s.name} onClick={()=>{change(stops.filter((_,j)=>j!==i));remember({items:[s],index:i});scroller.current?.scrollTo({top:0})}}><Trash2 size={18}/></button></div>)}
 </>}
 {panel==='Routes'&&(plan?<>
 <div className="summary"><strong>{opts.method} · {plan.routes.length} vans</strong><button onClick={()=>setFocus(-1)}>Show all</button></div>
 {cached&&<small>{cached}</small>}
 {!plan.rescue&&plan.routes.length>0&&<Departure plan={plan} stops={stops} disabled={busy||rescuing} pause={()=>play(false)} apply={next=>{setPlan(next);play(false);seek(0);markCached('');report('');notify('')}}/>}
 {plan.forecast&&<p className="forecastNote">Forecast · +{Math.round(plan.forecast.delay)} min of traffic across vans{plan.rescue?' before recovery':''}. Start dispatch manually.</p>}
 {!plan.rescue&&plan.routes.length>0&&<button className="launch" disabled={rescuing||busy} onClick={async()=>{
   if(!user){report('Log in first, then optimize your route to dispatch.');return}
   if(!confirm((plan.forecast?'Scheduled for '+plan.forecast.date+' at '+clock(0,plan)+'. Starting now rechecks the delivery windows for the current time. ':'')+'Start a live dispatch now? Use public stops only. Assigned drivers will see their delivery locations.'))return
   loading(true)
   try{
     await launch({id:Date.now(),name:'Dispatch',plan,opts,base,baseName,stops})
     location.assign('/fleet')
   }catch(e){loading(false);report(e instanceof Error?e.message:'Could not dispatch')}
 }}><Truck size={17}/>Start live dispatch</button>}
 <Impact demo={isDemo(opts.fleet)} focus={focus} onFocus={setFocus} cloud={!!user} rescuing={rescuing} fail={fail} plan={plan} opts={opts} stops={stops} time={elapsed} playing={playing} play={play} seek={seek} replan={run} save={name=>persist({id:Date.now(),name,base,baseName,stops,plan,opts})}/>
 <p role="status">{dbStatus}</p>
 {plan.routes.map((trip,i)=><button key={i} className={'trip '+(focus===i?'active':'')} style={{borderLeftColor:palette[i]}} onClick={()=>setFocus(i===focus?-1:i)}>
 <strong>Van 0{i+1} · {plan.km[i].toFixed(1)} km</strong>
 <p>{Math.round(plan.minutes[i])} min · {plan.rescue?.peak[i]??sum(trip.map(id=>stops[id-1].kg))} kg peak</p>
 D → {plan.timeline[i].filter(l=>l.id!==-2).map(l=>l.id===-1?'Pickup':l.id||'D').join(' → ')}{plan.rescue?.failed===i?' · Disabled':''}</button>)}
 </>:<p>Optimize routes to see van assignments and driving times.</p>)}
 {panel==='Settings'&&<div className="settings">
 <div className="depotbox"><div><h2>Central depot</h2>{baseName&&<div>{baseName}</div>}<small>{base.map(v=>v.toFixed(5)).join(', ')}</small></div>
 <button disabled={busy} onClick={()=>{report('');add(false);move(!moving);collapse(!moving)}}><MapPin size={16}/>{moving?'Cancel':'Move depot'}</button></div>
 <details className="history"><summary>Saved plans ({saved.length})</summary>
 <p>{user?'My cloud plans · latest 100':'Local IndexedDB'} · Restoring replaces the open plan. Save current work first.</p>
 {saved.map(item=><div key={item.id}><button onClick={()=>restore(item)}>{item.name} · {item.stops.length} stops · {new Date(item.id).toLocaleString()}</button>
 <button aria-label={'Delete '+item.name} onClick={()=>{if(confirm('Delete this saved plan?'))persist(item.id)}}><Trash2 size={16}/></button></div>)}
 <p role="status">{dbStatus}</p></details>
 <h2>Fleet & costs</h2>
 <label>Vehicles<select value={opts.fleet} onChange={e=>{reset();setOpts({...opts,fleet:+e.target.value})}}>{palette.map((_,i)=><option key={i}>{i+1}</option>)}</select></label>
 {(['capacity','rate','price'] as const).map((k,i)=><label key={k}>{['Capacity per van (kg)','Consumption (L / 100 km)','Fuel price (MDL / L)'][i]}<Numeric value={opts[k]} update={v=>{reset();setOpts({...opts,[k]:v})}}/></label>)}
 <label>Algorithm<select value={opts.method} onChange={e=>{reset();setOpts({...opts,method:e.target.value})}}>{['Rebalance','Hybrid','ACO','GA','Greedy + 2-Opt','Greedy'].map(m=><option key={m}>{m}</option>)}</select></label>
 <p>Rebalance moves stops between vans after Hybrid runs ant colony optimization and 2-Opt. Each delivery takes four minutes. Compare traffic estimates in Routes after optimization.</p></div>}
 </div>

 <div className="footer"><button className="go" disabled={rescuing||!stops.length} onClick={busy?reset:()=>run()}>{busy?<LoaderCircle/>:<Navigation fill="currentColor"/>}{busy?'Cancel routing':'Optimize routes'}</button>
 <small>Public pins only · OSRM · No live traffic feed</small></div>
 </div></div></div>
}
