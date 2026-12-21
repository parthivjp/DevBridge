<div align="center">

# DevBridge

### Learn by building together.

**A 1:1 coding mentorship portal for live, collaborative learning.**

[![Node.js](https://img.shields.io/badge/Node.js-20.9%2B-339933?logo=node.js&logoColor=white)](https://nodejs.org/)
[![Next.js](https://img.shields.io/badge/Next.js-16-black?logo=next.js)](https://nextjs.org/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.9-3178C6?logo=typescript&logoColor=white)](https://www.typescriptlang.org/)
[![Supabase](https://img.shields.io/badge/Supabase-Auth%20%2B%20Postgres-3ECF8E?logo=supabase&logoColor=white)](https://supabase.com/)

<img src="./docs/assets/devbridge-readme.gif" alt="Animated illustration of a mentor and student collaborating in a live code editor" width="800" />

</div>

DevBridge brings a mentor and a student into one focused workspace: share an invitation, join a session, write code together, chat, and talk face to face. It is built for guided 1:1 practice rather than a general-purpose video meeting or hosted coding judge.

> **Project status:** The application is designed to deploy as a Vercel web app, a Render API, and a Supabase backend. Deployment and production readiness still depend on configuring your own Supabase project, secrets, domains, and network/media services.

## Contents

- [Highlights](#highlights)
- [How a session works](#how-a-session-works)
- [Architecture](#architecture)
- [Technology](#technology)
- [Get started locally](#get-started-locally)
- [Environment variables](#environment-variables)
- [Database setup](#database-setup)
- [Commands](#commands)
- [Deployment](#deployment)
- [Security and limitations](#security-and-limitations)
- [Repository layout](#repository-layout)

## Highlights

- **Separate mentor and student experiences** - the selected account role is stored in the profile and controls the dashboard and permitted actions.
- **Account recovery** - confirmation links are exchanged through a server callback; users can request and complete password resets.
- **Invitation-based sessions** - mentors create sessions and issue a private link for one student to claim the open seat.
- **Collaborative code editor** - Monaco Editor with language selection, adjustable font size, minimap and word-wrap controls, copy, and formatting where supported.
- **Live synchronization** - editor changes are versioned; a client with stale state can request a resync.
- **Video and audio** - peer-to-peer WebRTC media with signaling relayed through the API.
- **Session chat** - persisted messages and real-time updates for the participants.
- **Saved code state** - session snapshots are stored in Supabase for later retrieval.
- **Modern responsive UI** - dark, glass-inspired screens with transitions and reduced-motion handling.

## How a session works

1. A user creates an account as a **mentor** or **student**.
2. The mentor creates a session and selects **Generate invite link** from the mentor dashboard.
3. The mentor shares the link privately. The invite is a bearer link: the first eligible student to redeem it claims the single student seat.
4. If the student needs to sign in or register, DevBridge preserves the invite destination and returns them to it afterward.
5. After a successful join, the session appears on the student's dashboard. The mentor can start the session and both participants can use the editor, chat, and media controls.
6. When the mentor ends the session, the final code state is saved.

Invite tokens are returned only when generated; the database stores a hash, not the reusable raw token. Lost or expired links should be replaced from the mentor dashboard. Generating a replacement invalidates the previous link and starts a new 24-hour invite window. Do not assign participants by editing database rows manually.

## Architecture

```mermaid
flowchart LR
  Browser["Next.js web app"]
  API["Express REST API"]
  Socket["Socket.IO server"]
  Supabase["Supabase Auth + PostgreSQL"]
  Peer["Other participant browser"]

  Browser -->|"HTTPS + access token"| API
  Browser <-->|"Socket.IO + access token"| Socket
  API -->|"Server-side repositories"| Supabase
  Socket -->|"Session data"| Supabase
  Browser <-->|"WebRTC media (peer-to-peer)"| Peer
  Browser <-->|"SDP / ICE signaling"| Socket
```

The web app uses REST for session and account operations and Socket.IO for session presence, editor synchronization, chat, and WebRTC signaling. The media stream itself is peer-to-peer when the network allows it.

For the data model and a more detailed architecture view, see the [ER diagram](docs/er-diagram.md) and [architecture notes](docs/architecture.md).

## Technology

| Area | Technologies |
|---|---|
| Web | Next.js 16, React 19, TypeScript, Tailwind CSS |
| Code editor | Monaco Editor |
| API | Node.js 20.9+, Express 5, Zod |
| Real-time | Socket.IO |
| Audio/video | WebRTC |
| Identity and persistence | Supabase Auth and PostgreSQL |
| Tests | Vitest, Testing Library, Playwright |
| Hosting guide | Vercel (web), Render (API), Supabase (Auth and database) |

## Get started locally

### Prerequisites

- Node.js 20.9 or newer and npm
- Git
- A Supabase project
- Chromium for the optional Playwright end-to-end tests

### Install and configure

1. Clone the repository and install its workspace dependencies:

   ```bash
   git clone https://github.com/parthivjp/DevBridge.git
   cd DevBridge
   npm ci
   ```

2. Create the required Supabase project and apply the database migrations in [Database setup](#database-setup).
3. Create `apps/server/.env` and `apps/web/.env.local` using the variable names in [Environment variables](#environment-variables). Keep the service-role key exclusively in the server environment.
4. Start the web app and API:

   ```bash
   npm run dev
   ```

   The web app runs at `http://localhost:3000`; the API defaults to `http://localhost:4000`.

The first local run requires valid Supabase settings. The web app and server are started together by the root development script.

## Environment variables

Use your own project values. Do not commit `.env` files, paste secrets into source code, or expose the service-role key through a `NEXT_PUBLIC_` variable.

### `apps/server/.env`

```dotenv
SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLIC_KEY
SUPABASE_SERVICE_ROLE_KEY=YOUR_SERVER_ONLY_SERVICE_ROLE_KEY
WEB_ORIGIN=http://localhost:3000
PORT=4000
# Optional legacy JWT verification secret, if required by your project:
# SUPABASE_JWT_SECRET=YOUR_JWT_SECRET
```

### `apps/web/.env.local`

```dotenv
NEXT_PUBLIC_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
NEXT_PUBLIC_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLIC_KEY
NEXT_PUBLIC_SERVER_URL=http://localhost:4000
NEXT_PUBLIC_SITE_URL=http://localhost:3000
```

`WEB_ORIGIN` must be the exact browser origin, without a trailing slash. `NEXT_PUBLIC_SERVER_URL` is the API origin, also without a trailing slash or `/api` suffix. The `NEXT_PUBLIC_SUPABASE_ANON_KEY` is a browser key; Supabase row-level security remains important for protecting data.
Set `NEXT_PUBLIC_SITE_URL` to the canonical app origin in Vercel (for example, `https://dev-bridge-six.vercel.app`) so confirmation emails always return to the production callback. Local development can use `http://localhost:3000`.

## Database setup

Create a Supabase project, then apply the SQL files in `supabase/migrations/` **in filename order**. You can run each file in the Supabase Dashboard SQL Editor or use the Supabase CLI after linking the repository to your project.

| Order | Migration | Purpose |
|---:|---|---|
| 1 | `202612140001_initial_schema.sql` | Creates the core profiles, sessions, messages, and code snapshot schema and policies. |
| 2 | `202612160001_lock_profile_roles.sql` | Removes direct client-side profile updates, preventing users from changing their own role through the browser. |
| 3 | `202612160002_latest_code_snapshot.sql` | Keeps the newest existing snapshot per session and adds the one-snapshot-per-session uniqueness required by snapshot upserts. |
| 4 | `202612210001_harden_profile_creation.sql` | Reinstalls the Auth user profile trigger and safely handles missing or invalid role/name metadata. |

If a migration is already applied to your project, do not manually run it again; apply only the missing migrations. In particular, the latest-snapshot migration is required for snapshot upserts, including saving final code when a mentor ends a session.

For production confirmation emails, configure a custom SMTP provider in Supabase Auth, authorize your sender domain, and set the confirmation redirect allowlist. The branded confirmation template is in [`supabase/templates/confirmation.html`](supabase/templates/confirmation.html); setup and a profile-trigger verification query are in the [deployment guide](docs/deployment.md).

Supabase provides the hosted database and authentication service. Vercel and Render do not require a separate database. See the [ER diagram](docs/er-diagram.md) for the main tables and relationships.

## Commands

Run these from the repository root:

| Command | Purpose |
|---|---|
| `npm run dev` | Start the web app and API together. |
| `npm run lint` | Lint the shared package, API, and web app. |
| `npm run typecheck` | Type-check all workspaces. |
| `npm test` | Run the server and web unit/component test suites. |
| `npm run build` | Build the shared package, API, and web app. |
| `npm run test:e2e -w apps/web` | Run the web Playwright end-to-end suite. |
| `npx playwright install chromium` | Install Chromium for Playwright. |
| `npm audit` | Review npm dependency advisories. |

## Deployment

The supported deployment layout is:

- **Supabase** - Auth and PostgreSQL; apply migrations before using the deployed app.
- **Render** - Express and Socket.IO API; the repository's [`render.yaml`](render.yaml) defines the service build, start, and health-check commands.
- **Vercel** - Next.js web app, configured with `apps/web` as its root directory while keeping the npm workspace files and `packages/shared` available to the build.

Set the server secrets on Render and the `NEXT_PUBLIC_` variables on Vercel. Configure Render's `WEB_ORIGIN` to exactly match the production Vercel origin. The API currently allows one exact web origin, so Vercel preview deployments need a matching API/origin configuration to call it.

Follow the click-by-click [Vercel + Render deployment guide](docs/deployment.md) for setup and smoke-test steps.

## Security and limitations

- API routes authenticate requests and authorize access to session resources. Socket connections authenticate and check membership before joining a private session room.
- Supabase row-level security restricts participant access. Server-only administrative operations use `SUPABASE_SERVICE_ROLE_KEY`; never put it in Vercel or browser code.
- Invite links are high-entropy bearer credentials. Share privately; anyone holding a valid unused link may claim its student seat.
- Helmet, CORS allowlisting, request validation, payload limits, and rate limits are used to reduce common API abuse risks.
- WebRTC uses public STUN servers. Some restrictive NAT/firewall networks require a TURN service for reliable calls; provision TURN credentials securely rather than embedding static secrets in the browser bundle.
- The product currently supports **one mentor and one student per session**. It does not provide group calls, recording, screen sharing, remote code execution, or CRDT/OT-based editing.
- The editor synchronizes versioned updates; it is not a full conflict-free collaborative editing engine. Media quality depends on browser permissions and network conditions.

## Repository layout

```text
apps/
  server/       Express API, Socket.IO handlers, repositories, and server tests
  web/          Next.js application, dashboards, session UI, and web tests
packages/
  shared/       Shared types and contracts
supabase/
  migrations/   Ordered database schema and policy migrations
docs/
  assets/       README illustration
  architecture.md
  deployment.md
  er-diagram.md
render.yaml     Render Blueprint for the API service
```

---

<div align="center">

**DevBridge** - practice together, make progress together.

</div>
