# BETWEEN

BETWEEN helps Greenwich commuters find something to do between commitments. It is an independent student project.

```sh
npm ci
npx playwright install chromium
npm run build
npm start
```

Open [the local demo](http://127.0.0.1:3010) and select **Explore Demo**. Rafi starts at 12:18 with Network Security at 14:00. Use **Me** to advance the clock, switch fictional users, or reset the browser’s demo data.

The demo includes gap recommendations, an approximate campus schematic and searchable facility reference, Campus Radar votes, temporary posts, study group confirmation and chat, loan handovers and free-offer reservations. Timetables support manual entries, overlapping-commitment warnings and bounded ICS import. Demo state is shared between same-origin tabs in one browser profile and persists across reloads.

Use fictional details only. Hosted onboarding, real messaging and account management require further implementation and verification. See [progress](PROGRESS.md), [testing](TESTING.md), [deployment](DEPLOYMENT.md) and [security](SECURITY.md).
