import {client} from './cloud'
import {predict,cityDate,recover,type Point} from './roads'
import type {Snapshot} from '../app/Impact'

export type Task={id:number,name:string,pt:Point,kg:number}
type Van={tasks:Task[],done:number,pt:Point,code?:string,driver?:boolean,updated?:string,gps?:boolean}
export type Fleet={id:string,started:string,rev:number,snapshot:Snapshot,vans:Van[],failed:number|null}
export type Job={trip:string,van:number,broken:boolean,done:number,tasks:Task[],started:string,estimated?:boolean}

function tasks(s:Snapshot,i:number){
 return s.plan.timeline[i].filter(l=>l.id>0||l.id===-1).map(({id})=>{
   if(id>0)return {id,...s.stops[id-1]}
   const r=s.plan.rescue!
   return {id,name:'Collect from Van '+(r.failed+1)+' · stops '+r.transfers[i].join(', '),pt:r.point,kg:r.transfers[i].reduce((sum,n)=>sum+s.stops[n-1].kg,0)}
 })
}
export async function launch(snapshot:Snapshot){
 if(!client)throw Error('Sign in first.')
 const forecast=snapshot.plan.forecast
 if(forecast){
   if(forecast.date!==cityDate())throw Error('Scheduled for a different day. Choose today or reset the forecast.')
   const [hours,minutes]=new Intl.DateTimeFormat('en-GB',{timeZone:'Europe/Chisinau',hour:'2-digit',minute:'2-digit',hourCycle:'h23'}).format(new Date()).split(':').map(Number)
   const result=predict(snapshot.plan,snapshot.stops,forecast,hours*60+minutes)
   if(result.late.length)throw Error('Starting now misses stops '+result.late.join(', ')+'. Adjust delivery windows first.')
   snapshot={...snapshot,plan:result.updated}
 }
 const vans=snapshot.plan.routes.map((_,i)=>({code:crypto.randomUUID(),pt:snapshot.plan.snapped[0],done:0,tasks:tasks(snapshot,i)}))
 const {error}=await client.from('live_fleets').insert({snapshot,vans})
 if(error)throw Error(error.code==='23505'?'End the existing dispatch in Fleet first.':'Cannot start dispatch. Check your account and connection.')
}
export async function redistribute(f:Fleet,signal:AbortSignal){
 const s=f.snapshot
 const at=Math.max(0,(Date.now()-Date.parse(f.started))/60000)
 const plan=await recover(s.plan,s.stops,s.opts.capacity,f.failed!,at,signal,f.vans.length,f.vans)
 signal.throwIfAborted()
 const snapshot={...s,plan}
 const vans=f.vans.map((v,i)=>({...v,tasks:tasks(snapshot,i)}))
 const {error,data}=await client!.from('live_fleets').update({snapshot,vans,rev:f.rev+1}).eq('id',f.id).eq('rev',f.rev).select('id')
 if(error)throw Error('Unable to publish new assignments.')
 return !!data?.length
}
