import test from 'node:test';
import assert from 'node:assert/strict';
import crypto from 'node:crypto';
import { ATTENDANCE_DAYS, COHORTS, examStatus, findCohort, nextCohort, registrationStatus } from '../src/data/cohorts.js';
import { isFromPaystack, toStudent } from '../api/paystack-webhook.js';
import { GET as checkRegistration } from '../api/registration-status.js';

const at = (iso) => Date.parse(iso);
const lagos = { ...findCohort('Lagos'), price: 1000, closesAt: '2027-02-26T23:59:59+01:00' };

test('a cohort opens on January 4 Nigerian time and closes on its closing date', () => {
  assert.equal(registrationStatus(lagos, at('2027-01-03T23:59:59+01:00')), 'upcoming');
  assert.equal(registrationStatus(lagos, at('2027-01-04T00:00:00+01:00')), 'open');
  assert.equal(registrationStatus(lagos, at('2027-02-26T23:59:59+01:00')), 'closed');
});

test('a cohort without a price never opens', () => {
  assert.equal(registrationStatus({ ...lagos, price: null }, at('2027-01-10T00:00:00+01:00')), 'upcoming');
});

test('the countdown moves to the next cohort when one starts', () => {
  assert.equal(nextCohort(at('2027-03-07T08:59:59+01:00')).name, 'Lagos');
  assert.equal(nextCohort(at('2027-03-07T09:00:00+01:00')).name, 'UK');
  assert.equal(nextCohort(at('2027-12-01T00:00:00+01:00')).name, 'Abuja');
});

test('without a closing date, registration closes when the cohort starts', () => {
  const cohort = { ...lagos, closesAt: null };
  assert.equal(registrationStatus(cohort, at('2027-03-07T08:59:59+01:00')), 'open');
  assert.equal(registrationStatus(cohort, at(cohort.startsAt)), 'closed');
});

test('only a full payment in the right currency counts as paid', (t) => {
  const cohort = findCohort('Lagos');
  const original = cohort.price;
  cohort.price = 1000;
  t.after(() => { cohort.price = original; });

  const payment = { reference: 'ref1', amount: 100000, currency: 'NGN', paid_at: '2027-01-05T10:00:00.000Z', metadata: { email: 'a@b.com', cohort: 'Lagos', status: 'paid', referrer: 'x' } };
  assert.equal(toStudent(payment).status, 'paid');
  assert.equal(toStudent(payment).amountPaid, 1000);
  assert.equal(toStudent(payment).referrer, undefined);
  assert.equal(toStudent({ ...payment, amount: 99999 }).status, 'review');
  assert.equal(toStudent({ ...payment, currency: 'GHS' }).status, 'review');
  assert.equal(toStudent({ ...payment, metadata: { ...payment.metadata, cohort: 'Nowhere' } }).status, 'review');
  assert.equal(toStudent({ ...payment, metadata: { ...payment.metadata, cohort: COHORTS[3].name } }).status, 'review');
});

test('the exam can only be started on the exam day, Nigerian time', () => {
  const cohort = findCohort('Lagos');
  assert.equal(examStatus(cohort, at('2027-03-12T23:59:59+01:00')), 'upcoming');
  assert.equal(examStatus(cohort, at('2027-03-13T00:00:00+01:00')), 'open');
  assert.equal(examStatus(cohort, at('2027-03-13T23:59:59+01:00')), 'open');
  assert.equal(examStatus(cohort, at('2027-03-14T00:00:00+01:00')), 'closed');
});

test('Ilorin attendance runs from the first training day to the exam day', () => {
  const ilorin = findCohort('Ilorin');
  assert.equal(ATTENDANCE_DAYS[0], ilorin.startsAt.slice(0, 10));
  assert.equal(ATTENDANCE_DAYS.at(-1), ilorin.examDate);
});

test('the webhook accepts only events signed by Paystack', (t) => {
  t.after(() => { delete process.env.PAYSTACK_WEBHOOK_SECRET; delete process.env.PAYSTACK_SECRET_KEY; });
  const body = '{"event": "charge.success"}';
  const now = at('2027-01-05T10:00:00Z');
  const sign = (secret, text) => crypto.createHmac('sha512', secret).update(text).digest('hex');
  const check = (headers, text = body) => isFromPaystack(text, new Headers(headers), now);
  const signed = (secret, seconds = now / 1000) => `t=${seconds},v1=key1:${sign(secret, `${seconds}.${body}`)}`;

  process.env.PAYSTACK_SECRET_KEY = 'sk_test';
  const old = { 'x-paystack-signature': sign('sk_test', body) };
  assert.equal(check(old), true);
  assert.equal(check({ 'x-paystack-signature': sign('wrong', body) }), false);
  assert.equal(check({}), false);

  process.env.PAYSTACK_WEBHOOK_SECRET = 'whsec_test';
  assert.equal(check({ 'paystack-signature': signed('whsec_test') }), true);
  assert.equal(check({ 'paystack-signature': `${signed('whsec_old')},${signed('whsec_test').split(',')[1]}` }), true);
  assert.equal(check({ 'paystack-signature': signed('whsec_test') }, `${body} `), false);
  assert.equal(check({ 'paystack-signature': signed('wrong') }), false);
  assert.equal(check({ 'paystack-signature': signed('whsec_test', now / 1000 - 301) }), false);
  assert.equal(check({ 'paystack-signature': signed('whsec_test').split(',')[1] }), false);
  assert.equal(check(old), false);
});

test('the site is told when payments cannot be saved', async (t) => {
  const names = ['PAYSTACK_WEBHOOK_SECRET', 'FIREBASE_SERVICE_ACCOUNT', 'VITE_REGISTRATION_SHEET_URL'];
  t.after(() => names.forEach((name) => { delete process.env[name]; }));
  const status = async (query = '') => (await checkRegistration(new Request(`http://localhost/api/registration-status${query}`))).status;

  for (const name of names) {
    assert.equal(await status(), 503);
    process.env[name] = 'x';
  }
  assert.equal(await status(), 200);
  assert.equal(await status('?reference=a/b'), 400);
});
