# SRGEC BusTrack

Run **npm start** from a built checkout. On the login screen choose **Explore student demo**, then **Track Bus**. Use the role selector to preview faculty and office views. Sample trips, pass details, fees, receipts and complaints are fictional. The preview never creates accounts or processes payments.

## Screen gallery

| Screen | Phone | Desktop |
| --- | --- | --- |
| login | [Mobile](mobile-login.png) | [Desktop](desktop-login.png) |
| home | [Mobile](mobile-home.png) | [Desktop](desktop-home.png) |
| track | [Mobile](mobile-track.png) | [Desktop](desktop-track.png) |
| route | [Mobile](mobile-route.png) | [Desktop](desktop-route.png) |
| pass | [Mobile](mobile-pass.png) | [Desktop](desktop-pass.png) |
| fees | [Mobile](mobile-fees.png) | [Desktop](desktop-fees.png) |
| complaints | [Mobile](mobile-complaints.png) | [Desktop](desktop-complaints.png) |
| profile | [Mobile](mobile-profile.png) | [Desktop](desktop-profile.png) |
| office | [Mobile](mobile-office.png) | [Desktop](desktop-office.png) |
| dark | [Mobile](mobile-dark.png) | [Desktop](desktop-dark.png) |

## Component library

Reuse [Brand, Theme, Language, Contact and Status](../../frontend/student-app/src/Kit.jsx) with the [layout, palette and component styles](../../frontend/student-app/src/design.css). Use the existing UI components for [buttons](../../frontend/student-app/src/components/UI/Button/Button.jsx) and [inputs](../../frontend/student-app/src/components/UI/Input/Input.jsx). Keep status labels visible in both themes. The mobile bar switches to a sidebar above 850 CSS pixels. The transport office uses [office styles](../../frontend/admin-dashboard/src/office.css) for its denser forms and tables.

The [college website](https://gecgudlavalleru.ac.in/contact_us.php) supplies the seal and public contact details. The campus illustration and sample ID photo are generated artwork. Map data © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright).

## Live services

Student and admin access continue to use server-assigned roles. Faculty can use an existing rider account. The language preference translates navigation labels. The office can manage students, routes, stops, GPS devices and notices. The sample fee and complaint counts appear only in the office demo. Live per-stop times and occupancy depend on available transport data.
