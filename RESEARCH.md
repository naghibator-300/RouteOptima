# Can moving deliveries between vans reduce total distance?
**RouteOptima • Research abstract and experimental record • 22 December 2026**

## Question and result
The original hypothesis was a mean reduction of at least 16% in round-trip distance versus nearest feasible greedy routing using ACO with 2-Opt. The pilot and the new study both fell short. The follow-up question was whether moving individual jobs across van boundaries after Hybrid could improve the result. Rebalance reduced distance by 17.51% on average against Greedy across 120 new synthetic layouts, with every stop served. The evidence supports further testing of this extension on real journeys. It does not establish real savings in Chișinău or global optimality.

## Matched comparisons
| Method vs baseline | Mean percentage reduction | 95% bootstrap interval | Shorter in |
|---|---:|---:|---:|
| Hybrid vs Greedy | 5.42 | 4.89 to 5.93 | 120/120 |
| Rebalance vs Greedy | 17.51 | 16.58 to 18.45 | 120/120 |
| Rebalance vs Hybrid | 12.73 | 11.84 to 13.65 | 118/120 |
| Rebalance vs Greedy + 2-Opt | 13.52 | 12.54 to 14.54 | 118/120 |

Mean reductions vs Greedy by size:

| Stops | Hybrid | Rebalance |
|---:|---:|---:|
| 50 | 8.83% | 17.63% |
| 100 | 4.79% | 18.52% |
| 150 | 4.07% | 17.24% |
| 200 | 3.98% | 16.64% |

GA completed 90 of 120 layouts. All five other methods completed all layouts. Completion is reported independently. A short incomplete route cannot win a savings comparison.

## Reproduction and methods
Run **node scripts/study.cjs --verify** from the repository root. The script checks all 720 rows apart from device-dependent timings, and recomputes the paired summary. Run without --verify in a separate checkout to regenerate [trials](public/trials.csv) and [statistics](public/study.json). Windows, Node v24.24.0. Earlier results remain in [pilot.csv](pilot.csv).

Each layout uses 10 vans with 110 kg capacity each. Positions are uniform over a 20 km square centered on a single depot. Loads are integers 1–8 kg. Earliest starts are 0–29 minutes, latest starts 240–419 minutes. Vehicles travel 30 km/h and spend four minutes per stop. Waiting is allowed and returns count toward distance. No return deadline. Seeds are 700000 + 100 × size + i for layouts and 93000 + 31 × i + size for solver randomization, i = 0 to 29. Method order rotates. One solver seed per layout. Every output is independently checked for capacity, fleet count, time windows, coverage, duplication and round-trip distance.

1. Greedy visits the nearest feasible customer. A second control applies one 2-Opt sweep to these routes.
2. GA decodes permutations into feasible trips, using a population of ten, two elites, prefix crossover and random swaps. ACO constructs eight candidates per iteration using trail strength and inverse squared offset distance. The winner reinforces arcs after 20% evaporation. Each runs 12 rounds in the study.
3. Hybrid additionally reverses improving segments within a trip after feasibility checks. ACO and Hybrid keep a feasible greedy seed as a candidate.
4. Rebalance starts at Hybrid. It tries to insert missed deliveries by deadline, then tests moving one stop at a time to another van. For each move it compares the cost of reconnecting the source neighbours with the cost of breaking a destination edge. It takes the largest feasible distance gain, applies 2-Opt to changed trips and retries omissions. Stop after 32 moves, the node count, or no improvement. Coverage comes before distance. These heuristics are established techniques. The student project evaluates this particular combination.
5. Distance is the sum of all driven legs. Reduction for each complete pair is 100 × (baseline − candidate) / baseline. Report the arithmetic mean, not a pooled ratio. Resample the paired reductions 2,000 times with replacement within each size group, seed 493. The interval uses empirical 2.5th and 97.5th percentiles. Results describe this generator. Timings include solver execution only. Iteration counts do not imply equal CPU budgets.

## Chișinău road case • 22 December 2026
The [fixed example](public/sample-roads.json) is a captured OSRM road-network calculation for nine illustrative pins and three vans of 65 kg each. Both plans served all nine stops. Greedy totalled 50.0162 km and Rebalance 43.9597 km, a 12.11% reduction (6.0565 km). At 9 L/100 km and 24 MDL/L this corresponds to about 0.545 L, 13.08 MDL and 1.47 kg diesel tailpipe CO₂ per hypothetical run. Removing one van before departure left stops 4 and 5 unassigned in the matrix simulation. The entire manifest weighs 165 kg versus 130 kg of remaining capacity. This single example is outside the synthetic study. No vehicle was driven and no cash savings were verified. Routing data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL 1.0 via OSRM.

## Economic interpretation
For a baseline of 100 km and a hypothetical 90 km alternative, 9 L/100 km and 24 MDL/L imply savings of 0.9 L and 21.60 MDL per run. Repeating this 240 times yields 5,184 MDL gross. At 100 MDL monthly cost and 3,000 MDL setup, first-year ROI is (5184 − 1200 − 3000) / 3000 = **32.8%**. These inputs are examples. No customer savings or commercial price comparisons have been observed. Planner inputs are editable. Tailpipe kg CO₂ = litres × (10.180 diesel or 8.887 gasoline) / 3.785411784. [EPA factor source](https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle). Fuel, cost and emissions are proportional estimates from distance, not independent observations.

## Limits and validation plan
Wide windows, uniform points, constant speeds, homogeneous vehicles and a simple baseline favour some approaches. The planner uses 18 iterations and OSRM road costs instead of the lab's 12 and Euclidean distances. Road comparisons use the same table for both methods. Directions, timed replay and trip totals use returned legs. Replanning after losing a van assumes no departures. No parcel transfers or live traffic are modelled.

Next: test clustered layouts, narrow deadlines, repeated solver seeds per layout, an equal-time comparison and independently sourced instances. Pilot with a consenting dispatcher. Record all eligible days including failures. Freeze the manifest and constraints at dispatch. Compare actual odometer and fuel records with the existing plan and a matched, fully completed alternative. Distinguish estimated savings from observed outcomes. Record dispatcher minutes, cost of the existing method, implementation cost, software fees, and reasons for rejected stops. Keep customer addresses out of the repository. [Field log template](public/field-log.csv).

## Development history and sources

### Research log • entry 1 • 22 December 2026
Question: Can hybrid ACO with time-window-checked 2-Opt reduce mean distance by at least 16% against nearest feasible greedy routing while serving all stops? The threshold is a hypothesis from the brief. Fuel is proportional to distance under this simplified model.

## Pilot
Generated 30 synthetic layouts for each of 50, 100, 150 and 200 stops. Four methods per layout, 480 outputs. Ten vehicles of 110 kg each. Uniform square, Euclidean distances, constant 30 km/h, four minutes per delivery, no depot return deadline. Each method ranks missed stops first, distance second. The checker independently checks vehicle count, capacity, time windows, accounting for unassigned stops, and distance including depot returns.
Greedy, ACO and Hybrid served every stop on 120/120 layouts. GA completed 90/120. Hybrid averaged 5.30% less distance than greedy over 120 paired layouts (mean of per-layout percentage reductions). The target was not reached. The 15-stop UI example is separate. These are synthetic results with no measured economic or environmental benefit yet.

### Earlier proposed next experiment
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
