# Screenshots

Captured from the seeded demo with `node docs/screenshots/capture.mjs`. The script uses headless Chrome/Edge through the DevTools protocol, with no extra packages. The capture browser follows the OS colour scheme, so these images show the dark theme.

File names are `<page>-<viewport width>.png`. They cover mobile (360 px), tablet (768 px, landing page) and desktop (1280 px).

| Page | Mobile | Desktop |
|------|--------|---------|
| Landing page (also `landing-768.png`) | [360](landing-360.png) | [1280](landing-1280.png) |
| Login (demo mode) | [360](login-360.png) | [1280](login-1280.png) |
| About | [360](about-360.png) | [1280](about-1280.png) |
| Dashboard | [360](dashboard-360.png) | [1280](dashboard-1280.png) |
| Journeys | – | [1280](journeys-1280.png) |
| Journey detail + CoachMap | [360](journey-detail-360.png) | [1280](journey-detail-1280.png) |
| New swap request (pre-filled) | – | [1280](request-form-1280.png) |
| Requests | – | [1280](requests-1280.png) |
| Matches | – | [1280](matches-1280.png) |
| Match detail (swap ring, chat, safety) | [360](match-detail-360.png) | [1280](match-detail-1280.png) |
| Family regroup | – | [1280](regroup-1280.png) |
| YatriBot | [360](yatribot-360.png) | [1280](yatribot-1280.png) |
| Profile | – | [1280](profile-1280.png) |
| 404 | [360](not-found-360.png) | – |

## Re-capturing

```bash
npm run seed                 # demo data
npm run dev                  # API :5000 + client :5173
node docs/screenshots/capture.mjs
```

Optional env vars:
- `APP_URL`, `LANDING_URL`, `API_URL`: where the client, landing page and API are running
- `BROWSER`: path to Chrome or Edge
- `ONLY`: comma-separated page names to capture only those

For the match screenshots, first create a match, e.g. as Ananya press **Find match** on the Requests page.
