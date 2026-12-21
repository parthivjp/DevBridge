# Vercel + Render Deployment

The web app is deployed to Vercel and the Express/Socket.io API to Render. The repository root contains a Render Blueprint in `render.yaml`.

## 1. Prepare Supabase

Use the existing Supabase project and apply all pending migrations in `supabase/migrations/` in filename order. This includes `202612210001_harden_profile_creation.sql`, which reinstalls the Auth user profile trigger and safely defaults invalid/missing role metadata to `student`. If the initial schema is already present, do not re-run it. If you dropped tables or trigger objects manually, restore the schema and trigger as well as applying pending migrations; clearing rows alone should not remove the trigger.

In Supabase Dashboard:

1. Under **Authentication → Providers → Email**, enable email signup and confirmation.
2. Under **Authentication → URL Configuration**, set the Site URL to the production Vercel origin. Add `https://<your-app>.vercel.app/auth/callback**` and `http://localhost:3000/auth/callback**` to the redirect URL allow list. Signup confirmation and password recovery return through `/auth/callback`, which exchanges the one-time code and preserves the requested destination.
3. Under **Authentication → SMTP Settings**, configure a production SMTP provider (host, port, username, password, sender address, and sender name). Supabase's default mail service is intended for limited testing and may only deliver to project-authorized addresses; it is not a production delivery guarantee. Authenticate the sender domain with the provider's SPF/DKIM records.
4. Under **Authentication → Email Templates → Confirm signup**, set the subject to `Confirm your DevBridge account` and paste the HTML from [`supabase/templates/confirmation.html`](../supabase/templates/confirmation.html) into the message editor. Keep the `{{ .ConfirmationURL }}` variable intact.

The signup page reports delivery/configuration failures and offers a rate-limited **Resend confirmation email** action when confirmation is pending. Check **Logs → Auth Logs** and your SMTP provider's delivery/bounce logs if the message is not received.

To confirm the profile trigger is installed, run this read-only query in the Supabase SQL Editor:

```sql
select t.tgname, pg_get_triggerdef(t.oid)
from pg_trigger t
where t.tgrelid = 'auth.users'::regclass
  and t.tgname = 'on_auth_user_created'
  and not t.tgisinternal;
```

It should return one row with an `AFTER INSERT` trigger calling `handle_new_auth_user`. After a fresh signup, confirm a matching row exists in `public.profiles` with the same user UUID and expected role. The display name and role are created by the database trigger before email confirmation; the user can log in only after confirming if email confirmation is enabled.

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
   - `NEXT_PUBLIC_SITE_URL` (`https://<your-app>.vercel.app`, canonical production origin)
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
