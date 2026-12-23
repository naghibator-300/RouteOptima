"""Run from project root with Python 3.12 and ortools==9.15.6755."""
import hashlib, io, json, math, pathlib, subprocess, urllib.request, zipfile, sys
from ortools.constraint_solver import pywrapcp, routing_enums_pb2

url = "https://www.sintef.no/globalassets/project/top/vrptw/solomon/solomon-100.zip"
data = pathlib.Path(sys.argv[1]).read_bytes() if len(sys.argv)>1 else urllib.request.urlopen(url,timeout=45).read()
assert hashlib.sha256(data).hexdigest() == '8a0a72cbe6b7f8f9988ace4ebde0378ec34943acaaac47f2c408915e41887747'
archive = zipfile.ZipFile(io.BytesIO(data))
results = {}
for case in ['c101','r101','rc101']:
    lines = archive.read('In/'+case+'.txt').decode('ascii').splitlines()
    count,cap = map(int,lines[4].split())
    pts = [list(map(int,l.split()))[1:] for l in lines if len(l.split())==7 and l.split()[0].isdigit()]
    assert len(pts)==101
    # Same conservatively rounded arc costs and travel times in both engines.
    dist = [[math.ceil(math.dist(i[:2],j[:2])*1000) for j in pts] for i in pts]
    horizon = pts[0][4]*1000
    mgr = pywrapcp.RoutingIndexManager(len(pts),count,0)
    model = pywrapcp.RoutingModel(mgr)
    node = mgr.IndexToNode
    model.SetArcCostEvaluatorOfAllVehicles(model.RegisterTransitCallback(lambda a,b:dist[node(a)][node(b)]))
    model.AddDimension(model.RegisterTransitCallback(lambda a,b:dist[node(a)][node(b)]+1000*pts[node(a)][5]),horizon,horizon,True,'Time')
    model.AddDimension(model.RegisterUnaryTransitCallback(lambda a:pts[node(a)][2]),0,cap,True,'Load')
    for i,pt in enumerate(pts[1:],1):
        model.GetDimensionOrDie('Time').CumulVar(mgr.NodeToIndex(i)).SetRange(pt[3]*1000,pt[4]*1000)
    params=pywrapcp.DefaultRoutingSearchParameters()
    params.first_solution_strategy=routing_enums_pb2.FirstSolutionStrategy.PARALLEL_CHEAPEST_INSERTION
    params.local_search_metaheuristic=routing_enums_pb2.LocalSearchMetaheuristic.GUIDED_LOCAL_SEARCH
    params.time_limit.seconds=10
    sol=model.SolveWithParameters(params)
    if not sol: raise RuntimeError(case+' no reference solution')
    trips=[]
    for k in range(count):
        a=model.Start(k)
        r=[]
        while not model.IsEnd(a):
            if node(a): r.append(node(a))
            a=sol.Value(model.NextVar(a))
        if r: trips.append(r)
    script="""
    const solve=require('./lib/solver.cjs')
    const {pts,dist,cap,count,horizon}=JSON.parse(require('fs').readFileSync(0,'utf8'))
    const points=pts.slice(1).map(([x,y,q,a,b,s])=>[x,y,q,a*1000,b*1000,s*1000])
    const result={}
    for(const method of ['Greedy','GA','ACO','Hybrid','Rebalance'])
      result[method]=solve(points,count,cap,method,17,12,{km:dist,minutes:dist,depotEnd:horizon})
    console.log(JSON.stringify(result))
    """
    runs=json.loads(subprocess.check_output(['node','-e',script],input=json.dumps(dict(pts=pts,dist=dist,count=count,cap=cap,horizon=horizon)).encode()))
    runs['OR-Tools']=dict(routes=trips,missed=[],km=sol.ObjectiveValue())
    results[case]={}
    for name,run in runs.items():
        routes=run['routes']
        assert len(routes)<=count and sorted(sum(routes,[])+run['missed'])==list(range(1,101))
        cost=0
        for r in routes:
            t=p=q=0
            for i in r:
                cost+=dist[p][i]
                t=max(t+dist[p][i],1000*pts[i][3])
                q+=pts[i][2]
                assert t<=1000*pts[i][4] and q<=cap
                t+=1000*pts[i][5]
                p=i
            cost+=dist[p][0]
            assert t+dist[p][0]<=horizon
        assert cost==run['km']
        results[case][name]=dict(served=100-len(run['missed']),vehicles=len(routes),distance=cost/1000,routes=routes,missed=run['missed'])
        print(case,name,len(routes),len(run['missed']),cost/1000,flush=True)
pathlib.Path('public/reference.json').write_text(json.dumps(results)+'\n')
