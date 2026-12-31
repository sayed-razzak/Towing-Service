# Activating the content editor

The public site retains its prerendered defaults. The editor has a separate entry point at `/admin`. Keep the existing domain, video, tracking and production settings. No billing or subscription change is required by this code. Deploy this commercial site only when the hosting agreement permits it.

## 1. Firebase Spark

### Google Cloud Shell shortcut for the dedicated satha-jeddah project

The project owner can run this once instead of the manual Firebase steps below. Stay on Spark. In the Firebase console, open Authentication → Get started, then create the Standard Firestore database `(default)` in production mode. Choose the permanent region approved by the owner. Leave other services off. If running as a restricted collaborator, have the owner register one Web app first, without Hosting.

From a reviewed checkout of this branch in [Google Cloud Shell](https://shell.cloud.google.com/?project=satha-jeddah), use the account authorized for this project. Keep credentials and the generated file private.

```sh
npm ci --ignore-scripts --no-audit --no-fund
node scripts/setup-firebase.mjs
```

The helper checks for an unbilled project and a free-quota database. It registers or reuses the Web app, saves the four browser settings in a new private directory, installs the repository rules, enables email/password and adds the production hostname. It initializes missing homepage and owner records only. It stops for custom rules, a revoked admin or an unverified existing user without a prior grant. If a Google API denies access, use the manual steps below with the project owner. Do not enable billing.

For a newly created account the temporary password is never displayed or saved. Use Firebase Console → Authentication → Users → the nominated account → Reset password. Only the mailbox owner should open the link and set a password. Verify the editor privately before release. Continue with signed uploads in step 2.

### Manual alternative

1. In Firebase Console use the intended Spark project or create a dedicated project on Spark. Skip Analytics, billing, Storage, Functions and Hosting. Register a Web app under Project settings → General → Your apps. Copy the web configuration into a local ignored `.env.local` using the variable names in `.env.example`. Map `apiKey`, `authDomain`, `projectId` and `appId` to their corresponding fields. These are browser configuration values. Never use service account credentials.
2. Enable Authentication → Sign-in method → Email/Password. Add the production hostname to Authentication → Settings → Authorized domains. For local setup include localhost. Under Users create the nominated administrator using a unique private password managed by the owner. If an account already exists, verify its ownership first. Use the password reset flow for handover. Copy the UID from that account.
3. Create a Standard Firestore database in Native mode, database ID `(default)`, production mode, on the free quota. Choose the region carefully. It cannot be changed in place. Deploy the repository rules with a signed-in Firebase CLI using the commands below. The rules deny all other collections. Use a dedicated database and review any existing rules before deploying to a shared project.

```sh
npx firebase-tools login
npx firebase-tools deploy --only firestore:rules --project YOUR_PROJECT_ID
```

4. In the Firestore console create collection `admins`, document ID equal to the exact authorized UID, with Boolean field `active` set to true. No client can add or edit these documents. To revoke access set it to false and disable the user in Authentication. The Worker reads the same record on each request.
5. Run `npm ci` and `npm run dev` locally with the real web config. Open `/admin` and sign in before switching on public Firebase reads in production. The first authorized visit creates `websiteContent/homepage` in a transaction only if absent. Verify the two heading lines, opening paragraph, five slides, eight service photos and eight gallery photos. No manual upload of existing media is needed.

The public page reads one document per load with Firestore Lite. Only the latest valid content is cached in the browser. A photo slot contains its versioned Cloudinary URL, a pipe separator and the alt text. The URL includes the full public ID. Rules check every slot. Limits are 1–8 slides, 8 service slots and 1–12 gallery photos. History is private, pruned to five snapshots during publication. Library entries are private and keyed by file hash. Removing a reference leaves the original in Cloudinary.

## 2. Signed uploads

### Phone or Google Cloud Shell

Use a private Cloud Shell session on your own device and a reviewed checkout of this branch. Run from the repository root. To create or check **only** the signed preset, use `node scripts/setup-uploads.mjs --preset-only`. It reads the API key and secret for Cloudinary environment `ddxjgw0im` from hidden prompts. It leaves existing presets alone and stops if their settings are incompatible.

For the full setup, first choose a workers.dev subdomain on the intended **Cloudflare Workers Free** account. Copy its Account ID. In My Profile → API Tokens, create a short-lived custom token with Account → Workers Scripts → Edit restricted to that account. This grants editing access to Workers on the account. Revoke the token after setup. Use Node 22.19+ or 24 LTS.

```sh
(cd worker && npm ci --ignore-scripts --no-fund --no-audit && npm exec --yes --package=wrangler@4.177.0 -- node ../scripts/setup-uploads.mjs)
```

Paste each value **only** at its labeled terminal prompt. Never paste credentials in a shell command or chat. The helper checks or creates the preset, checks the Cloudflare account and Worker name, then uploads the Wrangler-built package through the Cloudflare Workers API. The secret bindings are added to the request in memory. The CLI never receives your credentials. A pre-existing script is never replaced. If the code matches and the expected bindings are present, the helper can resume enabling its workers.dev URL. Errors identify the failed step and numeric API codes without including the private response body. A successful run checks the production origin preflight and denial of anonymous uploads and prints the public signer URL for step 3. This does not test an authenticated upload. Verify that separately after the owner sets their password.

### Manual alternative

1. In the existing Cloudinary environment `ddxjgw0im` create a **signed** upload preset named `satha_admin_signed`. Allow only jpg, jpeg, png and webp. Use dynamic folders, keep the supplied public ID, disable overwriting and avoid adding a second path prefix. The Worker signs the exact asset folder and public ID under `satha-hydraulic-jeddah/admin`. Do not enable unsigned uploads. The app and signer limit declared size to 10,000,000 bytes. Direct signatures cover parameters, not file bytes. Keep the account's actual 10 MiB image upload ceiling and format restrictions enabled. Confirm those restrictions in a real upload test before handover.
2. On a Cloudflare Workers Free account, deploy the Worker from the `worker` directory. Verify `SITE_ORIGIN` is the exact production origin without a trailing slash. Use the prompts for secrets. Never put Cloudinary credentials in Vite, Git, screenshots or chat. The signer fails closed until configured.

```sh
cd worker
npm ci
npx wrangler@4 login
npx wrangler@4 deploy
npx wrangler@4 secret put FIREBASE_PROJECT_ID
npx wrangler@4 secret put CLOUDINARY_API_KEY
npx wrangler@4 secret put CLOUDINARY_API_SECRET
cd ..
```

3. Set `VITE_UPLOAD_SIGNER_URL` to the HTTPS Worker URL with `/sign` appended. The Worker uses Google's public signing keys, checks the project and UID via Firestore, and limits signature requests to 20 per minute per UID per Cloudflare location. It never stores the photos.

## 3. Release

Add only the five values named in `.env.example` to the existing site's build environment. Run `npm run build`. Once commercial hosting is permitted, deploy the tested commit to the existing project and domain. Check `/admin`, `/admin/dashboard`, the public page and a signed upload to the private library without publishing test content. A dashboard visit without admin access returns to login. Share [the Arabic client guide](ADMIN.ar.md) privately.

For isolated testing, use `firebase emulators:start --only auth,firestore --project demo-towing` on ports 9099 and 8787, with a local Vite development server on localhost and dummy web config using project ID `demo-towing`. Never point a production build at that demo ID. The upload Worker accepts real verified tokens only.
