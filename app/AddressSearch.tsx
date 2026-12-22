'use client'
import {useRef,useState,useEffect} from 'react'
import {Search,Plus,MapPin} from 'lucide-react'
import type {Point} from '../lib/roads'
type Match={name:string,area:string,pt:Point,number:string}
type Props={full:boolean,onPick:(pt:Point,name:string,depot:boolean)=>void}
export default function AddressSearch({full,onPick}:Props){
 const [query,setQuery]=useState(''),[matches,setMatches]=useState<Match[]>([])
 const [status,notice]=useState(''),[waiting,wait]=useState(false)
 const task=useRef<AbortController|null>(null)
 useEffect(()=>()=>task.current?.abort(),[])
 function clear(value:string){
  task.current?.abort();setQuery(value);setMatches([]);notice('');wait(false)
 }
 async function find(){
  if(waiting||query.trim().length<3)return
  const ctrl=new AbortController();task.current=ctrl;wait(true);notice('Searching…');setMatches([])
  try{
   const response=await fetch('/api/address?q='+encodeURIComponent(query.trim()),{signal:ctrl.signal})
   const data=await response.json()
   if(ctrl.signal.aborted)return
   if(!response.ok)throw Error()
   setMatches(data.matches)
   notice(data.matches.length?'Choose an address below.':'No results nearby. Try a street name without the number.')
  }catch{if(!ctrl.signal.aborted)notice('Search unavailable. Retry or use a map pin.')}
  finally{if(!ctrl.signal.aborted)wait(false)}
 }
 function select(m:Match,isDepot:boolean){clear('');onPick(m.pt,m.name,isDepot)}
 return <div className="lookup">
  <form role="search" onSubmit={e=>{e.preventDefault();find()}}>
   <input type="search" aria-label="Street address in Chișinău" placeholder="Street and number in Chișinău" maxLength={120} value={query} onChange={e=>clear(e.target.value)}/>
   <button type="submit" disabled={waiting||query.trim().length<3}><Search size={17}/>Search</button>
  </form>
  <small role="status">{status||'Search public addresses via Photon · © OpenStreetMap'}</small>
  {matches.map(m=><div className="hit" key={m.name+m.area}>
   <b>{m.name}</b><small>{m.area||'Chișinău area'}{!m.number&&' · No house number'}</small>
   <div><button disabled={full} onClick={()=>select(m,false)}><Plus size={15}/>{full?'40 stops max':'Add stop'}</button>
   <button onClick={()=>select(m,true)}><MapPin size={15}/>Set as depot</button></div>
  </div>)}
 </div>
}
