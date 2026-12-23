// Coordinates are kilometres on a local plane. Time is minutes after 08:00.
function solve(points, fleet, cap, method, seed=17, rounds=12, roads, trace) {
  let random=()=>((seed=Math.imul(seed,1664525)+1013904223>>>0)/4294967296)
  const nodes=[[0,0],...points], n=nodes.length
  const d=roads?.km ?? nodes.map(([x,y])=>nodes.map(([u,v])=>Math.hypot(x-u,y-v)))
  const service=i=>nodes[i][5]??4
  const travel=(p,i)=>roads?.minutes[p][i]??2*d[p][i]
  const canReturn=(i,t)=>t+travel(i,0)<=(roads?.depotEnd??Infinity)
  const sum=route=>route.reduce((a,i,k)=>a+d[route[k-1]||0][i],0)+d[route.at(-1)||0][0]
  function feasible(route){
    let t=0, prev=0
    for(const i of route){
      t=Math.max(t+(roads?.minutes[prev][i] ?? 2*d[prev][i]),nodes[i][3])
      if(t>nodes[i][4])return false
      t+=service(i);prev=i
    }
    return canReturn(prev,t)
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
  // Nearest-feasible list for each source. The GA instead follows a priority permutation.
  const neighbors=d.map(row=>points.map((_,i)=>i+1).sort((a,b)=>row[a]-row[b]))
  function build(order,trail=null,priority=false){
    const used=new Uint8Array(n),routes=[]
    let remaining=n-1
    for(let k=0;k<fleet && remaining;k++){
      const r=[]
      let p=0,t=0,load=0
      while(remaining){
        let pick=0,total=0,top=0,count=0
        const explore=trail && random()<0.14
        for(const i of priority?order:neighbors[p]){
          if(used[i])continue
          const [, ,q,start,end]=nodes[i]
          if(load+q>cap)continue
          const arrival=t+travel(p,i),at=Math.max(start,arrival)
          if(at>end||!canReturn(i,at+service(i)))continue
          if(!trail){pick=i;break}
          // Weighted reservoir sampling on up to six feasible neighbours.
          const score=trail[p][i]*(1+8/(8+end-at))/(0.2+d[p][i]+0.25*(at-arrival))**3
          total+=score
          if(explore?random()*total<score:score>top)pick=i
          top=Math.max(score,top)
          if(++count===6)break
        }
        if(!pick)break
        t=Math.max(nodes[pick][3],t+travel(p,pick))+service(pick)
        load+=nodes[pick][2];used[pick]=1;remaining--;r.push(pick);p=pick
      }
      if(!r.length)break
      routes.push(r)
    }
    const missed=order.filter(i=>!used[i])
    return {routes,km:routes.reduce((a,r)=>a+sum(r),0),missed,order:priority?order:routes.flat().concat(missed)}
  }
  const rank=(a,b)=>a.missed.length-b.missed.length||a.km-b.km
  let ids=points.map((_,i)=>i+1)
  if(method==='Greedy')return build(ids)
  if(method==='Greedy + 2-Opt'){
    const a=build(ids)
    a.routes=a.routes.map(improve)
    a.km=a.routes.reduce((total,r)=>total+sum(r),0)
    return a
  }
  if(method==='Rebalance'){
    // Start from the unchanged hybrid. Try to recover urgent omissions before shortening trips.
    const start=solve(points,fleet,cap,'Hybrid',seed,rounds,roads)
    const trips=start.routes.map(r=>r.slice())
    const missing=start.missed.slice().sort((a,b)=>nodes[a][4]-nodes[b][4])
    const weight=r=>r.reduce((v,i)=>v+nodes[i][2],0)
    function insert(r,i,k){return [...r.slice(0,k),i,...r.slice(k)]}
    function cost(r,i,k){
      const a=r[k-1]||0,b=r[k]||0
      return d[a][i]+d[i][b]-d[a][b]
    }
    function repair(){
      for(const i of [...missing]){
        let best=Infinity,move=null
        for(let j=0;j<Math.min(fleet,trips.length+1);j++){
          const r=trips[j]||[]
          if(weight(r)+nodes[i][2]>cap)continue
          for(let k=0;k<=r.length;k++){
            const delta=cost(r,i,k)
            if(delta<best && feasible(insert(r,i,k))){best=delta;move=[j,k]}
          }
        }
        if(move){
          const [j,k]=move
          trips[j]=insert(trips[j]||[],i,k)
          missing.splice(missing.indexOf(i),1)
        }
      }
    }
    repair()
    for(let step=0;step<Math.min(n,32);step++){
      const loads=trips.map(weight)
      let gain=1e-7,move=null
      for(const [a,r] of trips.entries())for(const [pos,i] of r.entries()){
        const shortened=r.filter(x=>x!==i)
        const saving=cost(shortened,i,pos)
        if(!feasible(shortened))continue
        for(const [b,t] of trips.entries()){
          if(a===b||loads[b]+nodes[i][2]>cap)continue
          for(let k=0;k<=t.length;k++){
            const g=saving-cost(t,i,k)
            if(g>gain&&feasible(insert(t,i,k))){move=[a,shortened,b,insert(t,i,k)];gain=g}
          }
        }
      }
      if(!move)break
      const [a,r,b,t]=move
      trips[a]=improve(r);trips[b]=improve(t)
      repair()
    }
    const routes=trips.filter(r=>r.length)
    return {routes,km:routes.reduce((s,r)=>s+sum(r),0),missed:missing,order:ids}
  }
  const greedy=build(ids)
  const refine=a=>{
    const routes=a.routes.map(improve)
    return {...a,routes,km:routes.reduce((s,r)=>s+sum(r),0)}
  }
  const record=(g,a)=>trace?.(g,a.km,a.missed.length)
  if(method==='GA'){
    const index=()=>Math.floor(random()*ids.length)
    function mutate(order){
      if(order.length<2)return order
      // Bias some mutations toward rejoining nearby customers separated in the chromosome.
      if(random()<.6){
        const i=index(),j=order.indexOf(neighbors[order[i]].find(v=>v!==order[i]&&v!==order[i+1]))
        if(j>i+1){order.splice(i+1,j-i,...order.slice(i+1,j+1).reverse());return order}
      }
      const a=index(),b=Math.min(order.length-1,a+1+Math.floor(random()*10))
      if(random()<.5)order.splice(a,b-a+1,...order.slice(a,b+1).reverse())
      else order.splice(a,0,...order.splice(b,1))
      return order
    }
    function crossover(a,b){
      const l=index(),r=l+1+Math.floor(random()*(ids.length-l))
      const block=a.slice(l,r),keep=new Set(block),rest=b.filter(x=>!keep.has(x))
      rest.splice(l,0,...block)
      return mutate(rest)
    }
    // Seed from feasible tours. Keep two elites and decode offspring subject to all constraints.
    let pop=[greedy,build(ids.slice().sort((a,b)=>nodes[a][4]-nodes[b][4]),null,true)]
    while(pop.length<10)pop.push(build(mutate(greedy.order.slice()),null,true))
    pop.sort(rank);record(0,pop[0])
    for(let g=1;g<=rounds;g++){
      // Local insertion on one elite tour; feasibility includes waiting and depot return.
      const elite=pop[0],trips=elite.routes.slice()
      if(trips.length){
        const k=(g-1)%trips.length,r=trips[k]
        let bestTour=r,cost=sum(r)
        for(const x of r){
          const rest=r.filter(v=>v!==x)
          for(let pos=0;pos<=rest.length;pos++){
            const test=rest.slice();test.splice(pos,0,x)
            const v=sum(test)
            if(v<cost-1e-8&&feasible(test)){bestTour=test;cost=v}
          }
        }
        trips[k]=bestTour
        const candidate={routes:trips,km:trips.reduce((s,r)=>s+sum(r),0),missed:elite.missed,order:trips.flat().concat(elite.missed)}
        if(rank(candidate,elite)<0)pop.unshift(candidate)
      }
      const next=pop.slice(0,2),parent=()=>pop[Math.floor(random()*5)].order
      while(next.length<10)next.push(build(crossover(parent(),parent()),null,true))
      pop=next.sort(rank);record(g,pop[0])
    }
    return pop[0]
  }
  const trail=d.map(()=>new Float64Array(n).fill(1))
  const hybrid=method==='Hybrid'
  let best=hybrid?refine(greedy):greedy
  record(0,best)
  for(let g=1;g<=rounds;g++){
    const colony=Array.from({length:8},()=>build(ids,trail)).sort(rank)
    // Only refine the leading ant. Preserve the best feasible incumbent across rounds.
    const winner=hybrid?refine(colony[0]):colony[0]
    if(rank(winner,best)<0)best=winner
    for(const row of trail)for(let i=0;i<n;i++)row[i]=Math.max(.2,row[i]*.82)
    for(const a of [winner,best]){
      const deposit=.28*Math.min(2,greedy.km/Math.max(.001,a.km))/(1+a.missed.length)
      for(const r of a.routes)r.forEach((x,j)=>{
        const row=trail[r[j-1]||0]
        row[x]=Math.min(3,row[x]+deposit)
      })
    }
    record(g,best)
  }
  return best
}
if(typeof module!=='undefined')module.exports=solve
