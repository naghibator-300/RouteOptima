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
   <a href="/docs/RouteOptima-Abstract.pdf" download><Download size={17} aria-hidden="true"/>Research paper · Abstract <small>PDF · 2 pages</small></a>
   <a href="/docs/RouteOptima-Annex.pdf" download><Download size={17} aria-hidden="true"/>Visual annex <small>PDF · 1 page</small></a>
 </div>
 <div className="studygrid"><div>
 <label>Comparison<select value={index} onChange={e=>setIndex(Number(e.target.value))}>
 {data.pairs.map((p,i)=><option value={i} key={i}>{p.method+' vs '+p.baseline}</option>)}
 </select></label>
 <strong>{pair.mean.toFixed(2)}% shorter</strong>
 <p>Mean distance reduction · 95% bootstrap interval {pair.lower.toFixed(2)}–{pair.upper.toFixed(2)}%. {pair.wins} wins in {pair.n} matched cases with all stops served.</p>
 {pair.bySize.map(g=><div key={g.size} className="studyBar"><span>{g.size} stops</span><div><i style={{width:Math.max(0,Number(g.mean)*5)+'%'}}/></div><span>{g.mean?.toFixed(2)}%</span></div>)}
 <small>Mean reduction by size · axis 0–20% · 30 layouts each</small>
 </div><div>
 <table><thead><tr><th>Method</th><th>Complete</th><th>Median ms</th><th>P95 ms</th></tr></thead>
 <tbody>{data.summary.map(r=><tr key={r.method} className={pair.method===r.method?'on':''}><td>{r.method}</td><td>{r.complete}/120</td><td>{r.medianMs.toFixed(2)}</td><td>{r.p95.toFixed(2)}</td></tr>)}</tbody></table>
 <p>Hybrid alone fell short of the 16% target. Rebalance exceeded it on these generated layouts. Actual road savings still need field testing. Latency includes incomplete runs and varies by device.</p></div></div>
 <div className="sources"><a href="/trials.csv" download>720 trials · CSV</a><a href="/study.json" download>Summary · JSON</a><a href="https://github.com/naghibator-300/RouteOptima/blob/main/RESEARCH.md">Study & limitations</a><a href="https://github.com/naghibator-300/RouteOptima/blob/main/AI.md">AI disclosure</a><button onClick={()=>window.print()}>Print results</button></div>
 </article>
}
