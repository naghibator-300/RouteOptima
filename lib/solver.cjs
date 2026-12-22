// Coordinates are kilometres on a local plane. Time is minutes after 08:00.
function solve(points, fleet, cap, method, seed=17, rounds=12, roads) {
  let random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const nodes=[[0,0],...points], n=nodes.length
  const d=roads?.km ?? nodes.map(([x,y])=>nodes.map(([u,v])=>Math.hypot(x-u,y-v)))
  const trail=d.map(row=>row.map(()=>1))
  const sum=route=>route.reduce((a,i,k)=>a+d[route[k-1]||0][i],0)+d[route.at(-1)||0][0]
  function feasible(route){
    let t=0, prev=0
    for(const i of route){
      t=Math.max(t+(roads?.minutes[prev][i] ?? 2*d[prev][i]),nodes[i][3])
      if(t>nodes[i][4])return false
      t+=4;prev=i
    }
    return true
  }
  function improve(r){
    for(let a=0;a<r.length-1;a++)for(let b=a+1;b<r.length;b++){
      let l=r[a-1]||0,x=r[a],y=r[b],h=r[b+1]||0
      if(roads || d[l][x]+d[y][h]>d[l][y]+d[x][h]+1e-8){
        let test=r.slice();test.splice(a,b-a+1,...r.slice(a,b+1).reverse())
        if((!roads || sum(test)+1e-8<sum(r)) && feasible(test))r=test
      }
    }
    return r
  }
  function build(order,ants=false){
    let left=new Set(order),routes=[]
    for(let k=0;k<fleet && left.size;k++){
      let r=[],p=0,t=0,load=0
      while(left.size){
        let options=[],total=0
        for(let i of left){
          let [, ,q,start,end]=nodes[i],at=Math.max(start,t+(roads?.minutes[p][i] ?? 2*d[p][i]))
          if(load+q>cap||at>end)continue
          total+=ants?trail[p][i]/(0.2+d[p][i])**2:1
          options.push({i,at,total})
          if(!ants && method==='GA')break
        }
        if(!options.length)break
        let draw=random()*total
        let pick=ants?options.find(o=>o.total>=draw):options.reduce((a,b)=>d[p][a.i]<=d[p][b.i]?a:b)
        p=pick.i;left.delete(p);r.push(p);load+=nodes[p][2];t=pick.at+4
      }
      if(!r.length)break
      routes.push(method==='Hybrid'?improve(r):r)
    }
    return {routes,km:routes.reduce((a,r)=>a+sum(r),0),missed:[...left],order}
  }
  const rank=(a,b)=>a.missed.length-b.missed.length||a.km-b.km
  let ids=points.map((_,i)=>i+1)
  if(method==='Greedy')return build(ids)
  if(method==='GA'){
    const mutate=o=>{
      let a=Math.floor(random()*o.length),b=Math.floor(random()*o.length)
      ;[o[a],o[b]]=[o[b],o[a]];return o
    }
    let pop=Array.from({length:10},()=>build(ids.reduce(a=>mutate(a),ids.slice())))
    for(let g=0;g<rounds;g++){
      pop.sort(rank);let next=pop.slice(0,2)
      const parent=()=>pop[Math.floor(random()*5)].order
      while(next.length<10){
        let head=parent().slice(0,Math.floor(random()*ids.length))
        next.push(build(mutate(head.concat(parent().filter(x=>!head.includes(x))))))
      }
      pop=next
    }
    return pop.sort(rank)[0]
  }
  let best=build(ids)
  for(let g=0;g<rounds;g++){
    let winner=Array.from({length:8},()=>build(ids,true)).sort(rank)[0]
    if(rank(winner,best)<0)best=winner
    for(let row of trail)for(let i=0;i<n;i++)row[i]*=.8
    for(let r of winner.routes)r.forEach((x,i)=>trail[r[i-1]||0][x]+=1)
  }
  return best
}
if(typeof module!=='undefined')module.exports=solve

