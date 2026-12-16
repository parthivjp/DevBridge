# DevBridge

DevBridge is a local-development 1-on-1 mentorship platform for mentor/student live coding sessions. It combines Next.js, Express, Socket.io, WebRTC, Supabase Auth/PostgreSQL, Monaco Editor, and Tailwind CSS.

## Resume description

Built a 1-on-1 mentorship web platform with real-time collaborative code editing, video conferencing using WebRTC, and chat using Socket.io. Designed for mentor-student live coding sessions.

## Local setup

Prerequisites: Node.js 20 or newer, npm, Git, Chromium for Playwright, and a Supabase project.

```bash
npm install
cp .env.example apps/server/.env
cp .env.example apps/web/.env.local
npm run dev
```

Run migrations through the Supabase SQL editor or the Supabase CLI, in filename order:

```bash
supabase db push
```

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

The service role key must never be exposed to Next.js or committed. No real values belong in `.env.example`.

## Architecture

- REST routes enforce authenticated identity and resource membership.
- Socket.io authenticates the handshake and re-checks room membership on every join.
- Supabase RLS allows participants to read participant-owned rows; application writes occur only through server repositories.
- Editor state uses last-write-wins with monotonically increasing versions.
- WebRTC mentor-to-student offer/answer and ICE signaling use public STUN servers.
- No recording, group calls, screen sharing, code execution, CRDT/OT, Redis, Prisma, or deployment configuration is included.

See [ER diagram](docs/er-diagram.md) and [architecture diagram](docs/architecture.md).

## Socket events

| Event | Direction | Purpose |
|---|---|---|
| `session:join` | client to server | Join and authorize a private session room |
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

The threat model protects account identity, mentor-only session creation, student membership, private session content, and media signaling. Supabase access tokens and server-side role/profile lookup establish identity. Server authorization prevents IDOR and room misuse. Invite links use a 128-bit random token stored only by hash. Helmet, CORS allowlisting, payload limits, Zod validation, and rate limits reduce transport and abuse risks. Logs exclude credentials and message content.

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

If Supabase CLI is unavailable, run both SQL files under `supabase/migrations/` in filename order in the Supabase SQL editor. The second migration removes browser permission to update profile roles; server-side service-role operations continue to work.
