# RouteOptima | Chișinău delivery planning

[Planner](https://route-optima-lac.vercel.app/) · [Research lab](https://route-optima-lac.vercel.app/lab) · [Evidence](RESEARCH.md) · [AI disclosure](AI.md)

For dispatchers testing how to deliver a set of parcels within time and weight limits. SDGs 11, 12 and 13. Infomatrix software development prototype. All financial and tailpipe figures are model estimates.

## Competition materials

[Complete review (17 pages)](docs/RouteOptima-Review.pdf) · [A0 poster](docs/RouteOptima-A0.pdf) · [English and Romanian pitches and defense questions](docs/RouteOptima-Pitch.pdf) · [Template B laboratory logbook](docs/RouteOptima-Logbook.pdf)

The public edition omits student identities. The logbook separates automated test results from student verification. Use the named school copy for submission.

## Try it
Download the [two-page research abstract](docs/RouteOptima-Abstract.pdf) and [three-page visual annex](docs/RouteOptima-Annex.pdf).

1. Start with the nine sample pins. Reset restores them and replaces current work. Export or save before resetting.
2. Choose Optimize routes. Inspect the greedy comparison, play the simulation, drag the time slider, and open delivery times. Use the Routes tab to focus a van.
3. Save this plan before testing one fewer van. Nine sample packages total 165 kg, so two vans of 65 kg cannot carry the whole load. Compare missing deliveries. Restore the earlier plan in Settings.
4. For another scenario, search for a public address such as Ștefan cel Mare 83 and verify locality and building number. Choose a stop or depot. Pin placement is also available. Change weight and service-start windows in minutes after 08:00. The configured fleet shares capacity and consumption.
5. In Research lab, change the benchmark comparison, download the raw trials and test a new layout. Lab CSV has five columns without headers: x km east, y km north, kg, earliest and latest minutes. See [example](public/demo.csv). The road planner uses geographic coordinates, separately from these synthetic cases.

## Import a public manifest

Open Stops → Import stops from CSV. Download [planner.csv](public/planner.csv). The six required headings are name, lat, lon, kg, start, end. Give each public stop a short label. Quote fields with commas. Use decimal degrees, positive kilograms and either local HH:MM or integer minutes from 08:00 through 23:59. Up to 40 rows and 64 KB. Review the count and weight. Append or confirm replacement. A rejected file leaves existing stops untouched. Export before replacing. Optimization sends coordinates to OSRM. This input is separate from the driver export and the lab format.

## Study package

[Paper](docs/RouteOptima-Paper.pdf) · [Plan](docs/RouteOptima-Plan.pdf) · [Reproduction and cost model](RESEARCH.md). The classroom records with names are kept outside the public application. The cached road example preserves the earlier solver output for replay and does not measure the revised solver.

## Driver demo

With the default nine pins, choose **Optimize routes → Driver manifest** in Routes. Select a driver to focus the map. Play the trip or drag the time slider to see delivery status. At 08:14, Alex has finished Buiucani. Simulate a Van 1 breakdown and switch to All drivers to see which vans collect his remaining parcels. The manifest follows the simulated assignments, including restored demo plans.

| Driver | Van | Stops in order | Load |
| --- | --- | --- | --- |
| Alex Rusu | 1 | Buiucani → Alba Iulia → Centru | 56 kg |
| Irina Popa | 2 | Valea Trandafirilor → Botanica → Dacia | 54 kg |
| Mihai Lupu | 3 | Circul → Râșcani → Ciocana | 55 kg |

The [driver CSV](public/driver-demo.csv) contains the original 08:00 dispatch, before any breakdown. Times use the same minute display as the replay. Names, parcels and instructions are fictional. No driver accounts or personal records are created. The CSV is a reference sheet for drivers and uses a different format from the lab input. After updating the sample, run `node scripts/driver-demo.mjs --write` and `npm test`.

## Architecture
- Next.js App Router and TypeScript. Leaflet displays streets and playback. Photon searches through /api/address. OSRM Table supplies directed costs for all methods. OSRM Route supplies timed directions for the selected plan. /api/demo serves a dated OSRM snapshot for the unchanged nine-stop example using Rebalance, three 65 kg vans and the default depot. Adjusting inputs requests fresh directions. Live requests require network access and may be rate-limited. The lab needs no road API after loading.
- lib/solver.cjs is shared between the site and Node evaluation scripts. lib/roads.ts checks service times again after directions return. Replay interpolates distance along each leg at constant speed and pauses during waiting and service. The planner simulates positions. Fleet can use driver updates.
- Local storage keeps current stops and depot. IndexedDB RouteOptimaDispatch/plans stores named snapshots keyed by time including options, orders, directions and timings. Settings restores or deletes them. The lab uses a separate runs database. Data belong to the browser profile. Clearing site storage removes them. JSON export is a portable record. Avoid private addresses.
- Use Node 22.18+ or 24. Run npm install, npm run dev, then open http://localhost:3000. Verify with npm run typecheck, npm test, npm run study and npm run build. The main synthetic study uses Node. The separate Solomon reference requires Python and OR-Tools. For the browser checks after building, install Google Chrome and Playwright 1.56.1 locally, then run node scripts/browser.mjs. These tests isolate the UI by substituting blank map tiles and deliberately disconnecting live road services. Use the repository root and Next.js preset on Vercel. For sustained use configure NEXT_PUBLIC_OSRM_URL with a dedicated HTTPS server supporting CORS, driving, table distances and durations. Ensure tile and geocoding capacity before public rollout.

## Mid-trip breakdown

Run Optimize routes, open Routes and move the replay to 08:14. Select Van 1 and press Break down now. Check the red pickup marker, new assignments and delivery schedule, then resume Play. Save the revised plan to keep the incident. Optimize again to start fresh.

The dispatcher reports one incident per simulation. Positions follow the simulated timeline. Completed deliveries stay fixed and a healthy van finishes any service in progress. For each outstanding parcel in deadline order, the solver tests collection and delivery positions on each working route, checking capacity at pickup and service-start windows. It minimizes added time with a small penalty for late completion. Each helper collects once and spends five minutes transferring parcels. Unassigned stops require manual help. This heuristic cannot guarantee a globally optimal assignment. Fleet mode separately supports driver reports and optional location updates.

OSRM supplies travel times and road geometry. If unreachable, dashed recovery routes use approximate distance (straight line times 1.3) and, when the time matrix is unavailable, 30 km/h. Verify estimates before dispatch.

## Supabase accounts and storage

1. Apply [schema.sql](schema.sql) in a dedicated Supabase project. Enable email and password signups, set the site URL to the production origin and allow confirmation redirects there.
2. Set NEXT_PUBLIC_SUPABASE_URL and NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY locally and on Vercel, then rebuild. Never expose a service role or secret key.
3. Use Log in → Register, confirm email if required, then save a plan and a lab run. Verify both from a second browser signed into the same account. Check isolation with a different account. Row-level policies restrict reads, inserts and deletes by owner.
4. Guest records stay in IndexedDB. Current stop and depot drafts remain browser-local, keyed by identity. Switching accounts resets the workspace. Named plans and lab runs saved while signed in use Supabase and show the latest 100. Clear browser data on shared machines. Use synthetic locations for demos.


## Fleet and field trial

For a new install, apply fleet.sql once after schema.sql. Log in, optimize and start live dispatch. The dispatch start replaces the simulated 08:00 departure for live delivery windows. Only one dispatch per owner runs at a time. Each dispatched van has a single-use private code valid for 24 hours. Give it only to the intended driver. Drivers sign in, choose Fleet → Driver, paste the code and confirm deliveries in order. Each account can join one van per dispatch. If a code is compromised, end the dispatch.

Keep Fleet open and online on the dispatcher's device. Every five seconds the page checks for changes. GPS is optional and sent once per Share position tap. Without it the last confirmed task or depot represents that van. End dispatch removes live data. Use public locations, test accounts and consent for location sharing. Maps, routing and external directions involve third parties.

For a two-device test, join two different vans with separate accounts. Complete one stop on the first device. Share a position in Chișinău while stationary and report a breakdown. The open dispatcher page uses confirmed counts and elapsed minutes, checks capacity and deadlines, and inserts a pickup task for each helper. Revision checks protect concurrent deliveries. Review estimates, unconnected vans and unassigned stops before relying on the plan. Only one breakdown is supported. Test a second tap on an already completed task and confirm it cannot advance the next one.

For a field study, record the usual order and an optimized order with matching stops, service conditions, fleet and comparable loads. Record depot-to-depot odometer readings and fuel logs on both dates. Enter totals in Fleet → Field study, note traffic or other differences, and export each pair. Repeat with reversed trial order where possible and report increases as well as decreases. Keep original source records privately. Fuel cost comparisons use one common price. CO₂ is estimated from fuel consumption. No measured company savings are claimed by this repository.
## Time-dependent scheduling

After optimizing, open Routes → Traffic forecast. Choose a Chișinău date and departure range. The planner evaluates a single fleet departure every 15 minutes without changing assignment or stop order. Each leg consumes baseline OSRM travel minutes at a speed that changes every half hour. The solver keeps service durations and absolute delivery windows fixed relative to 08:00, adds waiting when early and rejects options that miss any assigned service-start deadline. Unassigned stops stay unassigned. Pick the lowest sum of van minutes or the earliest final return. Equal scores favor earlier departure.

The [Chișinău street-count study, pages 93–94](https://ibn.idsi.md/sites/default/files/imag_file/culegere_coperta_Dediu_DOI.pdf#page=94) informs weekday peak bands of 07:30–09:00 and 17:30–19:00. This model uses assumptions for delay, initially 40% at peak, half that in adjacent half hours and one fifth of peak between the morning and evening shoulders. Weekend 10:00–17:00 uses one quarter of peak. Other periods have no default penalty. The daily profile repeats overnight. The model has no live traffic, incident or holiday feed and does not distinguish individual streets.

Under Forecast assumptions, enter comparable observed driving minutes excluding waiting and service, plus OSRM reference minutes. Each hour blends two prior estimates with observed actual/reference ratios from the same hour and weekday/weekend group. The last 200 observations stay in the current browser by identity. Applied plans store the resulting factors and original timing for reproducibility and reset. The example weekday comparison in scripts/roads.mjs uses no observations. Validate with held-out trips before making accuracy claims.

Apply the departure to update the replay, manifest, timing and saved/exported plan. Start dispatch manually on the selected day. Launch checks current Chișinău time against the same windows and forecast. Reset to 08:00 restores the original baseline. Reoptimizing generates a fresh baseline.

