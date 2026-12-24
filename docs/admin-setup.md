# FIFOS Admin setup

## What is included

- `/admin/`: isolated admin portal
- Firebase email/password sign-in
- server-issued Firebase custom claim check (`admin: true`)
- read-only admin overview queries
- `firestore.rules`: owner access plus admin read-only access
- one-time Admin SDK utility to grant the first admin claim

## Firebase console checklist

1. Authentication > Sign-in method: enable Email/Password. Anonymous sign-in remains enabled for the game client.
2. Authentication > Settings > Authorized domains: add the deployed FIFOS host.
3. Firestore Database: publish the repository's `firestore.rules`.
4. Create the first operator user in Authentication (email/password).
5. Copy that user's UID from Authentication > Users.

## Grant the first admin claim securely

Never grant admin privileges from browser code or a Firestore profile field.

On a trusted local machine:
1. Create a service-account key in Firebase Console > Project settings > Service accounts.
2. Store it outside the repository. Never commit or share this file.
3. Set `GOOGLE_APPLICATION_CREDENTIALS` to the local key path.
4. Run:

```bash
cd tools/admin-claim
npm install
GOOGLE_APPLICATION_CREDENTIALS="/absolute/path/to/service-account.json" npm run grant -- FIREBASE_AUTH_UID
```

5. Sign out and sign in again at `/admin/`. The portal checks the ID token's `admin: true` custom claim.

## Security model

- Admin authentication is email/password, not anonymous.
- Browser code cannot grant or revoke admin claims.
- Admin browser access is read-only for user and career records.
- User-owned data remains writable only by its owner.
- Privileged mutations (ban/unban, delete/restore careers, grant currency, change reward rates) must be implemented as authenticated server-side functions with admin-claim checks and audit logging.
- Do not place Firebase Admin SDK service-account credentials in this repository or in frontend configuration.

## Current implementation boundary

The first admin foundation includes the protected login shell, dashboard layout, navigation, and read-only Firestore overview queries. Detailed member/career tables and privileged operations are intentionally not enabled until the data schema and trusted server functions are connected.
