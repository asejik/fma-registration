import { ADMIN, expect, signIn, test } from './helpers.js';

const NEAR = { latitude: 8.48115, longitude: 4.61308 };
const FAR = { latitude: 8.49, longitude: 4.61308 };

test.use({ timezoneId: 'Africa/Lagos', permissions: ['geolocation'], geolocation: FAR });

test('the admin opens a day, a student marks attendance, and the admin corrects it', async ({ page, context, browser }, info) => {
  // Both browsers share one database, so each has its own day.
  const day = info.project.name === 'phone' ? '2027-07-26' : '2027-07-27';
  const label = info.project.name === 'phone' ? 'Mon, 26 Jul' : 'Tue, 27 Jul';
  const name = `Ada ${crypto.randomUUID()}`;

  const admin = await browser.newPage();
  admin.on('dialog', (dialog) => dialog.accept());
  await signIn(admin, '/cbt/admin-login', ADMIN);
  await admin.getByRole('button', { name: 'Attendance', exact: true }).click();

  await admin.getByRole('button', { name: `Set ${label}` }).click();
  await admin.keyboard.press('Escape');
  await expect(admin.getByRole('dialog')).toHaveCount(0);
  await expect(admin.getByRole('button', { name: `Set ${label}` })).toBeFocused();
  await admin.getByRole('button', { name: `Set ${label}` }).click();
  await admin.getByLabel('Open Time (WAT)').fill('08:00');
  await admin.getByLabel('Close Time (WAT)').fill('09:00');
  await admin.getByRole('button', { name: 'Save Window' }).click();
  await expect(admin.getByRole('button', { name: `Edit ${label}` })).toBeVisible();

  await admin.getByRole('button', { name: 'Add Student' }).click();
  await admin.getByLabel('Full name').fill(name);
  await admin.keyboard.press('Enter');
  const cell = admin.getByRole('button', { name: `${name}, ${label}` });
  await expect(cell).toHaveAccessibleName(/Absent/);

  await page.clock.setFixedTime(new Date(`${day}T08:30:00+01:00`));
  await page.goto('/attendance');
  await page.getByRole('button', { name: 'Your Name' }).click();
  await page.getByLabel('Search name').fill(name);
  await page.getByRole('button', { name, exact: true }).click();
  await page.getByRole('button', { name: 'Mark Attendance' }).click();
  await expect(page.getByText('Outside Allowed Radius')).toBeVisible();
  await context.setGeolocation(NEAR);
  await page.getByRole('button', { name: 'Mark Attendance' }).click();
  await expect(page.getByRole('heading', { name: 'Attendance Recorded!' })).toBeVisible();

  await admin.reload();
  await admin.getByRole('button', { name: 'Attendance', exact: true }).click();
  await expect(cell).toHaveAccessibleName(/Present · 8:30/);
  await cell.click();
  await expect(cell).toHaveAccessibleName(/Absent/);
  await cell.click();
  await expect(cell).toHaveAccessibleName(/Present .*\(admin\)/);
  await admin.getByRole('button', { name: `Remove student: ${name}` }).click();
  await expect(cell).toHaveCount(0);
  await admin.close();
});
