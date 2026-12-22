# Research log • entry 1 • 22 December 2026
Question: Can hybrid ACO with time-window-checked 2-Opt reduce mean distance by at least 16% against nearest feasible greedy routing while serving all stops? The threshold is a hypothesis from the brief. Fuel is proportional to distance under this simplified model.

## Pilot
Generated 30 synthetic layouts for each of 50, 100, 150 and 200 stops. Four methods per layout, 480 outputs. Ten vehicles of 110 kg each. Uniform square, Euclidean distances, constant 30 km/h, four minutes per delivery, no depot return deadline. Each method ranks missed stops first, distance second. The checker independently checks vehicle count, capacity, time windows, accounting for unassigned stops, and distance including depot returns.
Greedy, ACO and Hybrid served every stop on 120/120 layouts. GA completed 90/120. Hybrid averaged 5.30% less distance than greedy over 120 paired layouts (mean of per-layout percentage reductions). The target was not reached. The 15-stop UI example is separate. These are synthetic results with no measured economic or environmental benefit yet.

## Next experiment
Use independent seeds for geometry and optimizer randomness. Run multiple seeds on held-out Solomon instances and actual anonymized road travel matrices. Match time budgets and report completion rate separately. Calculate paired confidence intervals by instance. Investigate GA initialization and inter-vehicle relocation. Hybrid currently also improves its greedy seed, so include greedy plus 2-Opt to isolate the contribution of ants. Record latency distributions.
Monthly net benefit = km avoided × litres per 100 km / 100 × MDL per litre × working days minus monthly costs. Divide annual net benefit by upfront development cost for annual return, stating assumptions. Obtain actual cost data before claiming ROI.

## Team and disclosure
Proposed A: validate algorithms, reproduce pilot, document changes. Proposed B: interview a dispatcher, test UI, assess costs and literature. Enter real names and actual contributions after review. No student work is attributed by this template.
AI assistance: OpenAI ChatGPT / Codex generated the initial design, code, pilot and notes. Prompts included “lets do route optima” and “make the project in next js”. Attach the full brainstorming and selection prompts, exact model details available in the interface, changes and human validation before submission. Keep the log current.

## Reading list for student review
- Gambardella, Taillard and Agazzi, MACS-VRPTW. Compare colony objectives with the simplified implementation. https://neo.lcc.uma.es/vrp/wp-content/data/articles/MACS-VRPTW.pdf
- Potvin and Bengio, Genetic Search. Compare crossover representations. https://bengio.abracadoudou.com/publications/pdf/potvin_1996_informs.pdf
- Croes, A Method for Solving Traveling-Salesman Problems. Examine segment reversal. https://ideas.repec.org/a/inm/oropre/v6y1958i6p791-812.html
- An efficient ant colony system for Vehicle Routing Problems with Time Windows. Compare evaluation objectives. https://www.inderscience.com/info/inarticle.php?artid=42630
- Modified artificial bee colony for the vehicle routing problems with time windows. Examine external benchmarks. https://link.springer.com/article/10.1186/s40064-016-2940-8
- Benchmark data reference: https://www.sintef.no/projectweb/top/vrptw/solomon-benchmark/

## Entry 2 | 22 December 2026
AI prompt: "lets do the next phase, make the dashboard look professional and add a real interactive map of Chisinau with the routes following actual roads, cereate a folder on my desktop with the project and conect github so i can push instantly"
OpenAI ChatGPT / Codex added Leaflet, OSRM Table and Route integration and asymmetric segment reversal checks. The 480 planar runs reproduced served counts and distances. Mock service tests cover route geometry, direction-dependent costs, time totals and road service failures. No actual city savings were measured. Verify against observed routes in the field and log individual student contributions.
