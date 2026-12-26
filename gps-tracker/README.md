# SRGEC vehicle GPS protocol

Use HTTPS. Each bus needs its own bearer token. An authenticated administrator can issue one by posting {"id":"B1"} to /api/admin/device. Save the returned token in the vehicle's secure storage. Reissuing it invalidates the old token and closes any active trip. To disable the device, post {"id":"B1","revoke":true}. Never embed these credentials in the student app.

Send all requests as POST with Content-Type: application/json and Authorization: Bearer <token>.

1. POST /api/gps/start with {} when the trip starts. Save the numeric trip and started values returned. Repeating this request resumes an existing active trip. Only one trip per bus can be open.
2. Send a fresh fix every five seconds to /api/gps/location. Use UTC Unix milliseconds for at, decimal degrees for lat and lng, and kilometres per hour for speed. Synchronize the device clock before starting. Example shape with illustrative values only

    {"trip":12,"at":1798254000000,"lat":16.35,"lng":81.04,"speed":28.5}

3. POST /api/gps/end with {"trip":12} when the journey finishes. Both successful updates and successful trip closure return HTTP 204.

Discard buffered positions after reconnecting. Send the latest fresh fix. HTTP 400 indicates invalid telemetry, including impossible jumps, a speed outside 0–160 km/h or an unacceptable timestamp. HTTP 401 requires new device credentials. For 409 check trip identity and timestamp order. Never send an old reading under a new trip ID. For 429 slow down. Back off on network failures or server errors.

The server suppresses live coordinates after 45 seconds without a fresh fix. Two consecutive fixes within 80 metres of the next scheduled stop, at most 20 seconds apart and at least 15 metres closer than competing stops, confirm arrival. Missed or overlapping stops can stall automatic progress. Check route coordinates before dispatch. After verifying a missed stop with the driver, choose Mark unconfirmed in Fleet to advance one stop without recording an arrival. ETAs use the median of at least three matching historical segment times from the last twelve completed journeys, scaled by remaining straight-line distance. Otherwise the tracker uses mean reported speed over the last minute when at least 5 km/h. No live traffic feed is used.

Raw fixes expire after seven days at the next hourly cleanup. Trip summaries and stop definitions persist. Apply a separate retention policy to backups.


After 30 minutes without a fix, the next device request or minute cleanup closes the trip. Set TRIP_IDLE_MINUTES from 5 to 360 and restart to change this. Admins see a signal loss alert after 45 seconds on the next successful dashboard poll. After automatic closure, start a new trip explicitly.

## Foreground vehicle phone

Use a dedicated vehicle phone with a secure connection. While parked, open /tracker/ and enter the 64-character token shown once by the office. Verify the bus ID before choosing Start sharing. Verification sends POST /api/gps/identify and does not collect coordinates. If a trip is open, resume only for the same journey. Permit precise location and wait for Location delivered. The tracker discards positions captured before the trip, duplicates, fixes older than 15 seconds and readings with accuracy worse than 80 metres. When the device supplies no speed, send JSON null. The phone retries a failed upload while the fix is at most 15 seconds old.

The page keeps its token in memory. Keep the page visible, the screen awake and power connected. Phone operating systems may suspend background tabs. This is for supervised foreground use. End the trip with Stop sharing and end trip and wait for confirmation. Closing the browser alone cannot guarantee the server received the end request. If disconnected, retry or ask the office to close the trip. The office can rotate the device credential if a phone is lost.

## Dedicated Linux background tracker

Use a dedicated Linux vehicle computer with systemd, Node 24 at /usr/bin/node, a synchronized clock and a GPS receiver served by gpsd on localhost port 2947. The service runs independently of a browser. It does not enable background tracking in a phone browser.

1. Copy background.cjs to /opt/srgec/background.cjs and srgec-bus.service to /etc/systemd/system/ on the vehicle. Keep both files root-owned. Use LF line endings.
2. Create /etc/srgec-bus.env readable only by root (0600). Put BUS_URL=https://your-host, BUS_ID=B1 and BUS_TOKEN=your-issued-token on separate lines, substituting actual values. Never commit this file.
3. Run systemctl daemon-reload. Confirm the assigned vehicle and check for any previous open journey in Fleet. Close unrelated trips first. Do not use the phone and service simultaneously.
4. While parked, run systemctl start srgec-bus. Check journalctl -u srgec-bus and confirm the correct live marker in Fleet. The service starts or resumes the assigned trip, samples the latest position every five seconds and reconnects to gpsd. Offline it keeps only the newest fix in memory for up to 15 seconds.
5. Run systemctl stop srgec-bus at destination. Check that Fleet shows Idle. If the network is unavailable, have the office end the trip. Revocation and trip closure stop uploads. Start each new journey manually.

Before rollout, test on the actual bus with the browser closed, interrupted mobile data, receiver loss and a controlled shutdown. Compare arrival estimates against measured times and inspect close stops on both legs.
