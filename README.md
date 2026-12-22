# RouteOptima 0.2 | Chișinău dispatch

Use Node 22.18+ or Node 24 with npm. Run npm install, npm run dev, and open http://localhost:3000. Run npm test, npm run typecheck and npm run build before deploying. Commit package-lock.json after installation.

## Road planner at /
Click Optimize routes to request driving costs for nine sample pins. Select a van in Routes to focus its path. Choose Add stop and click the map. Open a numbered stop to change its load and time window. Settings controls vehicles, algorithm and fuel costs. Export downloads JSON. Road sessions are transient. Database history and CSV import remain in /lab for synthetic experiments.

The demo uses Leaflet and OpenStreetMap tiles. OSRM Table supplies asymmetric driving distances and durations. Route supplies step geometry and totals, visiting the depot between trips. Service windows are checked again after routing. Time is measured in minutes after 08:00, including 4 minutes per delivery and waiting. There is no live traffic. Coordinates may snap to nearby roads. Pins are illustrative, not verified delivery entrances. Colors distinguish routes. No fabricated straight road segments are drawn on service failure.

Use public demo points only. Tile requests reveal the viewed area. Optimizing sends coordinates to the configured OSRM server. For sustained use deploy your own Moldova OSRM instance, enable HTTPS and CORS and set NEXT_PUBLIC_OSRM_URL to its origin without a trailing path. Rebuild after changes. Public services may limit usage. Keep automated tests mocked. See https://project-osrm.org/docs/v5.24.0/api/ and https://operations.osmfoundation.org/policies/tiles/.

## GitHub and Vercel
The Windows setup package includes a Git bundle and a script that creates a fresh Desktop checkout without replacing existing files. Origin is https://github.com/naghibator-300/RouteOptima.git. Authenticate with Git Credential Manager when prompted. For an empty repository use git push -u origin main. If the remote contains commits inspect git fetch origin and git log --all --graph --oneline first. Do not force push. For unrelated histories publish a separate branch and reconcile with the owner before merging. Select the repository in Vercel, use Next.js and supply any environment variables before building.

## Research lab at /lab
## Storage
IndexedDB works without credentials. Optional hosted PostgreSQL setup:
1. In a new Supabase project run schema.sql once. Enable anonymous sign-ins in Auth.
2. Copy .env.example to .env.local and supply the project URL and publishable key. Add the same two variables in Vercel before deployment. Never put a service role key in client variables.
3. Restart or redeploy. Save a run and check the history after reload. Verify a different browser profile cannot see it. Each anonymous identity is tied to its session. Clearing browser data can lose access. Local records do not automatically migrate.
4. Use synthetic data in demos. Before public signups add abuse controls, retention policies and persistent accounts.

## Evidence
node scripts/check.cjs > repeat.csv regenerates the pilot on Node without dependencies. Compare served counts and distances against pilot.csv. Timings depend on hardware. Research notes are in RESEARCH.md. The solver runs synchronously so large inputs may pause the UI. The static demo predating this conversion is excluded.

