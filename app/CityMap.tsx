'use client'
import L from 'leaflet'
import {useEffect,useRef,useState} from 'react'
import {depot,palette,type Point,type Plan,type Stop} from '../lib/roads'

type Props={elapsed:number,base:Point,center:number,stops:Stop[],plan:Plan|null,focus:number,adding:boolean,onAdd:(pt:Point)=>void}
export default function CityMap({elapsed,base,center,stops,plan,focus,adding,onAdd}:Props){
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
  const moving=useRef<L.Marker[]>([])
  useEffect(()=>{
    if(!plan)return
    const m=map.current!
    moving.current=plan.lines.map((line,i)=>L.marker(line[0],{
      interactive:false,zIndexOffset:1000,keyboard:false,
      icon:L.divIcon({className:'vanIcon',iconSize:[32,24],html:'<span style="background:'+palette[i]+'">V'+(i+1)+'</span>'})
    }).addTo(m))
    return ()=>{moving.current.forEach(marker=>marker.remove());moving.current=[]}
  },[plan])
  useEffect(()=>{
    if(!plan)return
    moving.current.forEach((marker,i)=>{
      const leg=plan.timeline[i].find(l=>elapsed<l.end)
      marker.setOpacity(!leg||elapsed===0?0:focus<0||focus===i?1:0.25)
      if(!leg)return
      const line=plan.lines[i]
      const duration=leg.arrival-leg.depart
      const fraction=duration>0?Math.min(1,(elapsed-leg.depart)/duration):1
      let length=0
      const dist=(a:Point,b:Point)=>Math.hypot(a[0]-b[0],(a[1]-b[1])*0.682)
      for(let k=leg.from;k<leg.to;k++)length+=dist(line[k],line[k+1])
      let left=length*fraction
      for(let k=leg.from;k<leg.to;k++){
        const a=line[k],b=line[k+1],d=dist(a,b)
        if(d&&left<d){
          marker.setLatLng([a[0]+(b[0]-a[0])*left/d,a[1]+(b[1]-a[1])*left/d])
          return
        }
        left-=d
      }
      marker.setLatLng(line[leg.to])
    })
  },[elapsed,plan,focus])
  return <div className={'mapbox '+(adding?'placing':'')}><div ref={el} className="tiles"/>
    {failed&&<div className="warning">Some map tiles failed to load. Check connectivity and reload.</div>}</div>
}
