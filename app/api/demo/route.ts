import {route,sample} from '../../../lib/roads'
export const revalidate=86400
export const dynamic='force-static'
export async function GET(){
 try{
  const plan=await route(sample,3,65,'Rebalance',AbortSignal.timeout(20000))
  return Response.json({plan,generated:new Date().toISOString()})
 }catch{
  return Response.json({error:'Demo road data unavailable.'},{status:503})
 }
}
