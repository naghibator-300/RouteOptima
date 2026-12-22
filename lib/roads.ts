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
export type Plan={timeline:Leg[][],comparison:{baseline:number,selected:number,missed:number[],oneLess:number[]},lines:Point[][],routes:number[][],missed:number[],km:number[],minutes:number[],snapped:Point[]}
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
