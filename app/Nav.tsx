import {FlaskConical, Map, Truck} from 'lucide-react'
import Account from './Account'
export default function Nav({lab=false,fleet=false}:{lab?:boolean,fleet?:boolean}){
 return <div className="navline">
  <div className="wordmark"><i><svg aria-hidden="true" viewBox="0 0 24 24" width="23" height="23"><path d="M21 3 13 21 11 13 3 11Z" fill="white" stroke="white" strokeWidth="2" strokeLinejoin="round"/></svg></i>RouteOptima</div>
  <div className="switcher">
   <a href="/" aria-current={!lab&&!fleet?'page':undefined}><Map size={17}/>Planner</a>
   <a href="/fleet" aria-current={fleet?'page':undefined}><Truck size={17}/>Fleet</a>
   <a href="/lab" aria-current={lab?'page':undefined}><FlaskConical size={17}/><span>Lab</span></a>
  </div>
  <Account/>
 </div>
}
