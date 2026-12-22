'use client'
import {useEffect,useState} from 'react'
import dynamic from 'next/dynamic'
import {Truck,Navigation,NotebookPen} from 'lucide-react'
import Nav from '../Nav'
import {useAuth} from '../Account'
import {client} from '../../lib/cloud'
import {palette} from '../../lib/roads'
import {redistribute,type Fleet,type Job} from '../../lib/fleet'
import Trials from './Trials'
const MapView=dynamic(()=>import('../CityMap'),{ssr:false})
const errorText=(e:unknown)=>e instanceof Error?e.message:'Check your network and try again.'
const label=(stamp:string)=>new Date(stamp).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'})
const modes=['Dispatch','Driver','Field study']
export default function Operations(){
 const user=useAuth()
 const [mode,select]=useState(0),[fleet,setFleet]=useState<Fleet|null>(null),[jobs,setJobs]=useState<Job[]>([])
 const [tick,refresh]=useState(0),[online,status]=useState(''),[sync,last]=useState('')
 const [issue,warning]=useState(''),[code,enter]=useState(''),[busy,lock]=useState(false),[problem,notify]=useState('')
 const reload=()=>refresh(t=>t+1)
 useEffect(()=>{
   if(!user||!client)return
   const db=client
   let active=true,timer:ReturnType<typeof setTimeout>
   async function poll(){
     try{
       const [head,work]=await Promise.all([db.from('live_fleets').select('id,rev').maybeSingle(),db.rpc('driver_tasks')])
       if(head.error||work.error)throw Error()
       if(!active)return
       setJobs(work.data||[])
       if(!head.data)setFleet(null)
       else if(head.data.id!==fleet?.id||head.data.rev!==fleet?.rev){
         const row=await db.from('live_fleets').select('id,rev,started,snapshot,vans,failed').eq('id',head.data.id).maybeSingle()
         if(row.error)throw Error()
         if(active)setFleet(row.data)
       }
       if(active){last(new Date().toLocaleTimeString());status('')}
     }catch{if(active)status('Connection lost. Assignments may be stale. Retrying…')}
     finally{if(active)timer=setTimeout(poll,5000)}
   }
   poll()
   return ()=>{active=false;clearTimeout(timer)}
 },[tick,user?.id,fleet?.rev,fleet?.id])
 const rescue=fleet?.snapshot.plan.rescue
 const pending=fleet&&fleet.failed!==null&&!rescue
 useEffect(()=>{
   warning('')
   if(!fleet||!pending)return
   const ctrl=new AbortController()
   redistribute(fleet,ctrl.signal).then(()=>{if(!ctrl.signal.aborted)reload()}).catch(e=>{if(!ctrl.signal.aborted)warning(errorText(e))})
   return ()=>ctrl.abort()
 },[fleet,pending])
 async function send(action:string,j?:Job){
   if(busy||!client)return
   lock(true);notify('')
   try{
     const args:Record<string,unknown>={action}
     if(action==='join')args.token=code.trim()
     if(j){args.trip=j.trip;args.van=j.van}
     if(action==='finish')args.expected=j!.tasks[j!.done].id
     if(action==='position'){
       const pos=await new Promise<GeolocationPosition>((ok,no)=>navigator.geolocation.getCurrentPosition(ok,no,{enableHighAccuracy:true,timeout:12000}))
       args.lat=pos.coords.latitude;args.lng=pos.coords.longitude
     }
     const {error}=await client.rpc('drive',args)
     if(error)throw Error(error.code==='22P02'?'Check your van code.':error.message)
     enter('');notify(action==='join'?'Van connected.':action==='position'?'GPS check-in shared with dispatch.':action==='break'?'Breakdown sent. Stay in touch with dispatch.':'Delivery status updated.')
   }catch(e){notify(action==='position'?'Could not share your location. Check GPS permission and the Chișinău service area.':errorText(e))}
   finally{lock(false);reload()}
 }
 async function end(){
   if(!fleet||!confirm('End dispatch and remove live routes, codes and location reports for all drivers? Saved plans are kept.'))return
   const {data,error}=await client!.from('live_fleets').delete().eq('id',fleet.id).eq('rev',fleet.rev).select('id')
   if(error||!data?.length)notify('Dispatch changed. Refresh and try again.')
   else setFleet(null)
   reload()
 }
 const completed=fleet?.vans.reduce((n,v)=>n+v.tasks.slice(0,v.done).filter(t=>t.id>0).length,0)
 return <><Nav fleet/><main className="operations">
 <div className="opsHead"><h1>Fleet operations</h1>{user&&<small role="status">{online|| (sync?'Synced '+sync+' · every 5s':'Connecting…')}</small>}</div>
 <div className="modes">{[Truck,Navigation,NotebookPen].map((Icon,i)=><button key={i} aria-pressed={mode===i} onClick={()=>{select(i);notify('')}}><Icon size={17}/>{modes[i]}</button>)}</div>
 {problem&&<p role="status" className="opsNote">{problem}</p>}
 {pending&&<div className="opsNote" role="alert">Van {fleet.failed!+1} disabled. {issue?<>{issue} <button onClick={()=>setFleet({...fleet})}>Retry assignment</button></>:'Redistributing outstanding deliveries…'}</div>}
 {mode===2?<Trials/>:!user?<article><h2>{mode===0?'Start a dispatch':'Join your van'}</h2>Log in or register above. {mode===0?'Optimize a route in Planner, then select Start live dispatch.':'Enter the one-time code from your dispatcher after signing in.'}</article>:
 mode===0?(!fleet?<article><h2>{sync?'No active dispatch':'Checking dispatch…'}</h2><p>Optimize stops in Planner, then choose Start live dispatch. Share each private code with one driver.</p><a href="/">Open planner →</a></article>:<>
 <div className="opsHead"><strong>{completed} / {fleet.snapshot.stops.length} delivered · {fleet.vans.filter(v=>v.driver).length} drivers connected</strong><button onClick={end}>End dispatch</button></div>
 <p>Started {label(fleet.started)} · Keep Fleet open for automatic recovery. Pins show the last check-in or confirmed stop. Only dispatched vans participate. One incident per dispatch.</p>
 {rescue&&<div className="opsNote">Van {rescue.failed+1} disabled · {rescue.transfers.flat().length} reassigned. {rescue.estimated?'Estimated routes. Verify pickup directions.':'Check pickup locations with drivers.'}</div>}
 {!!fleet.snapshot.plan.missed.length&&<p role="alert">Manual help needed for stops {fleet.snapshot.plan.missed.join(', ')}</p>}
 <div className="fleetMap"><MapView base={fleet.snapshot.base} stops={fleet.snapshot.stops} plan={fleet.snapshot.plan} focus={-1} elapsed={0} adding={false} center={0} onAdd={()=>{}} live={fleet.vans.map(v=>v.pt)}/></div>
 <div className="vanGrid">{fleet.vans.map((v,i)=><article key={i} style={{borderTop:'5px solid '+palette[i]}}>
 <h2>Van {i+1} · {i===fleet.failed?'Disabled':!v.driver?'Awaiting driver':v.done===v.tasks.length?'Complete':'On route'}</h2>
 <progress max={Math.max(1,v.tasks.length)} value={v.done}/><p>{v.done} / {v.tasks.length} tasks · {v.gps?'GPS report':v.done?'Last stop':'Depot'} {v.updated&&label(v.updated)}</p>
 {v.code&&<details><summary>Private driver code</summary><p>Single use · expires after 24 hours</p><code>{v.code}</code><button onClick={()=>navigator.clipboard.writeText(v.code!).then(()=>notify('Driver code copied.')).catch(()=>notify('Select and copy the code manually.'))}>Copy code</button></details>}
 {v.tasks.map((t,k)=><p key={k}>{k<v.done?'✓ ':k===v.done?'Next · ':''}{t.id>0?t.id+'. ':''}{t.name}</p>)}
 </article>)}</div></>):<>
 <article><h2>Connect a van</h2><form className="joinVan" onSubmit={e=>{e.preventDefault();send('join')}}><input aria-label="Van code" value={code} onChange={e=>enter(e.target.value)} required placeholder="One-time van code"/><button disabled={busy}>Join route</button></form></article>
 {jobs.map(j=>{
  const next=j.tasks[j.done]
  return <article className="driverCard" key={j.trip}><h2>Van {j.van+1} · {label(j.started)} departure</h2>
  {j.broken?<strong>Breakdown reported. Wait for collection instructions.</strong>:!next?<strong>All tasks completed.</strong>:<>
  {j.estimated&&<p>Estimated recovery. Confirm directions with dispatch.</p>}
  <small>Next task · {j.done+1} of {j.tasks.length}</small>
  <h1>{next.id>0?next.id+'. ':''}{next.name}</h1>
  <p>{next.kg} kg · <a href={'https://www.google.com/maps/dir/?api=1&destination='+encodeURIComponent(next.pt.join(','))} target="_blank" rel="noreferrer">Open directions ↗</a></p>
  <button className="launch" disabled={busy||!!online} onClick={()=>send('finish',j)}>{next.id===-1?'Confirm pickup':'Mark delivered'}</button>
  <p>Share your current GPS location once before reporting a breakdown. Otherwise dispatch uses your last confirmed stop or depot. The latest location is kept until replaced or dispatch ends.</p>
  <button disabled={busy} onClick={()=>send('position',j)}>Share position</button> <button className="danger" disabled={busy} onClick={()=>{if(confirm('Disable this van and request parcel pickup at your last reported position?'))send('break',j)}}>Report breakdown</button>
  </>}
  <details><summary>Route checklist</summary>{j.tasks.map((t,k)=><p key={k}>{k<j.done?'✓ ':''}{t.name} · {t.kg} kg</p>)}</details>
  </article>
 })}
 </>}
 </main></>
}
