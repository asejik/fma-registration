import crypto from 'node:crypto';
import { COHORTS } from '../../src/data/cohorts.js';
import {
  ADMIN, OPEN_DAY, activate, expect, fillRegistration, newStudent, registrations, sendPaystackEvent, signIn, test,
} from './helpers.js';
import { PRICES } from './prices.js';

test('before opening day, the site shows the date and no form', async ({ page }) => {
  await page.clock.setFixedTime(new Date('2027-01-03T23:59:00+01:00'));
  await page.goto('/');
  for (const { name } of COHORTS) await expect(page.getByRole('button', { name: name.toUpperCase() })).toBeVisible();
  await expect(page.getByText('Registration opens January', { exact: true }).first()).toBeVisible();
  await page.goto('/register');
  await expect(page.getByText('Registration opens January', { exact: true })).toBeVisible();
  await expect(page.locator('form')).toHaveCount(0);
});

for (const cohort of ['Lagos', 'Ilorin', 'Abuja']) {
  test(`${cohort}: registering and paying saves one paid registration`, async ({ page }) => {
    const student = newStudent(cohort);
    await page.clock.setFixedTime(OPEN_DAY);
    await page.goto(`/register?cohort=${cohort}`);
    await expect(page.getByRole('radio', { name: cohort })).toBeChecked();
    await fillRegistration(page, { ...student, email: student.email.toUpperCase() });
    await page.getByRole('button', { name: `PAY ₦${PRICES[cohort].toLocaleString('en')}` }).click();
    await expect(page.getByRole('heading', { name: 'Confirming your payment' })).toBeInViewport();

    const request = await page.evaluate(() => window.paystackRequest);
    expect(request).toMatchObject({ email: student.email, amount: PRICES[cohort] * 100, currency: 'NGN', metadata: student });
    expect(await registrations(student.email), 'the browser must not save it').toEqual([]);

    const { reference } = request;
    expect((await sendPaystackEvent(request, { reference, secret: 'wrong' })).status).toBe(401);
    expect(await registrations(student.email), 'a false signature must save nothing').toEqual([]);
    await expect(page.getByRole('heading', { name: 'YOU ARE IN!' })).toHaveCount(0);

    const first = await sendPaystackEvent(request, { reference });
    expect(first.status).toBe(200);
    expect(first.sheet).toHaveLength(1);
    await expect(page.getByRole('heading', { name: 'YOU ARE IN!' })).toBeVisible();
    const again = await sendPaystackEvent(request, { reference });
    expect(again).toEqual({ status: 200, sheet: [] });

    const saved = await registrations(student.email);
    expect(saved).toHaveLength(1);
    expect(saved[0]).toMatchObject({ ...student, status: 'paid', amountPaid: PRICES[cohort], currency: 'NGN' });
  });
}

test('a payment below the price does not say YOU ARE IN!', async ({ page }) => {
  await page.clock.setFixedTime(OPEN_DAY);
  await page.goto('/register?cohort=Lagos');
  await fillRegistration(page, newStudent('Lagos'));
  await page.getByRole('button', { name: 'PAY' }).click();
  await expect(page.getByRole('heading', { name: 'Confirming your payment' })).toBeVisible();
  const request = await page.evaluate(() => window.paystackRequest);
  await sendPaystackEvent({ ...request, amount: 100 }, request);
  await expect(page.getByRole('heading', { name: 'Payment received' })).toBeVisible();
  await expect(page.getByText(request.reference)).toBeVisible();
});

test('no payment is taken while it could not be saved', async ({ page, context }) => {
  await context.route('**/api/registration-status*', (route) => route.fulfill({ status: 503 }));
  await page.clock.setFixedTime(OPEN_DAY);
  await page.goto('/register?cohort=Lagos');
  await fillRegistration(page, newStudent('Lagos'));
  await page.getByRole('button', { name: 'PAY' }).click();
  await expect(page.getByText('You have not been charged.')).toBeVisible();
  expect(await page.evaluate(() => window.paystackRequest)).toBeUndefined();
});

test('UK: the form saves one pending registration, and the admin marks it as paid', async ({ page, sheet, browser }) => {
  const student = newStudent('UK');
  await page.clock.setFixedTime(OPEN_DAY);
  await page.goto('/register');
  await fillRegistration(page, student);
  await page.getByRole('button', { name: `SUBMIT REGISTRATION (£${PRICES.UK})` }).click();
  await expect(page.getByRole('heading', { name: 'APPLICATION RECEIVED' })).toBeInViewport();
  await expect(page.getByText(`a payment of £${PRICES.UK} to the account below`)).toBeVisible();
  await expect(page.getByText(`FMA ${student.fullName}`)).toBeVisible();

  const pending = { ...student, status: 'pending', amountPaid: PRICES.UK, currency: 'GBP', paymentReference: 'PENDING_TRANSFER' };
  expect(await registrations(student.email)).toMatchObject([pending]);
  expect(sheet).toMatchObject([pending]);

  const adminPage = await browser.newPage();
  await signIn(adminPage, '/cbt/admin-login', ADMIN);
  await adminPage.waitForURL('**/cbt/admin');
  await adminPage.goto('/dashboard');
  adminPage.on('dialog', (dialog) => dialog.accept());
  await adminPage.getByRole('row', { name: student.email }).getByRole('button', { name: 'Mark as paid' }).click();
  await expect.poll(async () => (await registrations(student.email))[0].status).toBe('paid');
  await adminPage.close();

  await page.clock.setFixedTime(new Date());
  await activate(page, student);
  await expect(page.getByText('Account Activated!')).toBeVisible();
});

test('UK: a registration sent without a connection is saved once, when the connection returns', async ({ page, context }) => {
  const student = newStudent('UK');
  await page.clock.setFixedTime(OPEN_DAY);
  await page.goto('/register');
  await fillRegistration(page, student);
  await context.setOffline(true);
  await page.getByRole('button', { name: 'SUBMIT REGISTRATION' }).click();
  await expect(page.getByText('You are offline.')).toBeVisible();
  await context.setOffline(false);
  await expect(page.getByRole('heading', { name: 'APPLICATION RECEIVED' })).toBeVisible({ timeout: 40_000 });
  expect(await registrations(student.email)).toHaveLength(1);
});

test('a mistyped address shows a page with links to the site', async ({ page }) => {
  for (const address of ['/registre', '/cbt/logn']) {
    await page.goto(address);
    await expect(page.getByRole('heading', { name: 'Page not found' })).toBeVisible();
  }
  const main = page.getByRole('main');
  await expect(main.getByRole('link', { name: 'Back to Home' })).toHaveAttribute('href', '/');
  await expect(main.getByRole('link', { name: 'Register Now' })).toHaveAttribute('href', '/register');
  await main.getByRole('link', { name: 'Participant Login' }).click();
  await expect(page.getByRole('heading', { name: 'Participant Login' })).toBeVisible();
});
