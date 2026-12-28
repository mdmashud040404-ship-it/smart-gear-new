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

## Android app (SMART GEAR)

- Native Android WebView app source: `android/`.
- The app keeps its WebView cache, cookies, and browser-local storage in the customer's app-private phone storage. Uninstalling the app clears that local data.
- Product, order, customer, and admin records remain in Supabase so they can sync across devices; these are not moved into each phone.
- Website download page: `/app-download.html`. It links to the latest official GitHub release APK.
- The app checks the GitHub latest release tag and prompts when a newer `app-vX.Y.Z` release is available.

### One-time APK signing setup

Android only accepts an in-place APK update when the new APK is signed with the same private signing key as the installed APK. Create and safely back up a release keystore, then add these repository Actions secrets (Settings → Secrets and variables → Actions):

- `SG_ANDROID_KEYSTORE_BASE64`: base64 text of the `.jks` keystore.
- `SG_ANDROID_KEYSTORE_PASSWORD`: keystore password.
- `SG_ANDROID_KEY_ALIAS`: key alias.
- `SG_ANDROID_KEY_PASSWORD`: key password.

Never commit the keystore or passwords to the repository. After configuring the secrets, create a tag such as `app-v1.0.0` to build and publish `SMART-GEAR.apk`. For later app releases, increase the `versionName` tag (for example `app-v1.0.1`) and keep the same keystore. The website content can update independently without rebuilding the APK.
