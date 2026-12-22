// Paired comparison: hold inputs fixed across methods. Independent validation below.
const solve=require('../lib/solver.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
const methods=['Greedy','Greedy + 2-Opt','GA','ACO','Hybrid','Rebalance']
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)
const rows=[],sizes=[50,100,150,200],mean=x=>x.reduce((a,b)=>a+b,0)/x.length
const pct=(a,p)=>a.slice().sort((a,b)=>a-b)[Math.floor((a.length-1)*p)]
const round=x=>+x.toFixed(4)
function verify(pts,a){
  let km=0
  assert(a.routes.length<=10)
  assert.deepEqual([...a.missed,...a.routes.flat()].sort((a,b)=>a-b),pts.map((_,i)=>i+1))
  for(const r of a.routes){
    let x=0,y=0,t=0,kg=0
    for(const i of r){
      const [u,v,w,start,end]=pts[i-1],d=Math.hypot(x-u,y-v)
      km+=d;kg+=w;t=Math.max(t+2*d,start)
      assert(t<=end&&kg<=110)
      x=u;y=v;t+=4
    }
    km+=Math.hypot(x,y)
  }
  assert(Math.abs(a.km-km)<1e-6)
}
for(const size of sizes)for(let i=0;i<30;i++){
  const seed=700000+size*100+i,random=rng(seed),solverSeed=93000+31*i+size
  const pts=Array.from({length:size},()=>[20*random()-10,20*random()-10,1+Math.floor(random()*8),Math.floor(random()*30),240+Math.floor(random()*180)])
  for(let j=0;j<methods.length;j++){
    const method=methods[(i+j)%methods.length],start=performance.now()
    const a=solve(pts,10,110,method,solverSeed,12),ms=performance.now()-start
    verify(pts,a)
    rows.push({size,seed,solverSeed,method,served:size-a.missed.length,km:round(a.km),ms:round(ms)})
  }
}
const summary=methods.map(method=>{
  const own=rows.filter(x=>x.method===method),ok=own.filter(x=>x.served===x.size)
  return {method,complete:ok.length,medianMs:round(pct(own.map(x=>x.ms),.5)),p95:round(pct(own.map(x=>x.ms),.95))}
})
function pair(baseline,method){
 const sample=rows.filter(r=>r.method===method&&r.served===r.size).flatMap(r=>{
   const base=rows.find(x=>x.seed===r.seed&&x.method===baseline)
   return base.served===r.size?[{size:r.size,delta:100*(1-r.km/base.km)}]:[]
 })
 assert(sample.length)
 const rand=rng(493),groups=sizes.map(size=>sample.filter(x=>x.size===size))
 const draws=Array.from({length:2000},()=>mean(groups.flatMap(g=>g.map(()=>g[Math.floor(rand()*g.length)].delta))))
 return {baseline,method,n:sample.length,mean:round(mean(sample.map(x=>x.delta))),lower:round(pct(draws,.025)),upper:round(pct(draws,.975)),wins:sample.filter(x=>x.delta>0).length,bySize:groups.map((g,i)=>({size:sizes[i],n:g.length,mean:g.length?round(mean(g.map(x=>x.delta))):null}))}
}
const pairs=[pair('Greedy','Hybrid'),pair('Greedy','Rebalance'),pair('Hybrid','Rebalance'),pair('Greedy + 2-Opt','Rebalance')]
const output={node:process.version,platform:process.platform,runs:rows.length,summary,pairs}
if(process.argv.includes('--verify')){
 const expected=JSON.parse(fs.readFileSync('public/study.json','utf8'))
 assert.deepEqual(output.pairs,expected.pairs)
 const columns=fs.readFileSync('public/trials.csv','utf8').trim().split(/\r?\n/).slice(1)
 assert.equal(columns.length,rows.length)
 rows.forEach((r,i)=>assert.equal(Object.values(r).slice(0,-1).join(','),columns[i].split(',').slice(0,-1).join(',')))
}else{
 fs.writeFileSync('public/trials.csv',[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n')
 fs.writeFileSync('public/study.json',JSON.stringify(output,null,2)+'\n')
}
console.log(JSON.stringify(output))
