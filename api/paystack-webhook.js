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

// The only writer of Paystack registrations. Any 500 makes Paystack send the event again.
export default async function handler(req, res) {
  if (req.method !== 'POST') {
    return res.status(405).json({ message: 'Method not allowed' });
  }

  const secret = process.env.PAYSTACK_SECRET_KEY;
  if (!secret) {
    console.error('Webhook: PAYSTACK_SECRET_KEY not set');
    return res.status(500).json({ message: 'Webhook not configured' });
  }

  const hash = crypto.createHmac('sha512', secret).update(JSON.stringify(req.body)).digest('hex');
  if (hash !== req.headers['x-paystack-signature']) {
    console.error('Webhook: Invalid signature');
    return res.status(401).json({ message: 'Invalid signature' });
  }

  const { event, data } = req.body;
  if (event !== 'charge.success') {
    return res.status(200).json({ message: 'Event received' });
  }

  // The Paystack account is shared with other church payments. Only handle FMA's.
  const subaccount = data.subaccount?.subaccount_code || data.subaccount;
  if (subaccount !== PAYSTACK_SUBACCOUNT) {
    return res.status(200).json({ message: 'Ignored (Different Subaccount)' });
  }

  if (!data.metadata?.email) {
    console.error(`Webhook: Payment ${data.reference} has no student details`);
    return res.status(200).json({ message: 'Success (but no metadata)' });
  }

  try {
    const ref = getDb().collection(STUDENTS_COLLECTION).doc(data.reference);
    const existing = await ref.get();
    if (existing.data()?.processed) {
      return res.status(200).json({ message: 'Already processed' });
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
    return res.status(200).json({ message: 'Success' });
  } catch (error) {
    console.error(`Webhook: Failed to process ${data.reference}:`, error);
    return res.status(500).json({ message: 'Internal Server Error' });
  }
}
