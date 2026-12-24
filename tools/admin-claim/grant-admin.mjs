import { applicationDefault, initializeApp } from "firebase-admin/app";
import { getAuth } from "firebase-admin/auth";

const uid = process.argv[2];
if (!uid) {
  console.error("Usage: npm run grant -- <FIREBASE_AUTH_UID>");
  process.exit(1);
}

initializeApp({
  credential: applicationDefault(),
  projectId: "fifos-59497"
});

const auth = getAuth();
const user = await auth.getUser(uid);
await auth.setCustomUserClaims(uid, {
  ...(user.customClaims || {}),
  admin: true
});

console.log(`Admin claim granted to UID: ${uid}`);
console.log("The user must sign out and sign in again (or refresh the ID token) for the claim to appear.");
