import {client} from './cloud'
import type solve from './solver.cjs'

export type Result=ReturnType<typeof solve> & {name:string,ms:number}
export type Run={id:number,settings:number[],data:number[][],runs:Result[],selected:string}
async function local(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('RouteOptima',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('runs',{keyPath:'id'})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
export async function historyOf(run?:Run,owner?:string):Promise<Run[]>{
  if(owner){
    if(!client)throw Error('Cloud unavailable')
    if(run){
      const insert=await client.from('experiments').insert({payload:run,owner_id:owner})
      if(insert.error)throw insert.error
    }
    const rows=await client.from('experiments').select('payload').eq('owner_id',owner).order('created_at',{ascending:false}).limit(100)
    if(rows.error)throw rows.error
    return rows.data.map(row=>row.payload as Run)
  }
  const db=await local()
  return new Promise((resolve,reject)=>{
    const tx=db.transaction('runs',run?'readwrite':'readonly')
    const table=tx.objectStore('runs')
    if(run)table.put(run)
    const list=table.getAll()
    tx.oncomplete=()=>{db.close();resolve(list.result.reverse().slice(0,100))}
    tx.onabort=()=>{db.close();reject(tx.error)}
  })
}
