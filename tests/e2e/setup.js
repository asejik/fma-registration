import { ADMIN, addRegistration, authRequest } from './helpers.js';

export default async function setup() {
  await authRequest('projects/demo-fma/accounts', ADMIN);

  // The first requests to a new Firestore emulator are slow. This makes them before the tests start.
  await addRegistration('Lagos', 'paid');
  const publicRead = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-fma/databases/(default)/documents/attendance_windows`);
  if (!publicRead.ok) throw new Error(`Firestore emulator: ${await publicRead.text()}`);
}
