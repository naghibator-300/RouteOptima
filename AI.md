# Development and AI disclosure
RouteOptima is a student project prototype. Substantial code, product design, algorithm implementation, research scripting, documentation and debugging were generated with OpenAI ChatGPT and Codex. The available records identify the tools but do not establish exact model snapshots and settings across sessions. No inference about model versions is used. Neither the planner nor the solver calls a language model. There are no model training data or inferred customer traits.

## Prompt register
These selected project instructions are transcribed from the development conversation. The selection step also used the supplied competition rubric and school project guide. Retain the original transcript and any other prompts used by the team for attribution. Do not publish private account details.

| Prompt | Contribution |
|---|---|
| "these are the requirements, whiich iidea do you think is more suitable for this task" | Brief comparison |
| "lets do route optima" and "make the project in next js" | Project and initial algorithm implementation |
| "lets do the next phase, make the dashboard look professional and add a real interactive map of Chisinau with the routes following actual roads, cereate a folder on my desktop with the project and conect github so i can push instantly" | Mapping and delivery |
| "can you make a desing like waze app s" | Map interface |
| "when i want to imput a number it goes to 0, maake it so i can normally input a number, make the logo perfectly round, make it so i can change the location of the central depo" | Input and depot handling |
| "make it so i can search for a street address in Chisinau and add it as a stop or set it as the central depot without having to find it manually on the map, make it so that i can and remove stops via  a button" | Address lookup |
| "make it so i can remove all the stops at once with a clear all button, and save my stops so they dont disappear when i refresh the page, center the logo" | Browser storage |
| "make the arrow inside the logo on the center but put it back on the left as it was" | Header |
| "can you tell me how this solves a problem, and what grade would you give it" | Gap analysis |
| "can you make it get the maximum amount of points exclunding the orad presentation and the physical  project" | Rebalance, comparison, replay, contingency planning, database, evaluation and documentation |
| "make some dataa for this app, as a driver" | Fictional driver and parcel records, manifest view, CSV and checks |

## Verification and responsibility
Automated checks independently reconstruct capacity, time windows, distance and stop coverage. They cannot establish human review. The evidence here covers automated checks only. No student sign-off is asserted. Each teammate should trace one real example by hand, reproduce the study, audit a failing case, check sources, and record name, date, commit, expected and observed result, and changes in the team log. Only claim contributions actually completed. The decision to dispatch remains with a human operator. Routing data can be incomplete.

## Data and credits
- Synthetic study inputs are generated with documented seeds. No customer data are used. The nine planner pins are illustrative public locations.
- Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), ODbL. Map tiles follow the [tile policy](https://operations.osmfoundation.org/policies/tiles/). Address search via [Photon](https://github.com/komoot/photon) (Apache-2.0), driving via [OSRM](https://github.com/Project-OSRM/osrm-backend) (BSD-2-Clause). No real-time traffic.
- Next.js and React (MIT), Leaflet (BSD-2-Clause), Lucide (ISC and MIT), TypeScript (Apache-2.0), Supabase JS (MIT). Retain upstream notices when redistributing. Numerical methods are adaptations, not claims to invention of ant colony optimization, 2-Opt or relocation.
- Address text goes to Vercel and Photon. Pin coordinates go to OSRM. Map views request OSM tiles. Use public locations, never customer records. No API key belongs in a form, dataset or Git history. Exports can contain coordinates and names. Use a private browser profile and remove data after shared demonstrations.

- OpenAI Codex assisted with email account flows, per-owner database policies, trip replay, pickup insertion and test cases. The breakdown planner uses deterministic constraints without a generative model. Check scripts/roads.mjs for interrupted service, transfer capacity, routing outages and unserved parcels. Signed-in saves transmit plan or lab data to Supabase. Only use public or synthetic locations.

## Driver and field study update
The prompt "lets do your recomandations" referred to driver mode, a live dispatcher view and a real-world case study. OpenAI Codex helped implement the SQL access controls, polling, driver tasks, recovery based on confirmed deliveries and paired-run calculations. Verification includes rollback tests in Supabase under two temporary identities, a routing regression in scripts/roads.mjs and a synthetic comparison in scripts/browser.mjs. A human operator must verify route assignments and source records. The test inputs are synthetic and must not be cited as company results.
- Prompt "lets do the first 2, add predictive traffic and intelligent departure scheduling and make the UI look more professional on both desktop and mobile". OpenAI Codex assisted with the time-dependent simulator, departure selection, responsive UI and tests. Forecasts are deterministic traffic assumptions calibrated with optional observations. The linked traffic study supports the peak periods only. Test weekday and weekend settings, both objectives and a blocked delivery window before a demo.

## 23 December 2026 revision
The audit beginning “Critical Gaps to Fix” requested CSV input, revised GA and ant search, repeated timings, standard benchmarks, costs, documentation and defense preparation. ChatGPT/Codex generated substantial portions of all these changes, including the experiment code, diagrams, research text and bilingual rehearsal material. Prior prompts included “fix all theese kind of problems around the project” for layout testing and “scratch everything and prepare my project to be sent to the teacher” for packaging. This is a selected register. Preserve the full prompt transcript privately, including model labels if available, and redact credentials and personal data before sharing excerpts.

Node checks reconstructed windows, weight and distance. Python independently checked Solomon costs and depot returns for the JS and OR-Tools routes. Playwright checked the planner import, persistence and other flows. These tests were conducted with assistant tooling. Reviewers should reproduce the reported results, challenge assumptions and record actual disagreements, fixes and sign-off in their own words. No human replication, field savings or authorship of specific generated code is inferred from a commit.
