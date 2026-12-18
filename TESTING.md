# Testing

```sh
npm run lint
npm run types
npm test
npm run test:db
npm run build
npx playwright install chromium
npm run e2e
```

Six Playwright tests passed. The browser suite covers the main walkthrough, six viewport widths across all five views, concurrent joins and waitlist promotion, duplicate calendar imports, moved and cancelled weekly instances, and loading the campus reference offline after the first visit. The walkthrough exercises gap changes, report voting, group chat, a charger offer and reservation expiry.

Node tests cover exact fit, full and expired activities, missed starts, overlap and the London spring DST jump. Browser width tests check overflow and uncaught page errors.

The PostgreSQL test executed both migrations and the reference seed in PGlite with simulated Supabase Auth roles. It checked anonymous and unverified denial, independent user timetables, protected role flags, reservation expiry, group visibility, blocking and chat access after departures. Hosted Auth and RLS through a real API, PostgreSQL multi-session concurrency and a full accessibility audit remain open.

Both films decoded completely. ffprobe verified 160 seconds, 4,800 frames, 1920×1080, 30 fps, H.264, yuv420p and one video-only stream per export. The MP4 metadata precedes media data for fast start. Six major cuts matched within one frame, and sample frames across the eight scenes were reviewed for legibility and synchronisation.
