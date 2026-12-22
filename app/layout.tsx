import 'leaflet/dist/leaflet.css'
import './dispatch.css'
import './globals.css'
export const metadata = {title:'RouteOptima | Dispatch lab',description:'Compare fleet routing algorithms with delivery deadlines.'}
export default function Layout({children}:{children:React.ReactNode}){
  return <html lang="en"><body>{children}</body></html>
}

