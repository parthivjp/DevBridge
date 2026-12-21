# Vercel + Render Deployment

The web app is deployed to Vercel and the Express/Socket.io API to Render. The repository root contains a Render Blueprint in `render.yaml`.

## 1. Prepare Supabase

Use the existing Supabase project and apply the migrations in order. If the initial schema is already present, do not re-run it. Apply the profile-role lock and latest-snapshot migrations if they have not already been applied.

In Supabase Authentication URL Configuration:

- Set the Site URL to the Vercel production URL.
- Add `https://<your-app>.vercel.app/login**` and `http://localhost:3000/login**` to the redirect allow list. Signup confirmation redirects return to `/login`, preserving the invite destination in its query string.

## 2. Deploy the API to Render

1. In Render, create a **Blueprint** from this repository and use the root `render.yaml`. Its build command explicitly installs dev dependencies because TypeScript is required during compilation even though the service runs with `NODE_ENV=production`.
2. Provide `SUPABASE_URL`, `SUPABASE_ANON_KEY`, and `SUPABASE_SERVICE_ROLE_KEY` as Render environment secrets. Never add the service-role key to Vercel.
3. Set `WEB_ORIGIN` to the Vercel production origin (`https://<your-app>.vercel.app`, no trailing slash). It must match the browser origin exactly. If you have not created the Vercel project yet, use a temporary valid HTTPS origin and update it after deploying the web app.
4. Choose an always-on Render web-service plan for production. A sleeping service can delay API requests and disconnect real-time sessions.
5. Wait for `/health` to pass, then copy the Render service URL (for example `https://devbridge-api.onrender.com`).

Render supplies `PORT`; the server reads it automatically. The health check does not require credentials, but normal API routes do.

## 3. Deploy the web app to Vercel

1. Import the same repository as a separate Vercel project.
2. Set **Root Directory** to `apps/web` and enable **Include files outside the Root Directory** so the root workspace manifest, lockfile, and `packages/shared` are available.
3. Use the Next.js framework preset. Set the install command to `cd ../.. && npm ci`, then set the build command to:

   ```sh
   cd ../.. && npm run build -w packages/shared && npm run build -w apps/web
   ```

4. Add these environment variables to Production (and Preview only if you configure a matching API origin):
   - `NEXT_PUBLIC_SUPABASE_URL`
   - `NEXT_PUBLIC_SUPABASE_ANON_KEY`
   - `NEXT_PUBLIC_SERVER_URL` (Render service URL, no trailing slash)
5. Deploy and copy the production origin. Update Render's `WEB_ORIGIN` to this exact origin and redeploy the API.

The API currently permits one exact web origin. Vercel preview URLs therefore cannot use the production API unless you intentionally configure a separate preview API/origin.

## 4. Verify

- Open the Vercel production URL and create/sign in to a mentor account.
- Generate an invite link from an unassigned scheduled session and open it in a separate browser signed in as a student.
- Confirm `sessions.student_id` is populated after join, then start the session and verify editor, chat, and media.
- Check Render logs for startup errors and confirm `/health` returns `{"status":"ok"}`.

## Important limitations

- Invite links are bearer links: anyone who receives one can claim the single student slot. Replace a link if it was shared incorrectly.
- Browser camera/microphone permission and network policy affect WebRTC. This project currently uses public STUN servers; restrictive NAT/firewall networks may require a TURN service for reliable media. TURN credentials must not be stored as public static secrets in the browser bundle.
- `localhost` links work only on the same machine. Use the Vercel URL for remote students.
