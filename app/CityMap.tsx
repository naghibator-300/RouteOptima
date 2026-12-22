'use client'
import L from 'leaflet'
import {useEffect,useRef,useState} from 'react'
import {depot,palette,type Point,type Plan,type Stop} from '../lib/roads'

type Props={base:Point,center:number,stops:Stop[],plan:Plan|null,focus:number,adding:boolean,onAdd:(pt:Point)=>void}
export default function CityMap({base,center,stops,plan,focus,adding,onAdd}:Props){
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
      L.polyline(line,{color:'white',weight:11,opacity:active?.92:.15}).addTo(layer)
      L.polyline(line,{color:palette[i],weight:7,opacity:active?.95:.18}).bindTooltip('Van '+(i+1)).addTo(layer)
    })
    const pins=plan?.snapped??[base,...stops.map(s=>s.pt)]
    pins.forEach((pt,i)=>{
      const van=plan?.routes.findIndex(r=>r.includes(i))??-1
      const color=i===0?'#6c42db':van>=0?palette[van]:plan?'#bf3030':'#133b53'
      const label=i?stops[i-1].name+' · '+stops[i-1].kg+' kg':'Central depot'
      const tip=document.createElement('span');tip.textContent=label
      const icon=L.divIcon({className:'pinwrap',iconSize:[34,34],html:'<span class="pin" style="background:'+color+'">'+(i||'D')+'</span>'})
      L.marker(pt,{icon,title:label,opacity:i&&focus>=0&&van!==focus?.5:1}).bindTooltip(tip).addTo(layer)
    })
    const bounds=L.latLngBounds(focus>=0&&plan?plan.lines[focus]:[...pins,...(plan?.lines.flat()??[])])
    const fit=()=>m.fitBounds(bounds,{paddingTopLeft:[m.getSize().x>820?433:25,65],paddingBottomRight:[50,35],maxZoom:15,animate:false})
    fit()
    m.on('resize',fit)
    return ()=>{m.off('resize',fit);layer.remove()}
  },[stops,plan,focus,center,base])
  return <div className={'mapbox '+(adding?'placing':'')}><div ref={el} className="tiles"/>
    {failed&&<div className="warning">Some map tiles failed to load. Check connectivity and reload.</div>}</div>
}
