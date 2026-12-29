# SRGEC BusTrack

A campus bus tracker that helps students decide which bus to board and lets the transport office check which stops a vehicle reached. Students see approaching pickups, estimated arrival times and the age of the latest GPS reading. Staff manage routes, import student lists, pair trackers and publish alerts.

[Run the demo](#run-the-demo) · [Screen gallery](docs/bustrack/README.md) · [Engineering checks](docs/DEVELOPMENT.md) · [Deploy and recover](docs/OPERATIONS.md)

![Student dashboard showing an assigned bus, estimated arrival and tracking controls with sample data](docs/bustrack/desktop-home.png)

**Scope.** The authenticated student and office apps share a backend. The separate **Explore student demo** preview uses fictional data. Passes, fees, receipts and complaints are previews only. Faculty use rider accounts. The app does not process payments.

## Run the demo

Use **Node.js 24.14 or later within 24.x** and npm. From the repository root, with `NODE_ENV` unset, run the following commands.

```sh
npm ci
npm ci --prefix backend
npm ci --prefix frontend/student-app
npm ci --prefix frontend/admin-dashboard
npm run build
npm run demo
```

The [simulator](backend/demo.js) runs the real API with an in-memory database, simulated GPS and no external push delivery. It prints a local URL and a temporary password for two accounts. Keep the terminal open.

1. Sign in as **STUDENT**. Track B12 approaching Library. The vehicle sends a position every four seconds and repeats the route in about six minutes.
2. Open the same URL in a private browser window. Sign in as **OFFICE**, publish an alert and check that it appears in the student window.
3. In **Trips**, run the report and expand the ended trip. Two of three stops have GPS evidence. Export the stop CSV and check which timestamp is missing.

Use synthetic data only. Press Ctrl+C to stop. Restart the demo to reset the password and trip data, including after manually ending the simulated trip.

## How a location reaches a student

1. A paired [vehicle tracker](gps-tracker/README.md) submits a timestamped location. The [fleet API](backend/fleet.js) validates the device and active trip and records the reading in SQLite.
2. The [arrival estimator](backend/eta.js) uses recent speed and trip history. The [WebSocket server](backend/live.js) signals eligible clients to refresh. The signal carries no coordinates or student names.
3. The [student app](frontend/student-app/src/) fetches its assigned routes, [ranks pickups](frontend/student-app/src/context/boarding.js) and hides stale positions. Both apps [fall back to polling](frontend/live.mjs) when disconnected.
4. The [office dashboard](frontend/admin-dashboard/src/) shows service health, arrival errors and stop coverage. A missing GPS observation alone cannot establish a missed pickup.

## Verification and deployment

The [CI workflow](.github/workflows/check.yml) runs formatting, lint, builds, coverage, browser and release checks, then exercises Docker Compose over local HTTPS. See the [development guide](docs/DEVELOPMENT.md) for local commands and the [engineering reports](docs/reports/README.md) for historical results.

| Check | What it exercises |
| --- | --- |
| [Fleet tests](backend/fleet.test.js) | Assignment boundaries, GPS validation, trip lifecycle and device revocation |
| [Browser tests](tests/browser.mjs) | Mobile and desktop layouts, office workflows, tracking, offline routes and sign-out |
| [Load test](tests/rush.mjs) | 3,000 fleet reads, 75 GPS updates, 20 sign-ins and 100 WebSocket subscribers using synthetic data |

**Deployment boundary.** Run one Node process with a persistent local SQLite volume behind HTTPS. Before rollout, verify a backup restore, test real trackers on each route and measure load on the target host. Local tests cannot establish campus network performance or phone notification delivery.

[Office guide](docs/OFFICE.md) · [Operations and backups](docs/OPERATIONS.md) · [Contributing](CONTRIBUTING.md) · [Report a security issue](SECURITY.md)
