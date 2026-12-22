import {FlaskConical, Map, Navigation, MapPin} from 'lucide-react'
export default function Nav({lab=false}:{lab?:boolean}){
 return <div className="navline">
  <div className="wordmark"><i><Navigation size={23} fill="white"/></i>RouteOptima</div>
  <div className="switcher">
   <a href="/" aria-current={!lab?'page':undefined}><Map size={17}/>Planner</a>
   <a href="/lab" aria-current={lab?'page':undefined}><FlaskConical size={17}/>Research lab</a>
  </div>
  <div className="local"><MapPin size={17}/>Chișinău, MD</div>
 </div>
}
