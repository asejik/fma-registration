import { STUDENTS_COLLECTION } from '../src/data/cohorts.js';
import { getDb } from './_db.js';

const reply = (status, body) => Response.json(body, { status, headers: { 'Cache-Control': 'no-store' } });

// With ?reference=, tells the success page if the webhook has saved that payment. It shows the status only, never who paid.
// Without it, tells the registration page if payments can be saved at all, before anyone pays.
export async function GET(request) {
  const { PAYSTACK_WEBHOOK_SECRET, PAYSTACK_SECRET_KEY, FIREBASE_SERVICE_ACCOUNT, VITE_REGISTRATION_SHEET_URL } = process.env;
  if (!(PAYSTACK_WEBHOOK_SECRET || PAYSTACK_SECRET_KEY) || !FIREBASE_SERVICE_ACCOUNT || !VITE_REGISTRATION_SHEET_URL) {
    console.error('Registration status: a setting is missing in Vercel, so payments cannot be saved');
    return reply(503, { message: 'Payments not configured' });
  }

  const reference = new URL(request.url).searchParams.get('reference');
  if (reference === null) return reply(200, { message: 'Ready' });
  if (!/^[\w.=-]{1,100}$/.test(reference)) return reply(400, { message: 'Invalid reference' });

  try {
    const registration = await getDb().collection(STUDENTS_COLLECTION).doc(reference).get();
    return reply(200, { status: registration.data()?.status ?? null });
  } catch (error) {
    console.error(`Registration status: Failed to read ${reference}:`, error);
    return reply(500, { message: 'Internal Server Error' });
  }
}
