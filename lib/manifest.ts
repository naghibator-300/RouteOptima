import {parse} from 'csv-parse/browser/esm/sync'
import type {Point,Stop} from './roads'

export function inCity(pt:Point){
 return Array.isArray(pt)&&pt.length===2&&pt.every(Number.isFinite)&&pt[0]>=46.9&&pt[0]<=47.15&&pt[1]>=28.65&&pt[1]<=29.04
}

function minutes(value:string){
 if(/^([01]\d|2[0-3]):[0-5]\d$/.test(value)){
   const [h,m]=value.split(':').map(Number)
   return (h-8)*60+m
 }
 return /^\d+$/.test(value)?Number(value):NaN
}

export function manifest(text:string):Stop[]{
 if(text.length>65536)throw Error('Use a CSV up to 64 KB.')
 let rows:string[][]
 try{rows=parse(text,{bom:true,skip_empty_lines:true,trim:true,max_record_size:4096})}
 catch{throw Error('Check commas, quotes and the number of fields in each row.')}
 const header=rows.shift()?.map(k=>k.trim().toLowerCase())??[]
 const fields=['name','lat','lon','kg','start','end']
 if(header.length!==6||fields.some(k=>!header.includes(k)))throw Error('Use the template columns: name, lat, lon, kg, start, end.')
 if(!rows.length||rows.length>40)throw Error('Import between 1 and 40 stops.')
 return rows.map((row,i)=>{
   const [name,lat,lon,kg,start,end]=fields.map(k=>row[header.indexOf(k)].trim())
   const pt:Point=[Number(lat),Number(lon)],a=minutes(start),b=minutes(end)
   const fail=(reason:string)=>{throw Error('Stop '+(i+1)+' — '+reason)}
   if(!name||name.length>100||/[\x00-\x1F]/.test(name))fail('use a name of 1–100 characters.')
   if(!inCity(pt))fail('check latitude and longitude in Chișinău.')
   if(!/^\d+(\.\d+)?$/.test(kg)||!Number.isFinite(+kg)||+kg<=0)fail('weight must be positive in kg.')
   if(!Number.isFinite(a+b)||a<0||b<a||b>959)fail('use ordered times from 08:00 to 23:59.')
   return {name,pt,kg:+kg,start:a,end:b}
 })
}
