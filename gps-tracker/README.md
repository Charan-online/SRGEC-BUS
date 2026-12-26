# SRGEC vehicle GPS protocol

Use HTTPS. Each bus needs its own bearer token. An authenticated administrator can issue one by posting {"id":"B1"} to /api/admin/device. Save the returned token in the vehicle's secure storage. Reissuing it invalidates the old token and closes any active trip. To disable the device, post {"id":"B1","revoke":true}. Never embed these credentials in the student app.

Send all requests as POST with Content-Type: application/json and Authorization: Bearer <token>.

1. POST /api/gps/start with {} when the trip starts. Save the numeric trip and started values returned. Repeating this request resumes an existing active trip. Only one trip per bus can be open.
2. Send a fresh fix every five seconds to /api/gps/location. Use UTC Unix milliseconds for at, decimal degrees for lat and lng, and kilometres per hour for speed. Synchronize the device clock before starting. Example shape with illustrative values only

    {"trip":12,"at":1798254000000,"lat":16.35,"lng":81.04,"speed":28.5}

3. POST /api/gps/end with {"trip":12} when the journey finishes. Both successful updates and successful trip closure return HTTP 204.

Discard buffered positions after reconnecting. Send the latest fresh fix. HTTP 400 indicates invalid telemetry, including impossible jumps, a speed outside 0–160 km/h or an unacceptable timestamp. HTTP 401 requires new device credentials. For 409 check trip identity and timestamp order. Never send an old reading under a new trip ID. For 429 slow down. Back off on network failures or server errors.

The server suppresses live coordinates after 45 seconds without a fresh fix. It records stop arrivals within 80 metres. ETA estimates use straight segments between remaining stops and current speed. They exclude traffic, road curvature and waiting time. No estimate is returned below 5 km/h. Validate these assumptions on each actual route before rollout.

Raw fixes expire after seven days at the next hourly cleanup. Trip summaries and stop definitions persist. Apply a separate retention policy to backups.


After six hours without a GPS fix, the server closes the abandoned trip on the next device request or hourly cleanup. Start a new trip after a 409 caused by inactivity. End each trip explicitly even if the device will be powered down. Only observed stops count toward arrivals. If a signal gap spans a stop, it is shown as unconfirmed after the next observed stop.

## Foreground vehicle phone

Use a dedicated vehicle phone with a secure connection. While parked, open /tracker/ and enter the 64-character token shown once by the office. Verify the bus ID before choosing Start sharing. Verification sends POST /api/gps/identify and does not collect coordinates. If a trip is open, resume only for the same journey. Permit precise location and wait for Location delivered. The tracker discards positions captured before the trip, duplicates, fixes older than 15 seconds and readings with accuracy worse than 80 metres. When the device supplies no speed, send JSON null. The app hides estimates until speed is available.

The page keeps its token in memory. Keep the page visible, the screen awake and power connected. Phone operating systems may suspend background tabs. This is for supervised foreground use. End the trip with Stop sharing and end trip and wait for confirmation. Closing the browser alone cannot guarantee the server received the end request. If disconnected, retry or ask the office to close the trip. The office can rotate the device credential if a phone is lost.
