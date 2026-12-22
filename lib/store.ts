import {createClient} from '@supabase/supabase-js'
import type solve from './solver.cjs'

export type Result=ReturnType<typeof solve> & {name:string,ms:number}
export type Run={id:number,settings:number[],data:number[][],runs:Result[],selected:string}
const url=process.env.NEXT_PUBLIC_SUPABASE_URL
const key=process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY
const client=url && key ? createClient(url,key):null
export const storageName=client?'Supabase · anonymous session':'IndexedDB · this browser'
async function local(){
  return new Promise<IDBDatabase>((resolve,reject)=>{
    const req=indexedDB.open('RouteOptima',1)
    req.onupgradeneeded=()=>req.result.createObjectStore('runs',{keyPath:'id'})
    req.onsuccess=()=>resolve(req.result)
    req.onerror=()=>reject(req.error)
  })
}
export async function historyOf(run?:Run):Promise<Run[]>{
  if(client){
    const {data,error}=await client.auth.getSession()
    if(error) throw error
    if(!data.session){
      if(!run)return []
      const auth=await client.auth.signInAnonymously()
      if(auth.error)throw auth.error
    }
    if(run){
      const insert=await client.from('experiments').insert({payload:run})
      if(insert.error)throw insert.error
    }
    const rows=await client.from('experiments').select('payload').order('created_at',{ascending:false}).limit(100)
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
