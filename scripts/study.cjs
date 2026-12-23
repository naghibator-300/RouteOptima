// Paired comparison: hold inputs fixed across methods. Independent validation below.
const solve=require('../lib/solver.cjs'),fs=require('node:fs'),assert=require('node:assert/strict')
const methods=['Greedy','Greedy + 2-Opt','GA','ACO','Hybrid','Rebalance']
const rng=seed=>()=>((seed=(Math.imul(1664525,seed)+1013904223)>>>0)/2**32)
const checking=process.argv.includes("--verify"),times=[],history=[]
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
  const call=(m,trace)=>solve(pts,10,110,m,solverSeed,12,undefined,trace)
  if(!checking&&i===0)for(let warm=0;warm<5;warm++)for(const m of methods)call(m)
  const results=new Map()
  for(let rep=0;rep<(checking?1:3);rep++)for(let j=0;j<methods.length;j++){
    const method=methods[(i+j+rep)%methods.length],start=performance.now()
    const a=call(method),ms=performance.now()-start
    verify(pts,a)
    if(!results.has(method))results.set(method,{a,samples:[]})
    const item=results.get(method)
    assert.deepEqual(item.a,a)
    item.samples.push(ms)
    times.push([size,seed,method,rep+1,round(ms)])
  }
  for(const [method,{a,samples}] of results){
    rows.push({size,seed,solverSeed,method,served:size-a.missed.length,km:round(a.km),ms:round(pct(samples,.5))})
    if(['ACO','GA','Hybrid'].includes(method)){
      const trace=[]
      const again=call(method,(g,d,missed)=>trace.push([size,seed,method,g,round(d),missed]))
      assert.deepEqual(again,a);assert.equal(trace.length,13)
      assert.equal(trace.at(-1)[4],round(a.km))
      history.push(...trace)
    }
  }
}
const csv=(header,records)=>[header,...records.map(row=>row.join(','))].join('\n')+'\n'
const evolution=csv('size,seed,method,round,km,missed',history)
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
const pairs=[pair('Greedy','Hybrid'),pair('Greedy','Rebalance'),pair('Hybrid','Rebalance'),pair('Greedy + 2-Opt','Rebalance'),pair('Greedy','GA'),pair('Greedy','ACO'),pair('Greedy + 2-Opt','Hybrid')]
const scaling=sizes.flatMap(size=>methods.map(method=>{
 const sample=rows.filter(x=>x.size===size&&x.method===method).map(x=>x.ms)
 return {size,method,medianMs:round(pct(sample,.5)),p95:round(pct(sample,.95))}
}))
const output={scaling,cpu:require('node:os').cpus()[0].model,warmupsPerSize:5,repetitions:3,node:process.version,platform:process.platform,runs:rows.length,summary,pairs}
if(process.argv.includes('--verify')){
 assert.equal(evolution,fs.readFileSync('public/convergence.csv','utf8'))
 const expected=JSON.parse(fs.readFileSync('public/study.json','utf8'))
 assert.deepEqual(output.pairs,expected.pairs)
 const columns=fs.readFileSync('public/trials.csv','utf8').trim().split(/\r?\n/).slice(1)
 assert.equal(columns.length,rows.length)
 rows.forEach((r,i)=>assert.equal(Object.values(r).slice(0,-1).join(','),columns[i].split(',').slice(0,-1).join(',')))
}else{
 fs.writeFileSync('public/convergence.csv',evolution)
 fs.writeFileSync('public/latency.csv',csv('size,seed,method,repeat,ms',times))
 fs.writeFileSync('public/trials.csv',[Object.keys(rows[0]),...rows.map(Object.values)].map(r=>r.join(',')).join('\n')+'\n')
 fs.writeFileSync('public/study.json',JSON.stringify(output,null,2)+'\n')
}
console.log(JSON.stringify(output))
