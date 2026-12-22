const solve=require('../lib/solver.cjs'),assert=require('node:assert/strict')
let runs=0
console.log('size,seed,method,served,km,ms')
for(let size of [50,100,150,200])for(let seed=1;seed<=30;seed++){
 let s=seed,rand=()=>((s=Math.imul(1664525,s)+1013904223>>>0)/4294967296)
 let pts=Array.from({length:size},()=>[rand()*20-10,rand()*20-10,1+Math.floor(rand()*8),Math.floor(rand()*30),240+Math.floor(rand()*180)])
 for(let m of ['Greedy','GA','ACO','Hybrid']){
  let start=performance.now(),a=solve(pts,10,110,m,seed),ms=performance.now()-start
  let seen=[...a.missed,...a.routes.flat()].sort((a,b)=>a-b)
  assert.deepEqual(seen,pts.map((_,i)=>i+1))
  assert(a.routes.length<=10)
  let km=0
  for(let route of a.routes){
    let x=0,y=0,t=0,q=0
    for(let i of route){
      let [u,v,w,min,max]=pts[i-1],dist=Math.hypot(x-u,y-v)
      t=Math.max(min,t+dist*2);assert(t<=max);t+=4
      km+=dist;q+=w;assert(q<=110);x=u;y=v
    }
    km+=Math.hypot(x,y)
  }
  assert(Math.abs(a.km-km)<1e-7)
  console.log([size,seed,m,size-a.missed.length,km.toFixed(4),ms.toFixed(3)].join(','))
  runs++
 }
}
console.error(runs+' runs checked')

