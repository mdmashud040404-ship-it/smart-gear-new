# SMART GEAR (new project)

A fresh starter project. It does not modify your old website.

## Stack
- Static storefront: HTML/CSS/JavaScript (can be deployed to Cloudflare Pages)
- Backend: Supabase Auth + Postgres
- Admin model: one owner (owner role) plus up to 20 separate admin accounts
- Payments: manual bKash/Nagad instructions and Cash on Delivery placeholder; no gateway is connected.

## Setup
1. Create a new Supabase project (keep the old project untouched).
2. In Supabase SQL Editor, run supabase/schema.sql.
3. In public/config.js, replace placeholders with the new Supabase project URL and anon key.
4. Deploy to Cloudflare Pages (build command: `node scripts/fetch-mithi.mjs`; output directory: `public`). The build downloads the official Mithi Tiny browser runtime and model assets. The chat download button then saves those assets for offline use on each device.
5. Enable email/password sign-in in Supabase Auth and create your own account.
6. Promote your own account once using SQL: update public.profiles set role='owner' where email='YOUR_EMAIL';
7. Sign in at /admin.html. The owner can invite up to 20 admin accounts.

## Important
- Never put a Supabase service_role key in browser code or GitHub.
- Only the public anon key belongs in public/config.js.
- Admin invitations use the server-side Supabase Edge Function.
- This is a starter, not a production-ready checkout. Cart is currently a browser demo; order creation, payment gateway, tracking and AI integration still need implementation and testing.
