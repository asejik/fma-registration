// Finds the five accounts made by create-test-accounts.mjs, and everything saved for them.
// List only:  node --env-file=.env scripts/delete-test-accounts.mjs
// Delete:     node --env-file=.env scripts/delete-test-accounts.mjs --delete
// Needs FIREBASE_SERVICE_ACCOUNT (the service account key JSON on one line). Deleting cannot be undone.

import { initializeApp, cert } from 'firebase-admin/app';
import { getAuth } from 'firebase-admin/auth';
import { getFirestore } from 'firebase-admin/firestore';

const EMAILS = [1, 2, 3, 4, 5].map((n) => `test${n}@fma.com`);
const shouldDelete = process.argv.includes('--delete');

if (!process.env.FIREBASE_SERVICE_ACCOUNT) {
  console.error('FIREBASE_SERVICE_ACCOUNT is not set. Nothing was read or deleted.');
  process.exit(1);
}

initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
const auth = getAuth();
const db = getFirestore();

const { users } = await auth.getUsers(EMAILS.map((email) => ({ email })));
const saved = await Promise.all(users.flatMap(({ uid }) =>
  ['cbt_users', 'cbt_progress', 'cbt_results'].map((name) => db.collection(name).doc(uid).get())
));
const registrations = await db.collection('students').where('email', 'in', EMAILS).get();
const docs = [...saved.filter((d) => d.exists), ...registrations.docs];

users.forEach((u) => console.log(`Account   ${u.email}  last login: ${u.metadata.lastSignInTime ?? 'never'}`));
docs.forEach((d) => console.log(`Document  ${d.ref.path}  ${d.get('fullName') ?? ''}`));
console.log(`${users.length} accounts and ${docs.length} documents found.`);

if (shouldDelete) {
  // Documents first: once an account is gone, its documents can no longer be found by email.
  await Promise.all(docs.map((d) => d.ref.delete()));
  const { failureCount, errors } = await auth.deleteUsers(users.map((u) => u.uid));
  errors.forEach((e) => console.error(users[e.index].email, e.error.message));
  console.log(failureCount ? `${failureCount} accounts were NOT deleted.` : 'All deleted.');
  process.exitCode = failureCount ? 1 : 0;
} else {
  console.log('Nothing deleted. Add --delete to delete them.');
}
