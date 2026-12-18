# Costs

Reviewed 18 December 2026. Local development and playback cost £0. The project uses a static export, IndexedDB, an original campus schematic and no external tile, storage, email or AI APIs. Walking links open an external map on request. No hosted service was activated.

| Area | Available option | Fallback in this build |
| --- | --- | --- |
| Static hosting | Cloudflare Pages Free lists 500 builds per month and 20,000 files per site. | Local static server |
| Database and storage | Supabase Free lists a 500 MB database, 1 GB file storage and 5 GB egress. Inactive free projects may pause. | IndexedDB, no uploads |
| Auth email | Supabase built-in SMTP is limited to team emails and two messages per hour. Custom SMTP requires a separately vetted sender. | Fictional demo without email |
| Map tiles | No tile provider or tile licence selected. | Original schematic and official facility links |

[Cloudflare Pages limits](https://developers.cloudflare.com/pages/platform/limits/) · [Supabase pricing](https://supabase.com/pricing) · [Supabase Auth email terms](https://supabase.com/docs/guides/auth/auth-smtp)

Installed package manifests list MIT for Next.js and React, Apache-2.0 for TypeScript, Playwright and PGlite, MPL-2.0 for ICAL.js and ISC for Lucide React. FFmpeg runs locally for video export. FFmpeg distribution terms depend on the build and encoders.
