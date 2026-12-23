# Delivery routing under payload and service windows

[Paper](docs/RouteOptima-Paper.pdf) · [Visual annex](docs/RouteOptima-Annex.pdf) · [Plan](docs/RouteOptima-Plan.pdf)

## Reproduction
Use Node 24.24.0 on Linux for the recorded environment. Install with npm install. Run npm test and npm run study. The latter regenerates deterministic outcomes in memory, compares pairs, trial inputs, coverage, distances, convergence and both economic scenarios. Timings vary. To replace the timing artifacts in a separate checkout run node scripts/study.cjs. Run node scripts/economics.cjs to regenerate economic records. The study uses only synthetic stops. Do not upload customer locations to public endpoints.

| Against Greedy | Mean reduction | Paired 95% interval | Wins out of 120 |
|---|---:|---:|---:|
| GA with elite insertion | 4.41% | 4.01–4.87% | 120 |
| ACO | 8.90% | 7.98–9.81% | 117 |
| Hybrid | 13.25% | 12.31–14.20% | 120 |
| Rebalance | 19.61% | 18.59–20.66% | 120 |

Each of 30 layouts per size uses seed 700000 + 100 × size + i, with i from 0 to 29. Solver seed is 93000 + 31 × i + size. A seeded LCG draws x and y uniformly from −10 to 10 km, weights 1–8 kg, release 0–29 min and deadlines 240–419 min. Each leg takes two minutes/km, each job four minutes. Ten 110 kg vehicles start and finish at the origin. No synthetic return deadline. The ratio is computed within each complete pair, then averaged. Resample pairs within size 2,000 times with seed 493. These are exploratory estimates on reused layouts. Hybrid beat Greedy + 2-Opt on 115/120 layouts, including 88/90 at 100 or more stops. Both include a Greedy + 2-Opt incumbent, so ties are expected. See public/trials.csv, study.json and convergence.csv. The old pilot.csv is historical only. The archived source for the baseline audit is commit 9a160c6.

Five untimed calls per method per size precede three rotated repeats on each layout. public/latency.csv contains all 2,160 stopwatch values. Each trials.csv row uses their median. Study summaries use the lower order statistic at floor((n−1)p). Convergence is recorded separately, including initialization. End-to-end latency includes setup within solve and excludes verification, UI and network requests. A single interactive Lab call is a different measurement.

## Solomon stress test
Install Python 3.12 and ortools==9.15.6755. Run the following commands from the project root.

```sh
curl -fL https://www.sintef.no/globalassets/project/top/vrptw/solomon/solomon-100.zip -o solomon.zip
python scripts/reference.py solomon.zip
```

The script checks the archive digest and writes public/reference.json. All methods get the original capacity, service, waiting, depot deadline and 25-vehicle limit. Distances and travel times use ceiling to 0.001 units. The reference uses parallel cheapest insertion and guided local search for ten seconds per case. Its results can change with hardware. JS uses seed 17 and 12 rounds. This compares feasible costs at different effort levels. It is not a speed comparison or proof of optimality. Published SINTEF rankings minimize vehicles first and use different rounding. Greedy missed 21 and 6 customers on R101 and RC101. Never give it distance credit for skipping jobs.

## Economic model
Thirty additional seeds 880001–880030 give 200 stops per day. Rebalance uses the same layout as Greedy and solver seed = day seed + 100. Sum distances before dividing. public/simulated-days.csv records 10 vans available and 8–9 used. public/ten-active.csv fixes all packages at 5 kg with 105 kg capacity, forcing ten active vans. It reuses coordinates and windows. public/field-log.csv is for observations only.

| Year one in USD | RouteOptima | OptimoRoute Lite |
|---|---:|---:|
| Vercel Pro, one seat | 240 | included in service |
| Supabase Pro, one project | 300 | included in service |
| OSRM host proxy, 8 GiB | 576 | included in service |
| Maintenance allowance, 4 h/month × 15 | 720 | no extra allowance |
| Setup allowance, 20 h × 15 | 300 | no extra allowance |
| Ten licenses at 35.10 per driver monthly | 0 | 4,212 |
| Total | 2,136 | 4,212 |

This compares subscription and operating budgets only. It assumes equivalent administrative work outside these items. No commercial route performance was measured. Vendor list prices are planning inputs. VM sizing, hours, local labor, 18 MDL/USD, 240 days/year, 24 MDL/L and 9 L/100 km are assumptions, not invoices. Development, tax, overages, paid tiles, geocoding, backup and training are excluded. Additional costs worsen ROI. EPA diesel conversion uses 10.180 kg per US gallon divided by 3.785411784. The 30-day difference of 2,108.40 km implies 189.76 L, 4,554.14 MDL and 510.30 kg tailpipe CO2. Annual gross 36,433.10 MDL less 38,448 MDL TCO yields −2,014.90 MDL, or −5.24% of TCO. Break-even requires 254 equivalent days. No measured fuel reduction is claimed.

[Solomon archive](https://www.sintef.no/projectweb/top/vrptw/100-customers/) · [OR-Tools](https://developers.google.com/optimization/routing/vrptw) · [EPA](https://www.epa.gov/greenvehicles/greenhouse-gas-emissions-typical-passenger-vehicle) · [Vercel](https://vercel.com/pricing) · [Supabase](https://supabase.com/pricing) · [DigitalOcean](https://www.digitalocean.com/pricing/droplets) · [OptimoRoute](https://optimoroute.com/pricing/)
