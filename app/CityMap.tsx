'use client'
import L from 'leaflet'
import {useEffect,useRef,useState} from 'react'
import {depot,palette,type Point,type Plan,type Stop} from '../lib/roads'

type Props={stops:Stop[],plan:Plan|null,focus:number,adding:boolean,onAdd:(pt:Point)=>void}
export default function CityMap({stops,plan,focus,adding,onAdd}:Props){
  const el=useRef<HTMLDivElement>(null),map=useRef<L.Map|null>(null)
  const [failed,setFailed]=useState(false)
  useEffect(()=>{
    const m=L.map(el.current!,{zoomControl:false}).setView(depot,12)
    map.current=m
    L.control.zoom({position:'bottomright'}).addTo(m)
    const tiles=L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png',{
      maxZoom:19, attribution:'© <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors · OSRM'
    }).addTo(m)
    tiles.on('tileerror',()=>setFailed(true))
    const observer=new ResizeObserver(()=>m.invalidateSize())
    observer.observe(el.current!)
    return ()=>{observer.disconnect();m.remove();map.current=null}
  },[])
  useEffect(()=>{
    const m=map.current!
    if(!adding)return
    const click=(e:L.LeafletMouseEvent)=>onAdd([e.latlng.lat,e.latlng.lng])
    m.on('click',click)
    return ()=>{m.off('click',click)}
  },[adding,onAdd])
  useEffect(()=>{
    const m=map.current!,layer=L.layerGroup().addTo(m)
    plan?.lines.forEach((line,i)=>{
      const active=focus<0||i===focus
      L.polyline(line,{color:'white',weight:9,opacity:active?.92:.15}).addTo(layer)
      L.polyline(line,{color:palette[i],weight:5,opacity:active?.95:.18}).bindTooltip('Van '+(i+1)).addTo(layer)
    })
    const pins=plan?.snapped??[depot,...stops.map(s=>s.pt)]
    pins.forEach((pt,i)=>{
      const van=plan?.routes.findIndex(r=>r.includes(i))??-1
      const color=i===0?'#102138':van>=0?palette[van]:plan?'#bf3030':'#445474'
      const label=i?stops[i-1].name+' · '+stops[i-1].kg+' kg':'Central depot'
      const tip=document.createElement('span');tip.textContent=label
      const icon=L.divIcon({className:'pinwrap',iconSize:[30,30],html:'<span class="pin" style="background:'+color+'">'+(i||'D')+'</span>'})
      L.marker(pt,{icon,title:label,opacity:i&&focus>=0&&van!==focus?.5:1}).bindTooltip(tip).addTo(layer)
    })
    const bounds=L.latLngBounds(focus>=0&&plan?plan.lines[focus]:[...pins,...(plan?.lines.flat()??[])])
    m.fitBounds(bounds,{padding:[34,45],maxZoom:15})
    return ()=>{layer.remove()}
  },[stops,plan,focus])
  return <div className={'mapbox '+(adding?'placing':'')}><div ref={el} className="tiles"/>
    {failed&&<div className="warning">Some map tiles failed to load. Check connectivity and reload.</div>}</div>
}
