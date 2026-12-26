import { CBT_PROGRESS, CBT_RESULTS, CBT_USERS } from '../../src/data/cohorts.js';
import { ADMIN, PASSWORD, activate, addRegistration, authRequest, db, expect, findAccount, signIn, test } from './helpers.js';

const read = async (collection, uid) => (await db.collection(collection).doc(uid).get()).data();

// Activates a new paid student and signs in. Returns the welcome page.
async function enterPortal(page, cohort) {
  const student = await addRegistration(cohort, 'paid');
  await activate(page, student);
  await expect(page.getByText('Account Activated!')).toBeVisible();
  await page.waitForURL('**/cbt/login');
  await signIn(page, '/cbt/login', student);
  await page.waitForURL('**/cbt/welcome');
  return { ...student, uid: (await findAccount(student.email)).localId };
}

async function startExam(page, uid) {
  await page.getByRole('button', { name: 'Start Exam' }).click();
  await expect(page.getByText('Question 1 of 60')).toBeVisible();
  return read(CBT_PROGRESS, uid);
}

const wrong = (question) => 'ABCD'[('ABCD'.indexOf(question.answer) + 1) % question.options.length];

async function answer(page, question, letter) {
  const option = question.options['ABCD'.indexOf(letter)];
  await page.locator('fieldset label').filter({ has: page.getByText(option, { exact: true }) }).click();
}

async function submit(page) {
  await page.locator('header').getByRole('button').click();
  await page.getByRole('button', { name: 'Yes, Submit' }).click();
  await page.waitForURL('**/cbt/results-submitted');
}

test('a paid student takes the exam, refreshes, and the right score is saved', async ({ page, sheet, browser }) => {
  const student = await enterPortal(page, 'Lagos');
  const { questions, deadline } = await startExam(page, student.uid);
  expect(new Set(questions.map((q) => q.id)).size).toBe(60);
  expect(Math.abs(deadline - Date.now() - 25 * 60 * 1000), '25 minutes').toBeLessThan(15_000);

  await answer(page, questions[0], questions[0].answer);
  await page.getByRole('button', { name: 'Next' }).click();
  await answer(page, questions[1], wrong(questions[1]));
  const saved = { [questions[0].id]: questions[0].answer, [questions[1].id]: wrong(questions[1]) };
  await expect.poll(async () => (await read(CBT_PROGRESS, student.uid)).answers, { timeout: 25_000 }).toEqual(saved);

  await page.reload();
  await expect(page.getByText('2 / 60 answered')).toBeVisible();
  expect(await read(CBT_PROGRESS, student.uid)).toMatchObject({ deadline, questions });
  const [minutes, seconds] = (await page.locator('header').innerText()).match(/(\d\d):(\d\d)/).slice(1).map(Number);
  expect(Math.abs(minutes * 60 + seconds - (deadline - Date.now()) / 1000), 'a refresh must not change the time left').toBeLessThan(5);

  // Submitted before the next automatic save, so this also checks that the last answers count.
  await page.getByTitle('Question 3', { exact: true }).click();
  await answer(page, questions[2], wrong(questions[2]));
  await answer(page, questions[2], questions[2].answer);
  await submit(page);

  const result = {
    fullName: student.fullName, email: student.email, cohort: 'Lagos', score: 2, totalQuestions: 60, autoSubmitted: false,
    answers: { ...saved, [questions[2].id]: questions[2].answer },
  };
  expect(await read(CBT_RESULTS, student.uid)).toMatchObject(result);
  await expect.poll(async () => (await read(CBT_USERS, student.uid)).hasTakenExam).toBe(true);
  expect(sheet).toMatchObject([{ email: student.email, score: 2, total: 60 }]);

  await page.goto('/cbt/exam');
  await page.waitForURL('**/cbt/results-submitted');

  const adminPage = await browser.newPage();
  await signIn(adminPage, '/cbt/admin-login', ADMIN);
  await expect(adminPage.getByRole('row', { name: student.email })).toContainText('2/ 60');
  await adminPage.close();
});

test('when the time is over, the saved answers are submitted', async ({ page }) => {
  const student = await enterPortal(page, 'Lagos');
  const { questions } = await startExam(page, student.uid);
  await page.goto('about:blank');
  const answers = { [questions[0].id]: questions[0].answer };
  await db.collection(CBT_PROGRESS).doc(student.uid).update({ answers, deadline: Date.now() - 1000 });
  await page.goto('/cbt/exam');
  await page.waitForURL('**/cbt/results-submitted');
  expect(await read(CBT_RESULTS, student.uid)).toMatchObject({ score: 1, autoSubmitted: true, answers });
});

test('when submitting fails, the student can submit the same answers again', async ({ page }) => {
  const student = await enterPortal(page, 'Lagos');
  const { questions } = await startExam(page, student.uid);
  await answer(page, questions[0], questions[0].answer);

  // The rules refuse a second result, so this makes the first try fail.
  const result = db.collection(CBT_RESULTS).doc(student.uid);
  await result.set({ score: 0 });
  await page.locator('header').getByRole('button').click();
  await page.getByRole('button', { name: 'Yes, Submit' }).click();
  await expect(page.getByText('Please check your connection and tap Submit again.')).toBeVisible();

  await result.delete();
  await page.getByRole('button', { name: 'Submit' }).click();
  await page.waitForURL('**/cbt/results-submitted');
  expect(await read(CBT_RESULTS, student.uid)).toMatchObject({ score: 1, autoSubmitted: false });
});

test('UK students get no FMA 510 questions', async ({ page }) => {
  const student = await enterPortal(page, 'UK');
  const { questions } = await startExam(page, student.uid);
  expect(questions).toHaveLength(60);
  expect(questions.filter((q) => q.course === 'FMA 510')).toEqual([]);
});

test('on any day but the exam day, the exam cannot be started', async ({ page }) => {
  const student = await enterPortal(page, 'Ilorin');
  await expect(page.getByText('Exam Not Open Yet')).toBeVisible();
  await expect(page.getByRole('button', { name: 'Start Exam' })).toHaveCount(0);
  await page.goto('/cbt/exam');
  await expect(page.getByText('Exam Not Open', { exact: true })).toBeVisible();
  expect(await read(CBT_PROGRESS, student.uid)).toBeUndefined();
});

test('a person who has not paid cannot activate, and no account is left behind', async ({ page }) => {
  const student = await addRegistration('UK', 'pending');
  await activate(page, student);
  await expect(page.getByText('No paid registration found')).toBeVisible();
  expect(await findAccount(student.email)).toBeUndefined();
});

test('a student cannot change a submitted score', async ({ page }) => {
  const student = await enterPortal(page, 'Lagos');
  await startExam(page, student.uid);
  await submit(page);

  // Sends the change straight to the database, as someone with the browser tools could.
  const { idToken } = await authRequest('accounts:signInWithPassword', { email: student.email, password: PASSWORD, returnSecureToken: true });
  const change = await fetch(`http://${process.env.FIRESTORE_EMULATOR_HOST}/v1/projects/demo-fma/databases/(default)/documents/${CBT_RESULTS}/${student.uid}?updateMask.fieldPaths=score`, {
    method: 'PATCH', headers: { Authorization: `Bearer ${idToken}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({ fields: { score: { integerValue: 60 } } }),
  });
  expect(change.status).toBe(403);
  expect((await read(CBT_RESULTS, student.uid)).score).toBe(0);
});
