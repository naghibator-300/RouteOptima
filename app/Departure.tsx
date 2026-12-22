'use client'
import {useEffect,useMemo,useRef,useState,type FormEvent} from 'react'
import {ArrowUpRight,CalendarClock,Check,ChevronRight,X} from 'lucide-react'
import {cityDate,departures,profile,unforecast,weekend,type Observation,type Plan,type Stop} from '../lib/roads'
import {useAuth} from './Account'
import {clock} from './Impact'

const stamp=(m:number)=>clock(m-480)
const times=Array.from({length:96},(_,i)=>i*15)
const mins=(n:number)=>Math.round(n)+' min'
export default function Departure({plan,stops,apply,pause,disabled}:{plan:Plan,stops:Stop[],apply:(p:Plan)=>void,pause:()=>void,disabled:boolean}){
 const [open,show]=useState(false)
 const dialog=useRef<HTMLDialogElement>(null)
 const user=useAuth(),key='routeoptima.traffic.v1.'+(user?.id??'guest')
 const [date,day]=useState(plan.forecast?.date??''),[peak,adjust]=useState(plan.forecast?.peak??40)
 const [first,from]=useState(480),[last,until]=useState(660)
 const [priority,goal]=useState<'duration'|'finish'>('duration')
 const [chosen,pick]=useState<number|null>(null)
 const [records,setRecords]=useState<Observation[]>([]),[note,message]=useState('')
 useEffect(()=>{
   if(!date)day(cityDate())
   try{
     const saved=JSON.parse(localStorage.getItem(key)||'[]')
     if(Array.isArray(saved))setRecords(saved.filter(o=>typeof o?.weekend==='boolean'&&Number.isInteger(o.hour)&&Number.isFinite(o.ratio)&&o.ratio>=1&&o.ratio<=4).slice(-200))
   }catch{message('Could not load local traffic observations.')}
 },[key])
 const p=useMemo(()=>profile(date,peak,records),[date,peak,records])
 const {options,best}=useMemo(()=>departures(plan,stops,p,first,last,priority),[plan,stops,p,first,last,priority])
 const selected=options.find(o=>o.departure===chosen)??best??options[0]
 const max=Math.max(1,...options.map(o=>o.delay))
 const active=plan.forecast
 const diff=best?options[0].total-best.total:0
 function save(list:Observation[]){
   setRecords(list);pick(null)
   try{localStorage.setItem(key,JSON.stringify(list));message(list.length?'Observation saved in this browser.':'Local observations cleared.')}
   catch{message('Browser storage unavailable. Changes last until this view closes.')}
 }
 function add(e:FormEvent<HTMLFormElement>){
   e.preventDefault()
   const form=e.currentTarget,d=new FormData(form)
   const ratio=Number(d.get('actual'))/Number(d.get('base'))
   if(ratio<1||ratio>4)return message('Use a measured time between 1× and 4× the reference driving time.')
   save([...records,{hour:Number(d.get('hour')),weekend:weekend(String(d.get('day'))),ratio}].slice(-200))
   form.reset()
 }
 return <>
 <button className="forecastLink" disabled={disabled} onClick={()=>{pause();show(true);pick(null);dialog.current?.showModal()}}>
 <CalendarClock size={21}/><span><small>{active?'Scheduled · '+active.date:'Traffic forecast · Chișinău'}</small>
 <strong>{active?'Depart '+stamp(active.departure):best&&date?'Suggested departure '+stamp(best.departure):'Compare departure times'}</strong></span><ChevronRight size={17}/></button>
 <dialog onClose={()=>show(false)} className="forecastDialog" ref={dialog} aria-labelledby="forecastTitle">
 {open&&<><div className="forecastHeader"><div><small>CHIȘINĂU · LOCAL TIME</small><h2 id="forecastTitle">Departure planner</h2></div>
 <button aria-label="Close forecast" onClick={()=>dialog.current?.close()}><X size={19}/></button></div>
 <div className="forecastBody">
 <div className="timeGrid">
 <label>Travel date<input type="date" value={date} onChange={e=>{day(e.target.value);pick(null)}}/></label>
 <label>Earliest<select value={first} onChange={e=>{from(+e.target.value);until(Math.max(last,+e.target.value));pick(null)}}>{times.map(t=><option key={t} value={t}>{stamp(t)}</option>)}</select></label>
 <label>Latest<select value={last} onChange={e=>{until(+e.target.value);pick(null)}}>{times.filter(t=>t>=first).map(t=><option key={t} value={t}>{stamp(t)}</option>)}</select></label>
 </div>
 <div className="goals">{(['duration','finish'] as const).map((v,i)=><button key={v} aria-pressed={priority===v} onClick={()=>{goal(v);pick(null)}}>{i?'Earliest return':'Least fleet time'}</button>)}</div>
 {date&&best?<div className="forecastHero" role="status">
 <span>Recommended departure</span><strong>{stamp(best.departure)}</strong>
 <span>Last return {stamp(Math.ceil(best.finish))} · {mins(best.total)} across all vans</span>
 <small>{options[0].late.length?'The first departure misses a deadline.':diff>=1?mins(diff)+' less fleet time than leaving at '+stamp(first)+'.':'Earliest departure with the best result.'}</small></div>:
 <p role="alert">{!date?'Choose a date.':'No departure meets all assigned windows. Try an earlier time or change the routes.'}</p>}
 {!!plan.missed.length&&<p role="alert">{plan.missed.length} unassigned stops excluded. This comparison keeps the same route order.</p>}
 <div className="chartTitle"><strong>Predicted traffic delay</strong><small>{weekend(date)?'Weekend':'Weekday'} · {p.samples} observations</small></div>
 <div className="trafficBars">{options.map(o=><button key={o.departure} type="button" aria-label={stamp(o.departure)+' · '+mins(o.delay)+' delay · '+o.late.length+' late'} aria-pressed={o===selected} data-late={!!o.late.length} title={stamp(o.departure)+' · '+mins(o.delay)} onClick={()=>pick(o.departure)}><i style={{height:Math.max(6,o.delay/max*100)+'%'}}/></button>)}</div>
 <div className="axis"><span>{stamp(first)}</span><span>15 min intervals · red misses a window</span><span>{stamp(last)}</span></div>
 <label>Inspect a departure<select aria-label="Inspect a departure" value={selected?.departure??options[0]?.departure} onChange={e=>pick(+e.target.value)}>{options.map(o=><option key={o.departure} value={o.departure}>{stamp(o.departure)} · {mins(o.total)} fleet time · {o.late.length?o.late.length+' late':'on time'}</option>)}</select></label>
 {selected&&<p className="forecastReadout">{mins(selected.delay)} added driving · Last return {stamp(Math.ceil(selected.finish))}{selected.late.length?' · Late stops '+selected.late.join(', '):' · All assigned stops on time'}</p>}
 <p>Model estimate, no live feed. Delay is summed across vans. Windows stay fixed relative to 08:00. Fleet time includes waiting and service.</p>
 <details><summary>Forecast assumptions & driving history <ArrowUpRight size={15}/></summary>
 <p>Weekday peaks of 07:30–09:00 and 17:30–19:00 follow a <a href="https://ibn.idsi.md/sites/default/files/imag_file/culegere_coperta_Dediu_DOI.pdf#page=94" target="_blank" rel="noreferrer">Chișinău traffic study</a>. Delay percentages are adjustable assumptions. Add driving times without stops or waiting. Each hourly estimate blends two prior values with observations for the same day type.</p>
 <label>Assumed peak delay · {peak}%<input type="range" min="0" max="100" step="5" value={peak} onChange={e=>{adjust(+e.target.value);pick(null)}}/></label>
 <form onSubmit={add}>
 <label>Observation date<input name="day" type="date" defaultValue={cityDate()} max={cityDate()} required/></label>
 <label>Hour<select name="hour" defaultValue={8}>{times.filter(t=>t%60===0).map(t=><option key={t} value={t/60}>{stamp(t)}</option>)}</select></label>
 <label>OSRM minutes<input type="number" name="base" required min="1" max="1440" step="any"/></label>
 <label>Actual minutes<input type="number" name="actual" required min="1" max="1440" step="any"/></label>
 <button type="submit">Add observation</button><button type="button" disabled={!records.length} onClick={()=>{if(confirm('Clear traffic observations on this device?'))save([])}}>Clear history</button></form>
 <p role="status">{note}</p></details></div>
 <div className="forecastFoot">{active&&<button onClick={()=>{apply(unforecast(plan));dialog.current?.close()}}>Reset to 08:00</button>}
 <button disabled={!date||!selected||!!selected.late.length} onClick={()=>{if(selected){apply(selected.updated);dialog.current?.close()}}}><Check size={17}/>Apply {selected?stamp(selected.departure):'departure'}</button></div>
 </>}</dialog></>
}
