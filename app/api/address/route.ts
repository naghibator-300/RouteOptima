type Feature={geometry?:{coordinates?:number[]},properties?:Record<string,string>}
export async function GET(request:Request){
 const q=new URL(request.url).searchParams.get('q')?.trim().replace(/\s+/g,' ')||''
 if(q.length<3||q.length>120)return Response.json({error:'Enter 3–120 characters.'},{status:400})
 const args=new URLSearchParams({q,bbox:'28.65,46.9,29.04,47.15',countrycode:'MD',lat:'47.024',lon:'28.835',limit:'12'})
 try{
  const response=await fetch('https://photon.komoot.io/api/?'+args,{signal:AbortSignal.timeout(9000),headers:{Accept:'application/json','User-Agent':'RouteOptima/1.0 (https://route-optima-lac.vercel.app)'}})
  if(!response.ok)throw Error()
  const {features}:{features:Feature[]}=await response.json()
  const seen=new Set<string>()
  const matches=[]
  for(const feature of features){
   const [lon,lat]=feature.geometry?.coordinates??[]
   const p=feature.properties??{}
   if(!Number.isFinite(lon)||!Number.isFinite(lat)||lat<46.9||lat>47.15||lon<28.65||lon>29.04)continue
   const street=p.street||p.name
   if(!street)continue
   const name=[street,p.housenumber].filter(Boolean).join(' ')
   const area=[...new Set([p.street&&p.name!==street?p.name:'',p.district,p.city||p.locality,p.postcode].filter(Boolean))].join(' · ')
   const id=name+'|'+(p.housenumber?[p.city,p.district].join('|'):area)
   if(seen.has(id))continue
   seen.add(id)
   matches.push({name,area,pt:[lat,lon],number:p.housenumber||''})
  }
  const number=q.match(/(?:^|\s)(\d+[a-zа-я]?(?:\/\d+)?)\s*$/iu)?.[1]
  if(number)matches.sort((a,b)=>Number(b.number.toLowerCase()===number.toLowerCase())-Number(a.number.toLowerCase()===number.toLowerCase()))
  return Response.json({matches:matches.slice(0,5)},{headers:{'Cache-Control':'public, max-age=300, s-maxage=3600'}})
 }catch{return Response.json({error:'Address search is unavailable. Retry or place a map pin.'},{status:503})}
}
