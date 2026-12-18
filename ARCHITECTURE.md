# Architecture

Next.js exports the React and TypeScript UI to static files. The shell uses desktop sidebar navigation and mobile bottom navigation. The service worker caches same-origin application assets and campus reference through the app shell. IndexedDB stores demo records locally. BroadcastChannel informs peer tabs of completed writes.

`lib/gap.ts` scores eligible suggestions using time fit, shared interests, outbound walk, freshness and availability, preference filters and campus relevance. Walk durations use a small Greenwich estimate matrix. The engine budgets outbound travel, any wait, the activity itself, onward travel and a configurable buffer.

`lib/demo.ts` defines the repository interface, fictional data and stock and membership transitions. Writes use a single IndexedDB read/write transaction so parallel tabs cannot claim the same last place or item. The repository uses a whole-demo snapshot. A hosted implementation will need a scoped operation-based interface so a client only retrieves the records it may access.
