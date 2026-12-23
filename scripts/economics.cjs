// Independent synthetic days, same generator as study.cjs, disjoint seeds.
const fs=require('node:fs'),assert=require('node:assert/strict'),solve=require('../lib/solver.cjs')
const records=[],full=[]
for(let day=1;day<=30;day++){
 const seed=880000+day
 let state=seed
 const random=()=>((state=(Math.imul(1664525,state)+1013904223)>>>0)/2**32)
 const stops=Array.from({length:200},()=>[20*random()-10,20*random()-10,1+Math.floor(random()*8),Math.floor(random()*30),240+Math.floor(random()*180)])
 // Full-utilization stress case. 200 x 5 kg requires all ten 105 kg vehicles.
 const uniform=stops.map(([x,y,q,start,end])=>[x,y,5,start,end])
 const [g2,r2]=['Greedy','Rebalance'].map(method=>solve(uniform,10,105,method,seed+100,12))
 full.push(['simulation',day,seed,10,200,105,5,+g2.km.toFixed(6),+r2.km.toFixed(6)])
 const [g,r]=['Greedy','Rebalance'].map(method=>solve(stops,10,110,method,seed+100,12))
 for(const a of [g,r,g2,r2]){
   const stress=a===g2||a===r2
   if(stress)assert.equal(a.routes.length,10)
   assert(a.routes.length<=10)
   assert.deepEqual(a.routes.flat().sort((a,b)=>a-b),stops.map((_,i)=>i+1))
   let km=0
   for(const route of a.routes){
     let x=0,y=0,t=0,q=0
     for(const i of route){
       const [u,v,w,start,end]=(stress?uniform:stops)[i-1],d=Math.hypot(x-u,y-v)
       t=Math.max(start,t+2*d);q+=w;km+=d
       assert(q<=(stress?105:110)&&t<=end);t+=4;x=u;y=v
     }
     km+=Math.hypot(x,y)
   }
   assert(Math.abs(km-a.km)<1e-6)
 }
 const saved=g.km-r.km,litres=saved*.09
 records.push(['simulation',day,seed,10,200,g.routes.length,r.routes.length,g.km,r.km,saved,litres,litres*24,litres*10.18/3.785411784].map(x=>typeof x==='number'?+x.toFixed(6):x))
}
const sum=i=>records.reduce((s,row)=>s+row[i],0)
const monthlyUSD=20+25+48+4*15,setupUSD=20*15,fx=18,days=240
const gross=sum(11)*days/records.length,tco=(12*monthlyUSD+setupUSD)*fx
const output={
 'ten-active.csv':['source,day,seed,active,stops,capacity_kg,each_kg,greedy_km,rebalance_km',...full.map(r=>r.join(','))].join('\n')+'\n',
 'simulated-days.csv':['source,day,seed,available,stops,greedy_vans,rebalance_vans,greedy_km,rebalance_km,saved_km,saved_l,saved_mdl,saved_kg_co2',...records.map(r=>r.join(','))].join('\n')+'\n',
 'economics.json':JSON.stringify({source:'simulation',baseline:sum(7),planned:sum(8),km:sum(9),percent:100*sum(9)/sum(7),litres:sum(10),mdl:sum(11),co2:sum(12),monthlyUSD,setupUSD,fx,days,gross,tco,net:gross-tco,roi:100*(gross-tco)/tco,breakEvenDays:tco/(sum(11)/30)},null,2)+'\n'
}
for(const [file,content] of Object.entries(output)){
 if(process.argv.includes('--verify'))assert.equal(fs.readFileSync('public/'+file,'utf8'),content)
 else fs.writeFileSync('public/'+file,content)
}
