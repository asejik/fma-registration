import crypto from 'node:crypto';
import { test as base, expect } from '@playwright/test';
import { initializeApp } from 'firebase-admin/app';
import { getFirestore } from 'firebase-admin/firestore';
import { POST as webhook } from '../../api/paystack-webhook.js';
import { GET as checkRegistration } from '../../api/registration-status.js';
import { COHORTS, PAYSTACK_SUBACCOUNT, STUDENTS_COLLECTION } from '../../src/data/cohorts.js';
import { PRICES } from './prices.js';

if (!process.env.FIRESTORE_EMULATOR_HOST) throw new Error('Run these tests with npm run test:e2e');
COHORTS.forEach((c) => { c.price = PRICES[c.name]; });

// The webhook finds this app and uses it instead of the live service account.
export const db = getFirestore(initializeApp({ projectId: 'demo-fma' }));

// The functions in api/ need these. The values are made up.
process.env.PAYSTACK_WEBHOOK_SECRET = 'test-secret';
process.env.FIREBASE_SERVICE_ACCOUNT = 'not used, see db above';
process.env.VITE_REGISTRATION_SHEET_URL = 'http://sheet.test/registration';

// These accounts exist only in the emulator.
export const PASSWORD = 'emulator-only';
export const ADMIN = { username: 'admin', email: 'admin@fma.com', password: PASSWORD };
export const OPEN_DAY = new Date('2027-01-05T10:00:00+01:00');

// The auth emulator over HTTP, because Playwright cannot load firebase-admin/auth. "owner" is the emulator's admin.
export async function authRequest(path, body) {
  const response = await fetch(`http://${process.env.FIREBASE_AUTH_EMULATOR_HOST}/identitytoolkit.googleapis.com/v1/${path}?key=test`, {
    method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer owner' }, body: JSON.stringify(body),
  });
  if (!response.ok) throw new Error(`Auth emulator: ${await response.text()}`);
  return response.json();
}
export const findAccount = async (email) => (await authRequest('projects/demo-fma/accounts:lookup', { email: [email] })).users?.[0];

const LOCAL = ['localhost', '127.0.0.1'];
// Firebase calls these by itself: a sign-in helper on phones, and an image to test the connection. Blocked, but not a fault.
const FIREBASE_HELPERS = ['apis.google.com', 'www.google.com'];

export const test = base.extend({
  // Calls the site makes to the Google Apps Script.
  sheet: async ({}, use) => { await use([]); },
  page: async ({ page, context, sheet }, use) => {
    const problems = [];
    page.on('pageerror', (error) => problems.push(error.message));
    await context.route((url) => !LOCAL.includes(url.hostname), async (route) => {
      const request = route.request();
      const { hostname } = new URL(request.url());
      if (hostname !== 'sheet.test') {
        if (!FIREBASE_HELPERS.includes(hostname)) problems.push(`Request to the internet: ${request.url()}`);
        return route.abort();
      }
      if (request.method() === 'POST') sheet.push(request.postDataJSON());
      return route.fulfill({ headers: { 'Access-Control-Allow-Origin': '*' }, body: '' });
    });
    // The test site has no server, so its calls to api/ are answered here.
    await context.route('**/api/registration-status*', async (route) => {
      const response = await checkRegistration(new Request(route.request().url()));
      await route.fulfill({ status: response.status, contentType: 'application/json', body: await response.text() });
    });
    await use(page);
    expect(problems).toEqual([]);
  },
});
export { expect };

export const newStudent = (cohort) => ({
  fullName: 'Ada Example', email: `ada-${crypto.randomUUID()}@example.com`, phone: '07000000000', address: '1 Test Road',
  city: 'Ikeja', maritalStatus: 'Single', occupation: 'Teacher', cohort,
});

export async function addRegistration(cohort, status) {
  const student = newStudent(cohort);
  await db.collection(STUDENTS_COLLECTION).add({ ...student, status, currency: 'NGN', amountPaid: 1, registeredAt: new Date() });
  return student;
}

export async function registrations(email) {
  const found = await db.collection(STUDENTS_COLLECTION).where('email', '==', email).get();
  return found.docs.map((doc) => doc.data());
}

export async function fillRegistration(page, student) {
  await page.getByRole('radio', { name: student.cohort }).check({ force: true });
  await page.getByLabel('Full Name').fill(student.fullName);
  await page.getByLabel('Email Address').fill(student.email);
  await page.getByLabel('Phone Number').fill(student.phone);
  await page.getByLabel('Marital Status').selectOption(student.maritalStatus);
  await page.getByLabel('What do you do?').fill(student.occupation);
  await page.getByLabel('City').fill(student.city);
  await page.getByLabel('Address', { exact: true }).fill(student.address);
}

// What Paystack sends to api/paystack-webhook.js after a payment, and what the webhook sends to the spreadsheet.
export async function sendPaystackEvent(config, { reference, secret = 'test-secret' }) {
  const body = { event: 'charge.success', data: {
    reference, amount: config.amount, currency: config.currency, metadata: config.metadata,
    paid_at: OPEN_DAY.toISOString(), subaccount: { subaccount_code: PAYSTACK_SUBACCOUNT },
  } };
  const time = Math.floor(Date.now() / 1000);
  const signature = crypto.createHmac('sha512', secret).update(`${time}.${JSON.stringify(body)}`).digest('hex');
  const sheet = [];
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (url, options) => { sheet.push(JSON.parse(options.body)); return { ok: true }; };
  try {
    const { status } = await webhook(new Request('http://localhost/api/paystack-webhook', {
      method: 'POST', headers: { 'Paystack-Signature': `t=${time},v1=key1:${signature}` }, body: JSON.stringify(body),
    }));
    return { status, sheet };
  } finally {
    globalThis.fetch = realFetch;
  }
}

export async function signIn(page, path, { email, username = email, password = PASSWORD }) {
  await page.goto(path);
  await page.locator('form input').first().fill(username);
  await page.locator('input[type=password]').fill(password);
  await page.locator('[type=submit]').click();
}

export async function activate(page, { email, cohort }) {
  await page.goto('/cbt/activate');
  await page.locator('[name=email]').fill(email);
  await page.locator('label', { hasText: new RegExp(`^${cohort}$`) }).click();
  await page.locator('[name=password]').fill(PASSWORD);
  await page.locator('[name=confirmPassword]').fill(PASSWORD);
  await page.locator('[type=submit]').click();
}
