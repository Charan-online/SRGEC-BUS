# SRGEC BUS

Students can compare buses approaching their pickup stop, follow a journey and receive arrival reminders. Vehicle GPS devices send location updates automatically. Transport staff manage service changes and review which arrivals the tracker confirmed.

## Repository guide

| Directory | Contents |
| --- | --- |
| `backend/` | HTTP API, WebSocket server, SQLite migrations and backend tests |
| `frontend/` | Student app, transport office and shared refresh logic |
| [gps-tracker](gps-tracker/README.md) | Vehicle hardware setup and GPS protocol |
| `deployment/` | Caddy configuration and release packaging |
| `tests/` | Browser, load, restart and release checks |
| [docs/reports](docs/reports/) | Project reports and engineering reviews |

## Try the local demo

From a source checkout with Node 24.14 or newer in the 24.x series, run these commands once to install and build.

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend/student-app
npm ci --prefix frontend/admin-dashboard
npm run build
```

Run `npm run demo` after building. For the prebuilt Node archive, install backend dependencies only. Use a development shell with NODE_ENV unset. The demo listens on a random loopback port, prints a temporary password and uses an in-memory database independent of DB_PATH. Keep the terminal open.

1. Open the printed URL as **STUDENT**. Watch B12 approach Library. The simulated bus sends a position every four seconds and repeats the route in about six minutes.
2. Open the same URL in a separate private browser session as **OFFICE**. Check Fleet and publish a test alert. Verify it appears for the student.
3. In Trips, run the report. Expand the ended trip and inspect Library. Two of three stops have GPS evidence. Export the stop CSV to inspect the timestamps.
4. Stop with Ctrl+C. Restart to reset the data and password, including after manually ending the simulated trip. Use synthetic data only.

## How it works

| Component | Responsibility |
| --- | --- |
| Vehicle GPS device | Sends authenticated locations to the [GPS API](gps-tracker/README.md). |
| Node and SQLite | Validate readings, preserve trip stop order, estimate arrival times and apply route assignments. |
| Student app | Ranks eligible pickups and drops stale positions from the map. |
| Transport office | Refreshes fleet status and requests records for the active tab. Fleet needs only a student count from the records API. |

One Node 24 process serves the student application at /, the transport office at /admin/ and JSON APIs at /api/. SQLite requires a writable local disk and one application instance. The browser follows authenticated change signals and falls back to five-second polling. A device must implement the [GPS protocol](gps-tracker/README.md). No accounts or vehicles are created by default.

## Operations and arrival accuracy

Upgrade with a private backup and a single stopped application instance. Install locked dependencies and rebuild before restarting. Opening the database applies new schema steps in a transaction. The existing baseline tables still use their original initialization. Restore the backup to a new file with the previous release for rollback.

Open **Operations** in the transport office to check connections, process uptime, pending notifications, authenticator status and measured ETA error. The first valid next-stop estimate from at least 150 metres away is compared with its GPS-confirmed arrival. Unconfirmed stops are excluded. Reporting uses 30 days of predictions. Compare sample counts alongside errors and validate GPS observations against field records.

Notification jobs and reminder claims are committed together in SQLite. The single worker retries transient failures with delays, rechecks subscriptions and eligibility, and reclaims interrupted sends after 15 seconds. A provider can accept a message before the worker records success, so duplicates remain possible. Provider counters reset on restart. This measures provider acceptance, not phone delivery.

### Office sign-in

Office sessions last at most eight hours. MFA is optional until enrolled for each administrator. On the application host use a trusted private interactive terminal with the correct DB_PATH. Run `node backend/mfa.js OFFICE` or `docker compose exec app node backend/mfa.js OFFICE`, substituting the actual administrator ID. Enter the displayed key into a time-based authenticator, confirm the six-digit code, then use the next code at login. This revokes that account's sessions. Repeat on the trusted host to replace a lost authenticator. Never share terminal output. The database and backups contain MFA secrets and require access controls and encryption at rest.

### Engineering checks

Use `npm run format:check`, `npm run lint`, `npm run build`, then `npm run test:coverage`. The coverage gate applies to code loaded by the Node tests, with minimums of 80 percent lines and 70 percent branches. Browser workflows are checked separately. Run `npm run test:rush` for a local load sample and `npm run test:browser` for Chrome.

## Phase 7 live updates

The student app and office share `frontend/live.mjs`. After the first successful HTTP refresh, each opens a same-origin WebSocket at `/api/live`. The server sends a sync signal on connection and after successful office changes. GPS changes are grouped over 200 ms and signalled to administrators and students eligible for the affected buses. Messages carry no coordinates, names or session tokens. The normal API checks permissions on each read.

Clients merge pending refreshes and allow one refresh at a time. When connected, students reconcile every 30 seconds and office users every eight seconds. GPS expiry and seat-count deadlines run locally. A disconnected client resumes five-second polling and retries the connection with increasing delays. The server checks sessions on delivery and during 20-second heartbeats.

Keep one application process with persistent SQLite storage. Preserve the Host and Origin headers and WebSocket upgrades through the HTTPS proxy. Set its idle timeout above the heartbeat interval. After deployment, sign in and check that /api/live upgrades with HTTP 101 and a test trip moves the student marker. The connection guard of 5,000 sockets is a resource limit, not a tested capacity.

## Confirm a deployment

From the prebuilt archive directory run `npm run check:release -- https://YOUR-DOMAIN` after starting the service. For a local server use `npm run check:release -- http://127.0.0.1:3000`. This checks health, page routing, script versions, styles and every compiled asset including the tracking map. Run it from the same release you deployed. It sends no credentials and writes no server data. A passing result covers static delivery and basic API readiness. Check a live trip separately.

## Prebuilt Node release

If you have srgec-node.tar.gz, the frontend is already compiled. Extract it in a new directory on a single always-on host with Node 24.14 or newer in the 24.x series. Set these values through the host environment before running the commands. Example for a managed service with a persistent volume mounted at /data and HTTPS terminated by the host

```sh
export NODE_ENV=production
export HOST=0.0.0.0
export DB_PATH=/data/srgec.sqlite
npm ci --prefix backend --omit=dev
npm start
```

Use the platform-provided PORT or port 3000. Bind to 127.0.0.1 instead when the HTTPS proxy is on the same host. Configure /api/health as the health check, one replica, automatic restart and a private writable data directory. In a second terminal on the same instance with the same environment, create the office account using Bash

```bash
read -rsp 'Office password: ' pw; echo
ACCOUNT_PASSWORD="$pw" node backend/db.js OFFICE "Transport Office" admin
unset pw
```

Use node backend/snapshot.js backup /data/backup-YYYYMMDD.sqlite with a new filename and copy backups off the persistent disk. For restore, stop the app and run DB_PATH=/data/restored.sqlite node backend/snapshot.js restore /data/backup-YYYYMMDD.sqlite before updating DB_PATH for the service. Check the recovery notes below. Docker files, source builds and automated tests are provided in the separate srgec-bus.tar.gz source release.

## Deploy on one Linux host

Install Docker Engine with Compose v2. Point the DNS name at this host, check IPv6 records if present and allow inbound TCP ports 80 and 443. Keep port 3000 private. From this directory create .env with DOMAIN set to the real hostname without a URL scheme. The proxy manages HTTPS. Use a stable Compose project name and directory to keep the same volumes.

```sh
docker compose config --quiet
docker compose up -d --build --wait
docker compose ps
docker compose logs --tail 50 app proxy
```

Create the first administrator from a private Bash terminal. Use a unique password of at least 12 characters and at most 72 UTF-8 bytes. The command passes it through standard input.

```bash
read -rsp 'Office password: ' pw; echo
printf '%s' "$pw" | docker compose exec -T app sh -c 'ACCOUNT_PASSWORD="$(cat)" node backend/db.js OFFICE "Transport Office" admin'
unset pw
```

Check https://YOUR-DOMAIN/api/health returns {"ok":1}. Sign in at the site root. Register buses and ordered stops, create students and assign boarding stops. Issue each device a token using Pair GPS. Store the token securely when shown. Verify login as a separate student, trip start, a fresh reading, stale signal, trip end and an announcement before rollout. Test the actual device and mobile network on each route. Confirm map tile usage is suitable for the expected traffic. Estimates are approximate.

## Backup and recovery

Use the following from the Compose directory on a scheduled basis and before changes. Store a second encrypted copy off the host and monitor completion, free disk space and backup age. The database contains personal information. Keep access restricted and apply the college retention policy to backups. Live location fixes expire after seven days. Trip summaries persist.

```bash
set -eu
umask 077
name="backup-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
docker compose exec -T app node backend/snapshot.js backup "/data/$name"
docker compose cp "app:/data/$name" "./$name"
```

The command also leaves a copy on the data volume. Rotate older copies after checking the off-host backup. Never use docker compose down -v on this deployment.

Restore into a fresh filename on the same volume. Stop application traffic first. Replace the backup filename below with the selected file in /data. For an off-host backup, copy it into the volume with read access for the container node user first.

```sh
docker compose stop app
docker compose run --rm --no-deps -e DB_PATH=/data/restored.sqlite app node backend/snapshot.js restore /data/backup-YYYYMMDDTHHMMSSZ.sqlite
```

Set DATABASE_FILE=restored.sqlite in .env and run docker compose up -d --wait. Verify the health endpoint, office login and assignments. Sessions are cleared, active trips closed and GPS credentials revoked during restore. Re-pair devices. Review accounts and reset passwords changed since the backup. The original database remains available. For rollback use the matching application revision and database backup. Do not switch back to an older live database without reconciling newer writes.

## Native development and verification

Install Node 24. From the repository root run

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend/student-app
npm ci --prefix frontend/admin-dashboard
npm run lint
npm run build
npm test
npx playwright install chromium
npm run test:browser
npm start
```

On Windows browser tests default to installed Chrome. Set BROWSER_CHANNEL=chromium to use the Playwright installation. The browser suite runs against isolated accounts with stubbed map tiles and writes screenshots to the system temporary folder.

Use http://127.0.0.1:3000 locally. Create an account with ACCOUNT_PASSWORD in the environment for the command node backend/db.js OFFICE "Transport Office" admin. Use the same working directory and DB_PATH for server and CLI. Production requires NODE_ENV=production, an absolute DB_PATH on persistent disk and HTTPS at the proxy. Node 24 may print an experimental SQLite warning. Rebuild after frontend changes. Tests use isolated databases and temporary localhost ports.

The CI workflow builds both UIs, runs the Node tests and checks the container stack over local TLS. A successful local Node run alone does not verify the container or real-device performance.

## Capacity check

Run npm run test:rush on the intended class of host before launch. The test uses an isolated local SQLite file, 1,000 synthetic sessions, 100 WebSocket subscribers, 25 vehicles, 500 targeted announcements, three rounds of 50 concurrent fleet readers, 75 location updates and 20 simultaneous sign-ins. It verifies account boundaries and prints request status and latency. It does not simulate cellular latency, proxy overhead or the real campus distribution of arrivals.

The login service allows four active password comparisons and 32 waiting requests. Waiting requests time out after seven seconds. A busy server replies with HTTP 503 and a Retry-After header. Repeated failed attempts on one account are limited separately. Monitor 429 and 503 rates and sign-in latency during rollout.

## Local HTTPS check

With a trusted Caddy 2 executable installed, set CADDY_BIN to its full path and run npm run test:browser after building. The test runs Caddy on a temporary loopback port using deployment/Caddyfile with a local upstream. It disables certificate installation and redirects, uses a private local issuer and lets only the test browser and test client accept its certificate. It checks secure cookie attributes, HSTS and navigation through the proxy. This does not verify public DNS, certificate issuance, Docker networking or a physical tracker.

## Release archive

From the repository root with Node and tar available, run npm run release. Run npm run test:release to extract the prebuilt package in a temporary directory, install production dependencies, initialize an isolated office account and verify the browser workflow. Set CADDY_BIN for HTTPS testing. Transfer dist/srgec-bus.tar.gz and its .sha256 companion to the host. Verify the checksum before extracting into an empty directory. Keep the project name stable across Docker Compose updates. The archive includes current source changes, lockfiles, tests, deployment files and the example environment. Supply the actual .env separately.

## Vehicle GPS

Configure a [dedicated tracker](gps-tracker/README.md#dedicated-linux-background-tracker) with the token issued in Fleet. Drivers do not need an account.

## Register students

Open **Students → Add Student** to enter an ID, name and boarding stop. Choose a route if several routes serve that stop. **Save & Add Another** keeps the form open for the next student.

For a class list, open **Students → Bulk Import**. Download a template or paste rows with headers. Use the first sheet of an XLSX file or a CSV with up to 1,000 students and a file size up to 2 MB. Format IDs as text to preserve leading zeros. The headers are Student ID, Student Name and Boarding Stop. Route and Password are optional. Existing CSV files with id,name,password and optional route,stop still work.

Review any flagged rows. Edit a stop or apply one stop to selected rows, then choose **Review changes**. **Import Valid Students** saves groups of up to 50. Existing IDs are skipped. If interrupted, recheck the remaining rows or upload the original file again. Confirm any uncertain results in **Search Student**.

Choose **Download Student Credentials** before leaving Students. This private Excel file contains initial passwords for confirmed registrations in the current session. Distribute each password individually. Use **Clear session** when finished. If a password is lost, reset it in **Search Student**.

## Manage account access

Use **Profile > Change password** to replace an office-issued password. This signs out every session for that account. Administrators can reach their own profile from Tracking map. For a student leaving the service, choose **Students > Search Student**, find the student by name or ID and choose **Suspend access**. This revokes sessions and releases all assigned seats. The suspended account remains searchable. Reset the password before restoring access if credentials may have been disclosed. Restoring access leaves assignments empty until the office explicitly adds them.

## Phase 5 trip review

In the transport office, open Trips and run a report for up to 1,000 trip starts. Dates include both selected days in IST. Expand a trip for the original stop order and GPS timestamps. Coverage divides confirmed stops by all scheduled stops across ended trips, including early closures. Active trips are excluded. The unconfirmed filter narrows the list and both UTC CSV downloads while the totals retain the whole date and bus selection. Missing GPS evidence alone cannot establish a missed pickup. Run the report again to refresh it.

[Phase 5 report](docs/reports/SRGEC-BUS-Phase-5.pdf)
