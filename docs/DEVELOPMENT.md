# Development and verification

## Run from source

Install Node 24.14 or newer in the 24.x series. From the repository root run the following commands.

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

On Windows browser tests default to installed Chrome. Set `BROWSER_CHANNEL=chromium` to use the Playwright installation. The browser suite runs against isolated accounts with stubbed map tiles and writes screenshots to the system temporary folder.

Open http://127.0.0.1:3000 locally. A new database starts empty. For temporary accounts and a simulated bus, use `npm run demo` in place of `npm start`.

For persistent local data, create an account in another terminal with `ACCOUNT_PASSWORD` set only for the command `node backend/db.js OFFICE "Transport Office" admin`. Use the same working directory and `DB_PATH` for server and CLI. Production requires `NODE_ENV=production`, an absolute `DB_PATH` on persistent disk and HTTPS at the proxy. Node 24 may print an experimental SQLite warning. Rebuild after frontend changes. Tests use isolated databases and temporary localhost ports.

The CI workflow builds both UIs, runs the Node tests and checks the container stack over local TLS. A successful local Node run alone does not verify the container or real-device performance.

## Engineering checks

Use `npm run format:check`, `npm run lint`, `npm run build`, then `npm run test:coverage`. The coverage gate applies to code loaded by the Node tests, with minimums of 80 percent lines and 70 percent branches. Browser workflows are checked separately. Run `npm run test:rush` for a local load sample and `npm run test:browser` for Chrome.

## Capacity check

Run `npm run test:rush` on the intended class of host before launch. The test uses an isolated local SQLite file, 1,000 synthetic sessions, 100 WebSocket subscribers, 25 vehicles, 500 targeted announcements, three rounds of 50 concurrent fleet readers, 75 location updates and 20 simultaneous sign-ins. It verifies account boundaries and prints request status and latency. It does not simulate cellular latency, proxy overhead or the real campus distribution of arrivals.

The login service allows four active password comparisons and 32 waiting requests. Waiting requests time out after seven seconds. A busy server replies with HTTP 503 and a Retry-After header. Repeated failed attempts on one account are limited separately. Monitor 429 and 503 rates and sign-in latency during rollout.

## Local HTTPS check

With a trusted Caddy 2 executable installed, set `CADDY_BIN` to its full path and run `npm run test:browser` after building. The test runs Caddy on a temporary loopback port using deployment/Caddyfile with a local upstream. It disables certificate installation and redirects, uses a private local issuer and lets only the test browser and test client accept its certificate. It checks secure cookie attributes, HSTS and navigation through the proxy. This does not verify public DNS, certificate issuance, Docker networking or a physical tracker.

## Release archive

From the repository root with Node and tar available, run `npm run release`. Run `npm run test:release` to extract the prebuilt package in a temporary directory, install production dependencies, initialize an isolated office account and verify the browser workflow. Set `CADDY_BIN` for HTTPS testing.

| Archive | Use |
| --- | --- |
| `dist/srgec-bus.tar.gz` | Source, lockfiles, tests, deployment files and example environment for Docker Compose or a source build |
| `dist/srgec-node.tar.gz` | Compiled frontends and Node backend for a host with Node 24.14 or later in the 24.x series |

Transfer the chosen archive and its `.sha256` companion to the host. Verify the checksum before extracting into an empty directory. Supply the actual `.env` separately. Keep the project name stable across Docker Compose updates.

See [deployment and recovery](OPERATIONS.md) for both deployment methods.
