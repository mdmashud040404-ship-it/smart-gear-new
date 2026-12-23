# SMART GEAR

SMART GEAR is a static HTML/CSS/JavaScript storefront with a Supabase backend.

## Hosting
- Hosting: GitHub Pages (no Cloudflare Pages or Vercel required).
- Build and deployment: GitHub Actions.
- Site files: `public/`.
- Bengali voice assets are fetched during the Actions build by `node scripts/fetch-mithi.mjs`.

## One-time GitHub setup
1. Open the repository Settings → Pages.
2. Under **Build and deployment**, select **GitHub Actions** as the source.
3. The workflow `.github/workflows/deploy-pages.yml` deploys automatically whenever code is pushed to `main`. You can also run it from the Actions tab.

## Supabase setup
1. Create/configure your Supabase project.
2. In Supabase SQL Editor, run `supabase/schema.sql`.
3. Set the public Supabase project URL and anon key in `public/config.js`.
4. Enable email/password sign-in in Supabase Auth.
5. Create your account and promote it to owner using SQL:
   `update public.profiles set role='owner' where email='YOUR_EMAIL';`
6. Sign in at `/admin.html`. The owner can invite up to 20 admin accounts.

## Important
- Never put a Supabase `service_role` key in browser code or GitHub. Only the public anon key belongs in `public/config.js`.
- Admin invitations use the server-side Supabase Edge Function.
- This is a starter, not a production-ready checkout. Cart is currently a browser demo; order creation, payment gateway, tracking and AI integration still need implementation and testing.
- GitHub Pages must be enabled once in repository Settings → Pages with **GitHub Actions** selected. The workflow cannot change this repository setting itself.
## Payment deployment note
- Checkout supports bKash, Nagad, Upay and configured bank transfer with required transaction reference.
