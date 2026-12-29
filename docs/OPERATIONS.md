# Deployment and operations

Run **one Node process** with SQLite on a persistent local disk. Choose either [Docker Compose](#deploy-on-one-linux-host) or the [prebuilt Node archive](#prebuilt-node-release). Both need HTTPS. A fresh database has no accounts or buses. After creating the first administrator, follow the [office guide](OFFICE.md).

## Deploy on one Linux host

Install Docker Engine with Compose v2. Point the DNS name at this host, check IPv6 records if present and allow inbound TCP ports 80 and 443. Keep port 3000 private. From the source root create `.env` with `DOMAIN` set to the real hostname without a URL scheme. The proxy manages HTTPS. Use a stable Compose project name and directory to keep the same volumes.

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

## Prebuilt Node release

If you have srgec-node.tar.gz, the frontend is already compiled. Extract it in a new directory on a single always-on host with Node 24.14 or newer in the 24.x series. Set these values through the host environment before running the commands. This example assumes a managed service with a persistent volume mounted at `/data` and HTTPS terminated by the host.

```sh
export NODE_ENV=production
export HOST=0.0.0.0
export DB_PATH=/data/srgec.sqlite
npm ci --prefix backend --omit=dev
npm start
```

Use the platform-provided PORT or port 3000. Bind to 127.0.0.1 instead when the HTTPS proxy is on the same host. Configure /api/health as the health check, one replica, automatic restart and a private writable data directory. In a second terminal on the same instance with the same environment, create the office account using Bash.

```bash
read -rsp 'Office password: ' pw; echo
ACCOUNT_PASSWORD="$pw" node backend/db.js OFFICE "Transport Office" admin
unset pw
```

Use `node backend/snapshot.js backup /data/backup-YYYYMMDD.sqlite` with a new filename and copy backups off the persistent disk. For restore, stop the app and run `DB_PATH=/data/restored.sqlite node backend/snapshot.js restore /data/backup-YYYYMMDD.sqlite` before updating DB_PATH for the service. Check the recovery notes below. Docker files, source builds and automated tests are provided in the separate srgec-bus.tar.gz source release.

## Confirm a deployment

From the matching built checkout or prebuilt archive directory run `npm run check:release -- https://YOUR-DOMAIN` after starting the service. For a local server use `npm run check:release -- http://127.0.0.1:3000`. This checks health, page routing, script versions, styles and every compiled asset including the tracking map. Run it from the same release you deployed. It sends no credentials and writes no server data. A passing result covers static delivery and basic API readiness. Check a live trip separately.

## Live updates

The student app and office share `frontend/live.mjs`. After the first successful HTTP refresh, each opens a same-origin WebSocket at `/api/live`. The server sends a sync signal on connection and after successful office changes. GPS changes are grouped over 200 ms and signalled to administrators and students eligible for the affected buses. Messages carry no coordinates, names or session tokens. The normal API checks permissions on each read.

Clients merge pending refreshes and allow one refresh at a time. When connected, students reconcile every 30 seconds and office users every eight seconds. GPS expiry and seat-count deadlines run locally. A disconnected client resumes five-second polling and retries the connection with increasing delays. The server checks sessions on delivery and during 20-second heartbeats.

Keep one application process with persistent SQLite storage. Preserve the Host and Origin headers and WebSocket upgrades through the HTTPS proxy. Set its idle timeout above the heartbeat interval. After deployment, sign in and check that /api/live upgrades with HTTP 101 and a test trip moves the student marker. The connection guard of 5,000 sockets is a resource limit. Measure actual capacity on the intended host.

## Operations and arrival accuracy

Upgrade with a private backup and a single stopped application instance. Install locked dependencies and rebuild before restarting. Opening the database applies new schema steps in a transaction. The existing baseline tables still use their original initialization. Restore the backup to a new file with the previous release for rollback.

Open **Operations** in the transport office to check connections, process uptime, pending notifications, authenticator status and measured ETA error. The first valid next-stop estimate from at least 150 metres away is compared with its GPS-confirmed arrival. Unconfirmed stops are excluded. Reporting uses 30 days of predictions. Compare sample counts alongside errors and validate GPS observations against field records.

Notification jobs and reminder claims are committed together in SQLite. The single worker retries transient failures with delays, rechecks subscriptions and eligibility, and reclaims interrupted sends after 15 seconds. A provider can accept a message before the worker records success, so duplicates remain possible. Provider counters reset on restart. These counters measure provider acceptance. Phone delivery requires separate validation.

### Office sign-in

Office sessions last at most eight hours. MFA is optional until enrolled for each administrator. On the application host use a trusted private interactive terminal with the correct DB_PATH. Run `node backend/mfa.js OFFICE` or `docker compose exec app node backend/mfa.js OFFICE`, substituting the actual administrator ID. Enter the displayed key into a time-based authenticator, confirm the six-digit code, then use the next code at login. This revokes that account's sessions. Repeat on the trusted host to replace a lost authenticator. Never share terminal output. The database and backups contain MFA secrets and require access controls and encryption at rest.

## Backup and recovery

Use the following from the Compose directory on a scheduled basis and before changes. Store a second encrypted copy off the host and monitor completion, free disk space and backup age. The database contains personal information. Keep access restricted and apply the college retention policy to backups. Live location fixes expire after seven days. Trip summaries persist.

```bash
set -eu
umask 077
name="backup-$(date -u +%Y%m%dT%H%M%SZ).sqlite"
docker compose exec -T app node backend/snapshot.js backup "/data/$name"
docker compose cp "app:/data/$name" "./$name"
```

The backup command also leaves a copy on the data volume. Rotate older copies after checking the off-host backup. Never use `docker compose down -v` on this deployment.

Restore into a fresh filename on the same volume. Stop application traffic first. Replace the backup filename below with the selected file in /data. For an off-host backup, copy it into the volume with read access for the container node user first.

```sh
docker compose stop app
docker compose run --rm --no-deps -e DB_PATH=/data/restored.sqlite app node backend/snapshot.js restore /data/backup-YYYYMMDDTHHMMSSZ.sqlite
```

Set `DATABASE_FILE=restored.sqlite` in `.env` and run `docker compose up -d --wait`. Verify the health endpoint, office login and assignments. Sessions are cleared, active trips closed and GPS credentials revoked during restore. Re-pair devices. Review accounts and reset passwords changed since the backup. The original database remains available. For rollback use the matching application revision and database backup. Do not switch back to an older live database without reconciling newer writes.
