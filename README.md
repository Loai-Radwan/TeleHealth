# TELE HEALTH

TELE HEALTH is an Arabic-first, responsive healthcare discovery and appointment-request prototype for Yemen. The front end uses **Next.js 15, React, TypeScript, and Tailwind CSS 4**. It includes provider search and filters, doctor profiles, facility listings, appointment requests and tracking, a demo admin screen, and a constrained search assistant.

## Run locally

Install Node.js 20.9 or newer, then from this folder run:

```bash
npm install
npm run dev
```

Open [http://localhost:3000](http://localhost:3000). For a production build, run `npm run build` and then `npm start`. `npm run typecheck` runs the TypeScript compiler without emitting files.

## Demo mode

No Supabase project credentials were supplied. The site therefore loads the fictional providers, facilities, and appointment examples in `lib/demo-data.ts`. New demo appointments and admin edits are stored in this browser's local storage. The ribbon marks the site as a demo. Nothing shown should be treated as a real provider listing, confirmed booking, or medical record.

The admin screen allows adding and removing demo providers and facilities, and confirming or declining demo appointment requests. It is not authenticated and must not be used with real patient information.

## Doctor registration and clinic map

The public **Join as a doctor** form creates a pending registration request. In the demo admin panel, open **Doctor registration requests** to review it. Approving a request publishes the doctor and marks that clinic location as team-verified; declining leaves the doctor unpublished. The public map displays only published clinics with a verified location. Existing sample map coordinates are illustrative and remain hidden until an application is approved. The registration form can use browser location access while the provider is physically at the clinic, or accept manually entered Yemen coordinates. It must never be used to enter a patient or home location.

This workflow is a local prototype, not a real team verification service. Applications, license references, and contact details are stored in local storage on the current browser and are not shared with a real review team. Use fictional data only until authentication, server-side storage, access controls, secure document upload, and a real reviewer workflow have been implemented. The map loads OpenStreetMap tiles and displays required attribution; viewing tiles requires an internet connection.

## Separate pages and AI care guide

The app has distinct routes: `/` for discovery, `/ai` for the bilingual AI care guide, `/join` for doctor registration, and `/doctors/[id]` for a doctor profile with ratings and sample comments. The AI guide offers non-diagnostic guidance about which type of doctor may be a suitable starting point. It does not prescribe or replace a clinician, and urgent symptoms should be directed to local emergency care. Profile reviews are fictional demo content and are labeled accordingly.

## AI chat and saved conversations

The `/ai` page provides a bilingual doctor-finder chat and lists each signed-in user's previous conversations. Guests can chat without an account; their history remains in the current browser session. Signed-in conversations are private through Supabase row-level security. Run `supabase/ai_chat_history.sql` in the Supabase SQL Editor to create the history table and user-only policies. Add `GEMINI_API_KEY` to the server's `.env.local` and restart Next.js; optionally set `GEMINI_MODEL` (default `gemini-3.8-flash`). Keep the key server-only and never prefix it with `NEXT_PUBLIC_`.

Each chat turn queries current published doctors, published facilities, and active services from Supabase. Gemini extracts a specialty, city, country, and visit preference under a fixed server-side instruction; the backend checks those criteria against actual directory rows and builds the doctor cards itself. It never displays a doctor supplied by Gemini. The current database has no photo, fee, language, availability, or provider-country-eligibility columns, so cards omit those details. For online visits outside Yemen, the app does not recommend a provider because it cannot verify cross-border eligibility. The assistant is for medical navigation only, not diagnosis or treatment. Avoid entering names, contact details, or highly sensitive health information.

## Supabase setup

The database scripts define profiles, facilities and verified clinic coordinates, doctors, services, doctor applications, appointments, reviews, rating aggregates, indexes, and row-level security policies. `supabase/seed.sql` adds fictional directory records; it does not add actual patient records. To set up a project:

1. In the Supabase SQL Editor, run `supabase/schema.sql`, then `supabase/seed.sql`.
2. Copy `.env.example` to `.env.local` in this exact project folder and fill `NEXT_PUBLIC_SUPABASE_URL` and `NEXT_PUBLIC_SUPABASE_ANON_KEY` from Project Settings → API. Restart Next.js afterwards.
3. In Supabase Authentication, enable email sign-up and configure the local/site redirect URLs.
4. Create an account through `/auth`. To make the first administrator, copy that user's ID from Authentication → Users, then run `update public.profiles set role='admin' where id='USER-UUID-HERE';` in the SQL Editor. Admins can then manage roles at `/admin/users`.
5. Never put a service-role key in browser code. Appointment and provider-application writes require Supabase Auth and the matching patient/provider profile. Admin review also requires an admin role in `profiles`.

Authentication is wired to Supabase. `/dashboard` loads the signed-in user's role and relevant account records, while `/admin/users` checks for the admin role and permits admins to promote/demote accounts. Database RLS and a trigger prevent ordinary users from changing their own role. Other legacy demo forms and directory state are not yet fully migrated from local storage to Supabase.

The current UI remains in local demo mode until connected to the user's Supabase project; no project credentials were provided. In particular, appointment/application/review forms still use the local demo workflow. Connect Auth and data operations before treating this database schema as a live production integration. Use fictional records while configuring it.

The root `package.json` overrides transitive PostCSS dependencies to patched `8.5.23` or newer within the 8.5 release line. If you copy this update into an existing checkout, copy the updated `package.json` and run `npm install` to refresh its lockfile before checking with `npm audit`. Keep Next.js on major version 15; do not use `npm audit fix --force` for this PostCSS finding.

## Account settings

Signed-in users can open `/account` from the shared header to update their name and phone number, change their password, or request a password-reset email. The reset link returns to `/account`; add the site's local and deployed URLs to Supabase Authentication → URL Configuration.

Account deletion is handled by a server route and never exposes the Supabase service-role key in the browser. To enable it, set `SUPABASE_SERVICE_ROLE_KEY` in the server's `.env.local` using the service-role secret from Supabase Project Settings → API, then restart the app. Keep this key private and never prefix it with `NEXT_PUBLIC_`. The delete action requires the signed-in session, unpublishes any linked doctor listing, and then deletes that user's Auth account. If the server-only key is absent, deletion is disabled and the page explains the configuration requirement.
# TeleHealth
# TeleHealth
