# Data model

The demo uses an IndexedDB object store keyed by a fixed demo snapshot identifier. SQL migrations and the reference seed are under `supabase/`. The migration tests execute against PGlite with simulated Supabase Auth roles. The hosted integration is still pending.

```mermaid
erDiagram
  UNIVERSITIES ||--o{ DOMAINS : permits
  UNIVERSITIES ||--o{ CAMPUSES : contains
  CAMPUSES ||--o{ FACILITIES : contains
  CAMPUSES ||--o{ PROFILES : admits
  PROFILES ||--o| PREFERENCES : configures
  PROFILES ||--o{ TIMETABLES : owns
  PROFILES ||--o| AVAILABILITY : shares
  PROFILES ||--o{ BLOCKS : creates
  PROFILES ||--o{ NOTIFICATIONS : receives
  FACILITIES ||--o{ ACTIVITIES : hosts
  FACILITIES ||--o{ REPORTS : locates
  REPORTS ||--o{ VOTES : receives
  ACTIVITIES ||--o{ PARTICIPANTS : admits
  ACTIVITIES ||--o{ WAITLISTS : queues
  ACTIVITIES ||--o{ RESERVATIONS : allocates
  ACTIVITIES ||--o| CONVERSATIONS : opens
  CONVERSATIONS ||--o{ MESSAGES : contains
  PROFILES ||--o{ BORROWING : requests
  PROFILES ||--o{ MODERATION : reports
```
