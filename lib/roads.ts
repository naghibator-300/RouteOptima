import solve from './solver.cjs'
export type Point=[number,number] // lat, lon
export type Stop={name:string,pt:Point,kg:number,start:number,end:number}
export const depot:Point=[47.02164,28.84872]
export const sample:Stop[]=[
 ['Centru',47.0247,28.8328],['Buiucani',47.0362,28.7993],['Alba Iulia',47.0435,28.7787],
 ['Râșcani',47.0518,28.8658],['Circul',47.0354,28.8538],['Ciocana',47.0439,28.8928],
 ['Botanica',46.9942,28.8554],['Dacia',46.9796,28.8682],['Valea Trandafirilor',47.0024,28.8547]
].map(([name,x,y],i)=>({name:String(name),pt:[Number(x),Number(y)],kg:[17,21,18,19,20,16,22,14,18][i],start:0,end:240}))
export const palette=['#215ded','#008269','#ca5905','#8538c1','#be286b','#157792']
export type Leg={id:number,depart:number,arrival:number,start:number,end:number,from:number,to:number}
export type Rescue={failed:number,at:number,point:Point,estimated:boolean,transfers:number[][],unserved:number[],beforeKm:number,peak:number[]}
export type Plan={forecast?:Forecast,rescue?:Rescue,timeline:Leg[][],comparison:{baseline:number,selected:number,missed:number[],oneLess:number[]},lines:Point[][],routes:number[][],missed:number[],km:number[],minutes:number[],snapped:Point[]}
const host=(process.env.NEXT_PUBLIC_OSRM_URL||'https://router.project-osrm.org').replace(/\/$/,'')
let last=0
async function request(service:string,pts:Point[],options:string,signal:AbortSignal){
  const query=pts.map(([a,b])=>b.toFixed(6)+','+a.toFixed(6)).join(';')
  const slot=Math.max(last+1100,Date.now());last=slot
  await new Promise(done=>setTimeout(done,slot-Date.now()))
  signal.throwIfAborted()
  const res=await fetch(host+'/'+service+'/v1/driving/'+query+'?'+options,{signal:AbortSignal.any([signal,AbortSignal.timeout(20000)])})
  if(!res.ok)throw Error('Road service returned '+res.status+'. Retry later or check your OSRM server.')
  const body=await res.json()
  if(body.code!=='Ok')throw Error('No connected driving route. Move the stop closer to a road.')
  return body
}
function matrix(rows:number[][],size:number,unit:number){
  if(!Array.isArray(rows)||rows.length!==size||rows.some(r=>!Array.isArray(r)||r.length!==size||r.some(v=>!Number.isFinite(v)||v<0)))
    throw Error('Some locations are unreachable by car. Check the pins.')
  return rows.map(r=>r.map(v=>v/unit))
}
export async function route(stops:Stop[],fleet:number,cap:number,method:string,signal:AbortSignal,base:Point=depot):Promise<Plan>{
  const points=[base,...stops.map(s=>s.pt)]
  const table=await request('table',points,'annotations=distance,duration',signal)
  const roads={km:matrix(table.distances,points.length,1000),minutes:matrix(table.durations,points.length,60)}
  const snapped:Point[]=table.sources.map((s:{location:Point,distance:number},i:number)=>{
    if(s.distance>350)throw Error('Pin '+i+' is over 350 m from a road. Reposition it.')
    return [s.location[1],s.location[0]]
  })
  const rows=stops.map(s=>[...s.pt,s.kg,s.start,s.end])
  const selected=solve(rows,fleet,cap,method,17,18,roads)
  const {routes,missed}=selected
  const greedy=solve(rows,fleet,cap,'Greedy',17,18,roads)
  const oneLess=fleet>1?solve(rows,fleet-1,cap,method,17,18,roads).missed:stops.map((_,i)=>i+1)
  const comparison={baseline:greedy.km,selected:selected.km,missed:greedy.missed,oneLess}
  const result:Plan={timeline:[],comparison,routes,missed,snapped,lines:[],km:[],minutes:[]}
  if(!routes.length)return result
  // Include depot between trips. Each OSRM leg corresponds to one adjacent pair.
  const path=[0,...routes.flatMap(r=>[...r,0])]
  const response=await request('route',path.map(i=>points[i]),'steps=true&overview=false&geometries=geojson&continue_straight=false',signal)
  const legs=response.routes[0].legs
  if(legs.length!==path.length-1)throw Error('Incomplete driving directions.')
  let cursor=0
  for(const trip of routes){
    let time=0,km=0
    const line:Point[]=[],timeline:Leg[]=[]
    for(const id of [...trip,0]){
      const leg=legs[cursor++]
      const depart=time,from=line.length
      time+=leg.duration/60;km+=leg.distance/1000
      const arrival=time
      if(id){
        const stop=stops[id-1]
        time=Math.max(time,stop.start)
        if(time>stop.end)throw Error('Directions exceed the window for stop '+id+'. Adjust the fleet or time window.')
        time+=4
      }
      for(const step of leg.steps)for(const [lon,lat] of step.geometry.coordinates)line.push([lat,lon])
      timeline.push({id,depart,arrival,start:id?time-4:time,end:time,from,to:line.length-1})
    }
    result.timeline.push(timeline)
    if(line.length<2||!Number.isFinite(time+km))throw Error('Incomplete road geometry.')
    result.lines.push(line);result.km.push(km);result.minutes.push(time)
  }
  return result
}

// Event ids: positive = delivery, 0 = depot, -1 = transfer, -2 = position at incident.
const metric=(a:Point,b:Point)=>111.2*Math.hypot(a[0]-b[0],(a[1]-b[1])*0.682)
function length(line:Point[]){
 return line.reduce((s,p,i)=>i?s+metric(line[i-1],p):0,0)
}
export function progress(line:Point[],leg:Leg,t:number){
 const portion=leg.arrival>leg.depart?Math.max(0,Math.min(1,(t-leg.depart)/(leg.arrival-leg.depart))):1
 let left=length(line.slice(leg.from,leg.to+1))*portion
 for(let k=leg.from;k<leg.to;k++){
   const a=line[k],b=line[k+1],d=metric(a,b)
   if(d&&left<d){
     const pt:Point=[a[0]+(b[0]-a[0])*left/d,a[1]+(b[1]-a[1])*left/d]
     return {pt,cut:k+1}
   }
   left-=d
 }
 return {pt:line[leg.to],cut:leg.to+1}
}
export async function recover(plan:Plan,stops:Stop[],cap:number,failed:number,at:number,signal:AbortSignal,fleet=plan.routes.length,live?:{done:number,pt:Point}[]){
 if(plan.rescue||!Number.isFinite(at)||at<0||!plan.timeline[failed])throw Error('Choose an active van.')
 // Idle fleet vehicles can leave the depot to collect stranded parcels.
 const dispatched=plan.routes.length
 if(fleet>dispatched){
   plan=structuredClone(plan)
   for(let i=dispatched;i<fleet;i++){
     plan.routes.push([]);plan.lines.push([plan.snapped[0]])
     plan.km.push(0);plan.minutes.push(0)
     plan.timeline.push([{id:-2,depart:0,arrival:at,start:at,end:at,from:0,to:0}])
   }
 }
 const profile=plan.forecast
 const offset=profile?profile.departure-480:0
 const drive=(minutes:number,t:number)=>profile?trafficMinutes(minutes,profile.departure+t,profile.factors):minutes
 const weight=(ids:number[])=>ids.reduce((s,id)=>s+stops[id-1].kg,0)
 const states=plan.timeline.map((legs,v)=>{
   const line=plan.lines[v],current=legs.find(l=>l.end>at)
   if(live){
     const {done:count,pt}=live[v]
     const done=plan.routes[v].slice(0,count),pending=plan.routes[v].slice(count)
     const fixed=legs.slice(0,count)
     const prefix=line.slice(0,count?fixed[count-1].to+1:1)
     prefix.push(pt)
     const km=plan.km[v]*Math.min(1,length(prefix)/(length(line)||1))
     return {pt,time:at,fixed,prefix,done,pending,km}
   }
   const fixed=legs.filter(l=>l.end<=at)
   let pt=plan.snapped[0],time=at,prefix=line.slice()
   if(current){
     const pos=progress(line,current,at)
     pt=pos.pt
     if(v!==failed&&current.id>0&&at>=current.start){
       // A working van finishes service already in progress.
       fixed.push(current);time=current.end;prefix=line.slice(0,current.to+1)
     }else{
       prefix=line.slice(0,pos.cut);prefix.push(pt)
       fixed.push({...current,id:-2,arrival:Math.min(current.arrival,at),start:at,end:at,to:prefix.length-1})
     }
   }else if(at>legs[legs.length-1].end){
     fixed.push({id:-2,depart:legs[legs.length-1].end,arrival:at,start:at,end:at,from:line.length-1,to:line.length-1})
   }
   const done=fixed.filter(l=>l.id>0).map(l=>l.id)
   const pending=plan.routes[v].filter(id=>!done.includes(id))
   const km=plan.km[v]*Math.min(1,length(prefix)/(length(line)||1))
   return {pt,time,fixed,prefix,done,pending,km}
 })
 const broken=states[failed],point=broken.pt
 if(!broken.pending.length)throw Error('This van has no undelivered parcels.')
 const pts=[...plan.snapped,...states.map(s=>s.pt)]
 const origin=(v:number)=>plan.snapped.length+v
 const idx=(id:number)=>id===-1?origin(failed):id
 let estimated=false
 let costs:number[][]
 const wait=()=>signal.throwIfAborted()
 try{
   const table=await request('table',pts,'annotations=duration',signal)
   costs=matrix(table.durations,pts.length,60)
 }catch(e){
   wait()
   if(e instanceof Error&&/unreachable|No connected/.test(e.message))throw e
   estimated=true
   costs=pts.map(a=>pts.map(b=>metric(a,b)*1.3*2))
 }
 const service=(id:number)=>id===-1?5:id===0?0:4
 function finish(v:number,seq:number[]){
   let t=states[v].time,prev=origin(v)
   for(const id of [...seq,0]){
     t+=drive(costs[prev][idx(id)],t)
     if(id>0){
       t=Math.max(t,stops[id-1].start-offset)
       if(t>stops[id-1].end-offset)return Infinity
     }
     t+=service(id);prev=idx(id)
   }
   return t
 }
 const seqs=states.map(s=>s.pending.slice()),transfers=states.map(()=>[] as number[])
 const unserved:number[]=[]
 // Insert one pickup per helper and only place rescued parcels after pickup.
 const urgent=broken.pending.slice().sort((a,b)=>stops[a-1].end-stops[b-1].end||stops[b-1].kg-stops[a-1].kg)
 for(const id of urgent){
   let best=Infinity,choice:number[]|undefined,van=-1
   for(let v=0;v<states.length;v++){
     if(v===failed)continue
     const old=seqs[v],regular=old.filter(x=>x>0&&!transfers[v].includes(x))
     const baseEnd=finish(v,old)
     const previous=old.filter(x=>x!==-1)
     for(let j=0;j<=regular.length;j++){
       const remaining=regular.slice(j)
       if(weight(remaining)+weight(transfers[v])+stops[id-1].kg>cap+1e-8)continue
       const prefix=regular.slice(0,j)
       const withPickup=[...prefix,-1,...previous.filter(x=>!prefix.includes(x))]
       for(let k=j+1;k<=withPickup.length;k++){
         const test=withPickup.slice();test.splice(k,0,id)
         const end=finish(v,test)
         const score=end-(Number.isFinite(baseEnd)?baseEnd:0)+end*0.1
         if(score<best){best=score;van=v;choice=test}
       }
     }
   }
   if(!choice){unserved.push(id);continue}
   transfers[van].push(id);seqs[van]=choice
 }
 const active=seqs.map((_,i)=>i).filter(i=>transfers[i].length)
 const stopsFor=(v:number)=>[origin(v),...seqs[v].map(idx),0]
 const points=active.flatMap(v=>stopsFor(v).map(i=>pts[i]))
 type Segment={duration:number,distance:number,steps:{geometry:{coordinates:Point[]}}[]}
 let legs:Segment[]=[]
 if(active.length&&!estimated){
   try{
     const response=await request('route',points,'steps=true&overview=false&geometries=geojson&continue_straight=false',signal)
     legs=response.routes[0].legs
     if(legs.length!==points.length-1)throw Error('Incomplete recovery route.')
   }catch(e){
     wait()
     if(e instanceof Error&&/No connected/.test(e.message))throw e
     estimated=true
   }
 }
 wait()
 const next=structuredClone(plan)
 const peak=plan.routes.map(weight)
 let cursor=0
 for(const v of [failed,...active]){
   const state=states[v],line=state.prefix.slice(),timeline=state.fixed.slice()
   let t=state.time,km=state.km,prev=origin(v),load=weight(state.pending)
   if(v!==failed){
     // Skip the artificial connector between independent vehicle itineraries.
     if(cursor)cursor++
     for(const id of [...seqs[v],0]){
       const dest=idx(id),from=line.length,depart=t,seg=legs[cursor++]
       if(estimated){
         line.push(pts[prev],pts[dest]);t+=drive(costs[prev][dest],t);km+=metric(pts[prev],pts[dest])*1.3
       }else{
         t+=drive(seg.duration/60,t);km+=seg.distance/1000
         for(const step of seg.steps)for(const [lng,lat] of step.geometry.coordinates)line.push([lat,lng])
       }
       if(line.length===from||!Number.isFinite(t+km))throw Error('Incomplete rescue directions.')
       const arrival=t
       if(id===-1){load+=weight(transfers[v]);peak[v]=Math.max(peak[v],load)}
       if(id>0){
         t=Math.max(t,stops[id-1].start-offset)
         if(t>stops[id-1].end-offset)throw Error('Road directions exceed a delivery deadline. Original plan retained.')
         load-=stops[id-1].kg
       }
       if(load>cap+1e-8||load< -1e-8)throw Error('Invalid transfer load.')
       timeline.push({id,depart,arrival,start:t,end:t+service(id),from,to:line.length-1})
       t+=service(id);prev=dest
     }
   }
   next.lines[v]=line;next.timeline[v]=timeline;next.minutes[v]=t;next.km[v]=km
   next.routes[v]=timeline.filter(l=>l.id>0).map(l=>l.id)
 }
 while(next.routes.length>dispatched&&!next.routes.at(-1)?.length){
   next.routes.pop();next.timeline.pop();next.km.pop();next.minutes.pop();next.lines.pop()
   peak.pop();transfers.pop()
 }
 next.missed.push(...unserved)
 next.rescue={failed,at,point,transfers,unserved,estimated,beforeKm:plan.km.reduce((s,x)=>s+x,0),peak}
 const all=[...next.routes.flat(),...next.missed]
 if(all.length!==stops.length||new Set(all).size!==stops.length)throw Error('Invalid delivery count.')
 return next
}

export type Observation={weekend:boolean,hour:number,ratio:number}
export type Profile={date:string,peak:number,factors:number[],samples:number}
type Forecast=Profile&{departure:number,original:Leg[][],delay:number}
export function cityDate(){
 const parts=new Intl.DateTimeFormat('sv-SE',{timeZone:'Europe/Chisinau',year:'numeric',month:'2-digit',day:'2-digit'}).format(new Date())
 return parts
}
export function weekend(date:string){
 return [0,6].includes(new Date(date+'T12:00:00Z').getUTCDay())
}
// Weekday rush intervals from the Chișinău street-count study linked in the UI.
// Magnitudes are assumptions. Two prior observations smooth each hourly sample.
export function profile(date:string,peak:number,observations:Observation[]):Profile{
 const off=weekend(date)
 const history=observations.filter(o=>o.weekend===off)
 const factors=Array.from({length:48},(_,slot)=>{
   const hour=slot/2
   const rush=(hour>=7.5&&hour<9)||(hour>=17.5&&hour<19)
   const shoulder=(hour>=7&&hour<9.5)||(hour>=17&&hour<19.5)
   const severity=off?(hour>=10&&hour<17?.25:0):rush?1:shoulder?.5:hour>=9.5&&hour<17?.2:0
   const prior=1+peak/100*severity
   const samples=history.filter(o=>o.hour===Math.floor(hour))
   return (prior*2+samples.reduce((sum,o)=>sum+o.ratio,0))/(2+samples.length)
 })
 return {date,peak,factors,samples:history.length}
}
// Consume free-flow driving minutes at the speed prevailing in each half hour.
export function trafficMinutes(base:number,at:number,factors:number[]){
 let t=at,left=base
 const cycle=factors.reduce((sum,x)=>sum+30/x,0)
 if(left>=cycle){const days=Math.floor(left/cycle);t+=days*1440;left-=days*cycle}
 for(let i=0;i<50&&left>1e-8;i++){
   const slot=Math.floor(t/30),factor=factors[slot%48],room=(slot+1)*30-t
   if(left*factor<=room)return t-at+left*factor
   t+=room;left-=room/factor
 }
 return t-at
}
export function predict(plan:Plan,stops:Stop[],p:Profile,departure:number){
 const original=plan.forecast?.original??plan.timeline
 const late:number[]=[]
 let delay=0
 const timeline=original.map(trip=>{
   let time=0
   return trip.map(l=>{
     const depart=time,base=l.arrival-l.depart,drive=trafficMinutes(base,departure+depart,p.factors)
     const arrival=depart+drive,stop=l.id>0?stops[l.id-1]:null
     const start=stop?Math.max(arrival,480+stop.start-departure):arrival
     if(stop&&departure+start>480+stop.end+1e-7)late.push(l.id)
     delay+=drive-base
     time=start+(l.end-l.start)
     return {...l,depart,arrival,start,end:time}
   })
 })
 const minutes=timeline.map(trip=>trip.at(-1)?.end??0)
 const total=minutes.reduce((sum,t)=>sum+t,0)
 const finish=departure+Math.max(0,...minutes)
 const updated:Plan={...plan,timeline,minutes,forecast:{...p,departure,original,delay}}
 return {departure,finish,total,delay,late,updated}
}
export function departures(plan:Plan,stops:Stop[],p:Profile,first:number,last:number,priority:'duration'|'finish'){
 const options:ReturnType<typeof predict>[]=[]
 if(plan.rescue||!plan.routes.length||first<0||last>=1440||last<first)return {options,best:undefined}
 for(let m=first;m<=last;m+=15)options.push(predict(plan,stops,p,m))
 const feasible=options.filter(o=>!o.late.length)
 const score=(o:typeof options[number])=>priority==='finish'?o.finish:o.total
 const best=feasible.sort((a,b)=>Math.round(score(a)*1000)-Math.round(score(b)*1000)||a.departure-b.departure)[0]
 return {options,best}
}
export function unforecast(plan:Plan):Plan{
 if(!plan.forecast||plan.rescue)return plan
 const {forecast,...rest}=plan
 return {...rest,timeline:forecast.original,minutes:forecast.original.map(t=>t.at(-1)?.end??0)}
}
