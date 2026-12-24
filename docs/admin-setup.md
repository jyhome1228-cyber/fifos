# FIFOS Admin setup

## Admin portal URL (custom domain not required)

FIFOS can use GitHub Pages' default hostname. No domain purchase is needed for the initial admin setup.

- Site host to authorize in Firebase: `jyhome1228-cyber.github.io`
- Admin URL: `https://jyhome1228-cyber.github.io/fifos/admin/`
- Game URL: `https://jyhome1228-cyber.github.io/fifos/game/`

If GitHub Pages is not yet published, enable it in GitHub repository Settings > Pages and select the `main` branch with the repository root as the publishing source. The URL becomes available after the Pages deployment completes.

## What is included

- `/admin/`: isolated admin portal
- Firebase email/password sign-in
- server-issued Firebase custom claim check (`admin: true`)
- read-only admin overview queries
- `firestore.rules`: owner access plus admin read-only access
- one-time Admin SDK utility to grant the first admin claim

## Firebase console checklist

1. Authentication > Sign-in method: enable Email/Password. Keep Anonymous enabled for the game client.
2. Authentication > Settings > Authorized domains: add `jyhome1228-cyber.github.io` (hostname only; do not include `https://`, a path, or trailing slash).
3. Firestore Database: publish the repository's `firestore.rules`.
4. Authentication > Users: create the first operator user with an email and password. This is a separate account from player accounts.
5. Copy the operator user's UID from Authentication > Users.

## Grant the first admin claim securely

Never grant admin privileges from browser code or a Firestore profile field.

On a trusted local machine:
1. In Firebase Console > Project settings > Service accounts, generate a private key for the Firebase Admin SDK.
2. Store the JSON key outside the repository. Never commit it, upload it to GitHub, or send it in chat.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the local key path.
4. Run:

```bash
cd tools/admin-claim
npm install
GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/to/service-account.json" npm run grant -- FIREBASE_AUTH_UID
```

5. Sign out and sign in again at the admin URL. The portal checks the ID token's `admin: true` custom claim.

## Admin access and data model

- Admin login uses Email/Password, not anonymous authentication.
- Browser code cannot grant admin privileges.
- Admin browser access is read-only for user and career records.
- User-owned data remains writable only by its owner.
- Privileged mutations (ban/unban, delete/restore careers, grant currency, change reward rates) must be implemented as authenticated server-side functions with admin-claim checks and audit logging.
- Do not place Firebase Admin SDK service-account credentials in this repository or in frontend configuration.

## Current implementation boundary

The first admin foundation includes the protected login shell, responsive dashboard layout, navigation, and Firestore aggregate overview queries. Detailed member/career tables and privileged operations are intentionally not enabled until the production data schema and trusted server functions are connected.

## Recommended setup order

1. Publish `firestore.rules` in Firebase Console.
2. Enable Email/Password authentication.
3. Add `jyhome1228-cyber.github.io` to Authorized domains.
4. Create the operator account and copy its UID.
5. Grant the `admin: true` custom claim using the local Admin SDK utility.
6. Open `https://jyhome1228-cyber.github.io/fifos/admin/` and sign in.
