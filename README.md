# DevBridge

DevBridge is a 1-on-1 mentorship platform for mentor/student live coding sessions. It combines Next.js, Express, Socket.io, WebRTC, Supabase Auth/PostgreSQL, Monaco Editor, and Tailwind CSS.

## Resume description

Built a 1-on-1 mentorship web platform with real-time collaborative code editing, video conferencing using WebRTC, and chat using Socket.io. Designed for mentor-student live coding sessions.

## Local setup

Prerequisites: Node.js 20 or newer, npm, Git, Chromium for Playwright, and a Supabase project.

```bash
npm install
npm run dev
```

Create `apps/server/.env` and `apps/web/.env.local` with the variables listed below. Keep the Supabase service-role key only in the server file.

Run all three migrations through the Supabase SQL editor or the Supabase CLI, in filename order:

```bash
supabase db push
```

The latest snapshot migration keeps only the newest existing code snapshot per session before adding a one-snapshot-per-session index. This index is required by snapshot upserts, including the final code save when a mentor ends a session; apply the migration before using live coding sessions.

## Environment variables

| Variable | Location | Purpose |
|---|---|---|
| `SUPABASE_URL` | `apps/server/.env` | Supabase project URL |
| `SUPABASE_ANON_KEY` | `apps/server/.env` | Supabase API key for non-admin operations |
| `SUPABASE_SERVICE_ROLE_KEY` | `apps/server/.env` | Server-only database and auth administration key |
| `SUPABASE_JWT_SECRET` | `apps/server/.env` | Optional legacy JWT verification secret |
| `NEXT_PUBLIC_SUPABASE_URL` | `apps/web/.env.local` | Browser Supabase project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | `apps/web/.env.local` | Browser public Supabase API key |
| `NEXT_PUBLIC_SERVER_URL` | `apps/web/.env.local` | Local Express/Socket.io server URL |
| `WEB_ORIGIN` | `apps/server/.env` | Allowed web app origin |
| `PORT` | `apps/server/.env` | Express and Socket.io port |

Add each server variable on its own line in `apps/server/.env`, and each `NEXT_PUBLIC_` variable in `apps/web/.env.local`. For example, use `SUPABASE_URL=<your Supabase project URL>`; do not commit real values.

The service role key must never be exposed to Next.js or committed. No real values belong in `.env.example`.

## Architecture

- REST routes enforce authenticated identity and resource membership.
- Socket.io authenticates the handshake and re-checks room membership on every join.
- Supabase RLS allows participants to read participant-owned rows; application writes occur only through server repositories.
- Mentor dashboards can generate or replace a single-use-slot invite for unassigned sessions; the raw invite token is only returned at generation time and the database stores its hash.
- Opening an invite while signed out preserves the invitation route through login or signup; a student is assigned only after redeeming the valid link.
- The shared Monaco editor includes adjustable font size, minimap and line-wrap controls, copy, and built-in formatting where supported.
- Editor state uses last-write-wins with monotonically increasing versions; stale updates trigger a resync.
- WebRTC mentor-to-student offer/answer and ICE signaling use public STUN servers.
- No recording, group calls, screen sharing, code execution, CRDT/OT, Redis, or Prisma is included.

See [ER diagram](docs/er-diagram.md), [architecture diagram](docs/architecture.md), and [deployment guide](docs/deployment.md).

## Session invitation flow

1. A mentor creates a session, then uses **Generate invite link** on its dashboard card. The link can also be regenerated if it was lost; regenerating invalidates previous links and starts a new 24-hour invite window.
2. Share the link privately with the intended student. The student signs in or creates a student account, then opens the link. A session appears on the student dashboard only after the join succeeds.
3. The mentor starts the session after the student joins. The platform permits one student per session.

Invite tokens are intentionally not recoverable from the database. Generate a replacement link instead of editing the `student_id` field manually.

## Socket events

| Event | Direction | Purpose |
|---|---|---|
| `session:join` | client to server | Join and authorize a private session room |
| `session:joined` | server to client | Confirm room join and editor synchronization |
| `session:leave` | client to server | Leave the private session room |
| `editor:sync-request` | client to server | Request current editor state |
| `editor:sync-state` | server to client | Return current code/language/version |
| `editor:update` | bidirectional | Throttled last-write-wins editor update |
| `chat:message` | bidirectional | Persist and broadcast user chat |
| `chat:history` | server to client | Reload message history |
| `chat:system` | server to client | Server-generated join/leave/start/end messages |
| `webrtc:signal` | bidirectional | Relay SDP/ICE only to the other participant |
| `webrtc:media-state` | bidirectional | Relay microphone/camera state |
| `socket:error` | server to client | Consistent socket error payload |

## Security and threat model

The threat model protects account identity, mentor-only session creation, student membership, private session content, and media signaling. Supabase access tokens and server-side role/profile lookup establish identity. Server authorization prevents IDOR and room misuse. Invite links use a 256-bit random token stored only by hash. Helmet, CORS allowlisting, payload limits, Zod validation, and rate limits reduce transport and abuse risks. Logs exclude credentials and message content.

## Commands

```bash
npm run dev
npm run lint
npm run typecheck
npm test
npm run build
npx playwright install chromium
npm audit
```

If Supabase CLI is unavailable, run every SQL file under `supabase/migrations/` in filename order in the Supabase SQL editor. The second migration removes browser permission to update profile roles; server-side service-role operations continue to work. The third migration removes older duplicate code snapshots and retains only each session's newest snapshot.
