import crypto from 'crypto';
import { cert, getApps, initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { PAYSTACK_SUBACCOUNT, STUDENTS_COLLECTION, findCohort } from '../src/data/cohorts.js';

const STUDENT_FIELDS = ['fullName', 'email', 'phone', 'address', 'city', 'maritalStatus', 'occupation', 'cohort'];

// The amount is set in the browser, so check it here before calling a student paid.
export function toStudent({ metadata, reference, amount, currency, paid_at }) {
  const cohort = findCohort(metadata.cohort);
  const paidInFull = Boolean(cohort?.price) && currency === cohort.currency && amount >= cohort.price * 100;

  return {
    ...Object.fromEntries(STUDENT_FIELDS.map((key) => [key, String(metadata[key] ?? '')])),
    paymentReference: reference,
    amountPaid: amount / 100,
    status: paidInFull ? 'paid' : 'review',
    currency,
    dateString: paid_at,
  };
}

function getDb() {
  const app = getApps()[0] ?? initializeApp({ credential: cert(JSON.parse(process.env.FIREBASE_SERVICE_ACCOUNT)) });
  return getFirestore(app);
}

const reply = (status, message) => Response.json({ message }, { status });

// The signing secret (whsec_) can only check events. The secret key (sk_) can also move money, so it is the second choice.
export function isFromPaystack(rawBody, headers, now = Date.now()) {
  const { PAYSTACK_WEBHOOK_SECRET, PAYSTACK_SECRET_KEY } = process.env;
  const matches = (secret, text, signature) => {
    const expected = Buffer.from(crypto.createHmac('sha512', secret).update(text).digest('hex'));
    const received = Buffer.from(signature ?? '');
    return received.length === expected.length && crypto.timingSafeEqual(received, expected);
  };

  if (!PAYSTACK_WEBHOOK_SECRET) return matches(PAYSTACK_SECRET_KEY, rawBody, headers.get('x-paystack-signature'));

  // Paystack-Signature: t=<seconds>,v1=<key id>:<hex>. There are two v1 parts while the secret is being replaced.
  const parts = (headers.get('paystack-signature') ?? '').split(',').map((part) => part.trim());
  const time = parts.find((part) => part.startsWith('t='))?.slice(2);
  if (!(Math.abs(now / 1000 - time) <= 300)) return false;
  return parts.some((part) => part.startsWith('v1=') && matches(PAYSTACK_WEBHOOK_SECRET, `${time}.${rawBody}`, part.split(':')[1]));
}

// The only writer of Paystack registrations. Any 500 makes Paystack send the event again.
export async function POST(request) {
  if (!process.env.PAYSTACK_WEBHOOK_SECRET && !process.env.PAYSTACK_SECRET_KEY) {
    console.error('Webhook: PAYSTACK_WEBHOOK_SECRET not set');
    return reply(500, 'Webhook not configured');
  }

  // The signature covers the exact text that was sent, so check it before parsing.
  const rawBody = await request.text();
  if (!isFromPaystack(rawBody, request.headers)) {
    console.error('Webhook: Invalid signature');
    return reply(401, 'Invalid signature');
  }

  const { event, data } = JSON.parse(rawBody);
  if (event !== 'charge.success') {
    return reply(200, 'Event received');
  }

  // The Paystack account is shared with other church payments. Only handle FMA's.
  const subaccount = data.subaccount?.subaccount_code || data.subaccount;
  if (subaccount !== PAYSTACK_SUBACCOUNT) {
    return reply(200, 'Ignored (Different Subaccount)');
  }

  if (!data.metadata?.email) {
    console.error(`Webhook: Payment ${data.reference} has no student details`);
    return reply(200, 'Success (but no metadata)');
  }

  try {
    const ref = getDb().collection(STUDENTS_COLLECTION).doc(data.reference);
    const existing = await ref.get();
    if (existing.data()?.processed) {
      return reply(200, 'Already processed');
    }

    const student = toStudent(data);
    await ref.set({ ...student, registeredAt: new Date(data.paid_at) });

    if (student.status === 'paid') {
      // The Google Apps Script adds the spreadsheet row and sends the welcome email.
      const sheetRes = await fetch(process.env.VITE_REGISTRATION_SHEET_URL, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(student),
      });
      if (!sheetRes.ok) throw new Error(`Google Script returned ${sheetRes.status}`);
    } else {
      console.error(`Webhook: Payment ${data.reference} needs review (${data.amount} ${data.currency})`);
    }

    await ref.update({ processed: true });
    return reply(200, 'Success');
  } catch (error) {
    console.error(`Webhook: Failed to process ${data.reference}:`, error);
    return reply(500, 'Internal Server Error');
  }
}
