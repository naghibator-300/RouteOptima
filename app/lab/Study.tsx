'use client'
import {useState} from 'react'
import {Download} from 'lucide-react'
import data from '../../public/study.json'
export default function Study(){
 const [index,setIndex]=useState(1)
 const pair=data.pairs[index]
 return <article className="study" id="study">
 <div className="row"><h2>Benchmark results</h2><small>120 synthetic scenarios · {data.runs} runs · 10 vans</small></div>
 <div className="papers">
   <a href="/docs/RouteOptima-Abstract.pdf" download><Download size={17} aria-hidden="true"/>Research abstract <small>PDF · 2 pages</small></a>
   <a href="/docs/RouteOptima-Annex.pdf" download><Download size={17} aria-hidden="true"/>Visual annex <small>PDF · 3 pages</small></a>
   <a href="/docs/RouteOptima-Paper.pdf" download><Download size={17} aria-hidden="true"/>Full paper <small>PDF</small></a>
   <a href="/docs/RouteOptima-Plan.pdf" download><Download size={17} aria-hidden="true"/>Research plan <small>PDF</small></a>
 </div>
 <div className="studygrid"><div>
 <label>Comparison<select value={index} onChange={e=>setIndex(Number(e.target.value))}>
 {data.pairs.map((p,i)=><option value={i} key={i}>{p.method+' vs '+p.baseline}</option>)}
 </select></label>
 <strong>{pair.mean.toFixed(2)}% shorter</strong>
 <p>Mean distance reduction · 95% bootstrap interval {pair.lower.toFixed(2)}–{pair.upper.toFixed(2)}%. {pair.wins} wins in {pair.n} matched cases with all stops served.</p>
 {pair.bySize.map(g=><div key={g.size} className="studyBar"><span>{g.size} stops</span><div><i style={{width:Math.max(0,Number(g.mean)*4)+'%'}}/></div><span>{g.mean?.toFixed(2)}%</span></div>)}
 <small>Mean reduction by size · axis 0–25% · 30 layouts each</small>
 </div><div>
 <table><thead><tr><th>Method</th><th>Complete</th><th>Median ms</th><th>P95 ms</th></tr></thead>
 <tbody>{data.summary.map(r=><tr key={r.method} className={pair.method===r.method?'on':''}><td>{r.method}</td><td>{r.complete}/120</td><td>{r.medianMs.toFixed(2)}</td><td>{r.p95.toFixed(2)}</td></tr>)}</tbody></table>
 <p>Hybrid alone fell short of the 16% target. Rebalance exceeded it on these generated layouts. Actual road savings still need field testing. Each latency uses the median of three timed runs after warm-up.</p></div></div>
 <details><summary>How well does this transfer to other deliveries?</summary>
 <p>In 30 additional simulated days with ten vans available, Rebalance cut total distance by 18.09%. With all ten vans required on the same layouts, it saved 15.42%. At the modeled costs the first scenario returned −5.24% in year one.</p>
 <p>On Solomon C101, R101 and RC101, Rebalance served every customer. It was shorter than the timed OR-Tools run on C101 and longer in the other two cases. No real fleet savings have been measured.</p>
 <div className="sources"><a href="/simulated-days.csv" download>Simulated days</a><a href="/ten-active.csv" download>Ten active vans</a><a href="/economics.json" download>Cost assumptions</a></div>
 </details>
 <div className="sources"><a href="/planner.csv" download>Planner template</a><a href="/latency.csv" download>Timings</a><a href="/convergence.csv" download>Convergence</a><a href="/reference.json" download>Solomon results</a><a href="/trials.csv" download>720 trials · CSV</a><a href="/study.json" download>Summary · JSON</a><a href="https://github.com/naghibator-300/RouteOptima/blob/main/RESEARCH.md">Study & limitations</a><a href="https://github.com/naghibator-300/RouteOptima/blob/main/AI.md">AI disclosure</a><button onClick={()=>window.print()}>Print results</button></div>
 </article>
}
