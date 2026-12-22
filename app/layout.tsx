import {Session} from './Account'
import 'leaflet/dist/leaflet.css'
import './globals.css'
import './dispatch.css'
export const metadata = {title:'RouteOptima | Route planner',description:'Compare fleet routing algorithms with delivery deadlines.'}
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body><Session>{children}</Session></body></html>
}

