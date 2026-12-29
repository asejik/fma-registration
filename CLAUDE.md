# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## Commands

```bash
npm install       # .npmrc sets legacy-peer-deps (react-paystack does not declare React 19 support)
npm run dev       # Vite dev server on http://localhost:5173
npm run build     # production build to dist/ (vite is aliased to rolldown-vite)
npm run preview   # serve the build
npm run lint      # see caveat below
npm test          # node:test, files in tests/
npm run test:e2e  # browser tests in tests/e2e/ (Playwright; needs Chrome and Java 21 or newer)
npx playwright test --project=phone -g "marks it as paid"   # one browser test
node --test --test-name-pattern="closing date" "tests/*.test.js"   # one test
```

- `npm test` covers the cohort dates and the webhook's signature and payment checks. `npm run test:e2e` covers registering, paying, marking a UK registration as paid, activating and taking the exam. Attendance and the other admin screens have no test.
- The browser tests never use live data. `tests/e2e/vite.config.js` builds a separate copy of the site with made-up prices, Lagos and UK exams today, a stand-in for the Paystack window, and the Firebase emulators, which load `firestore.rules`. A test fails if the site calls any outside address.
- Never run bare `node --test`: it would also pick up `scripts/test-webhook.mjs`, which posts to the live results spreadsheet.
- `npm run lint` passes without checking the app: `eslint.config.js` only has rules for `*.ts`/`*.tsx`, and all components are `.jsx`.
- `npm run dev` does not serve `api/`, so `/success` keeps waiting there. Each file in that folder is a Vercel function, except names that start with `_`.
- There is one Firebase project, `fma-registration`. Local dev and everything in `scripts/` work on live data.

## Architecture

React 19 single-page app (plain JSX, Tailwind v4, no `tsconfig.json`), hosted on Vercel, talking directly to Firestore and Firebase Auth from the browser. There is no app server except the two functions in `api/`. `firestore.rules` is therefore the only real access control; route checks in components are just UX. The repo has no `firebase.json` (`firebase.test.json` is only for the browser tests), so editing `firestore.rules` changes nothing until the rules are deployed separately.

`src/App.jsx` holds all routes. Three mostly independent features share `src/services/firebase.js`:

### Registration (`/`, `/register`, `/dashboard`)

- `src/data/cohorts.js` is the single source for the 2027 cohorts: dates, exam days, prices, closing dates, 2027 collection names and Paystack subaccount. The site and the webhook both read it. `registrationStatus()` decides if a cohort is open. A cohort stays shut while its `price` is `null`, even after the opening date.
- 2027 registrations go to `students_2027`. The `students` and `registrations` collections hold 2026 data. Do not mix them.
- **Nigeria (Paystack)**: the browser saves nothing. `api/paystack-webhook.js` is the only writer. It checks the signature, subaccount, currency and amount, saves with `firebase-admin` (which bypasses the rules), then calls the Google Apps Script. Any 500 makes Paystack retry, and `processed: true` stops repeats. A payment below the price is saved as `status: 'review'` and gets no email. `/success?reference=` asks `api/registration-status.js` until the webhook has saved the payment, and only then says "YOU ARE IN!". The registration page asks the same function before it opens Paystack, so nobody pays while a Vercel setting is missing.
- **UK (bank transfer)**: the browser creates a `status: 'pending'` document, the only write the rules allow the public, then goes to `/uk-success`, which shows the payment reference "FMA" plus the name. The admin marks it as paid in `/dashboard`, which sends no email.
- The Google Apps Script (spreadsheet row and emails) is not in this repo.
- `/dashboard` has no login of its own. It needs an admin session from `/cbt/admin-login`.
- `RegistrationForm.jsx` (the old waitlist, `registrations` collection) and `src/pages/LoginPage.jsx` are not used.

### CBT exam portal (`/cbt/*`)

Uses its own 2027 collections, keyed by Auth UID: `cbt_users_2027` (profile, `hasTakenExam`), `cbt_progress_2027` (questions, answers, deadline), `cbt_results_2027` (cannot be updated once created). The same names without `_2027` hold 2026 data, which the site no longer shows.

- **Access**: only students with `status: 'paid'` in `students_2027` can take the exam. The rules let a signed-in user read a registration only when it is paid and has their email, so every lookup must filter on both `email` and `status`.
- **Activation**: `CbtActivatePage` creates the Auth account first, because the rules require sign-in to read the registration. It deletes the account again if there is no match.
- **Returning 2026 students** already have an Auth account, so they log in instead of activating. `CbtWelcomePage` builds a missing profile from the registration; `CbtExamPage` sends users without a profile there.
- **Exam day**: a new attempt can start only on the cohort's `examDate` (`examStatus()`), checked only in the browser. Deleting a result in the admin dashboard allows a retake on that day only.
- **Exam**: scoring happens in the browser. The timer runs from an absolute deadline saved in the progress document, so throttled tabs and refreshes do not change the time left. An attempt reopened after its deadline is submitted at once with the saved answers. Interval callbacks read state through refs (`submitExamRef`, `answersRef`) to avoid submitting stale answers. If saving the result fails, the student sees a message with a Submit button that sends the same answers, and cannot go back to the questions.
- **Questions**: `src/data/cbtQuestions.js`. UK students do not get FMA 510 questions.
- **Lost connection**: Firestore writes never fail while offline, they wait. Any page that waits for a write needs `ConnectionNotice`, or people see an endless spinner.
- Changing the exam length means editing `TOTAL_TIME_SECONDS` in `CbtExamPage` and the rules text in `CbtWelcomePage`.

### Attendance (`/attendance`, and a tab in `/cbt/admin`)

- Ilorin only, on `ATTENDANCE_DAYS` in `cohorts.js`. The public form needs no login. It checks that today is a training day, that the admin has opened that day's window (`attendance_windows/{YYYY-MM-DD}`), and that the device is within 100 m of the academy. These checks run only in the browser.
- `attendance_students_2027` is the source of truth for names. It starts empty; the admin fills it with the Import Registered button (paid Ilorin registrations) or by hand.
- Records match students by exact name, not by ID.

## Values repeated across files

- Admin email `admin@fma.com`: `firestore.rules` and `ADMIN_EMAIL` in `src/services/firebase.js`. The admin types the username `admin`, which stands for this email.
- Cohort names (`Lagos`, `UK`, `Ilorin`, `Abuja`) are plain strings compared throughout the app

## Environment variables

`VITE_FIREBASE_*` (six values) and `VITE_PAYSTACK_PUBLIC_KEY`, plus three separate Google Apps Script URLs that are easy to confuse:

- `VITE_REGISTRATION_SHEET_URL`: registrations. The webhook reads it too, so it must be set in Vercel.
- `VITE_GOOGLE_SHEETS_WEBHOOK_URL`: backup of exam results
- `VITE_GOOGLE_SHEET_URL`: old waitlist form only

The webhook also needs, in Vercel only, `PAYSTACK_WEBHOOK_SECRET` (Paystack's webhook signing secret, `whsec_…`) and `FIREBASE_SERVICE_ACCOUNT` (the service account key JSON on one line). Without either it returns 500 and saves nothing. If `PAYSTACK_WEBHOOK_SECRET` is not set, the older `PAYSTACK_SECRET_KEY` works too, but that key can also move money. The `VITE_EMAILJS_*` variables in the README are not used.

## Scripts

`scripts/*.mjs` are one-off admin tools run with `node scripts/<name>.mjs`. They use the client SDK with the config inlined, not `firebase-admin`, so the Firestore rules apply to them. `create-admin` and the `check-results*` scripts sign in as the admin and need `FMA_ADMIN_PASSWORD` from `.env`: `node --env-file=.env scripts/check-results.mjs`. Do not add a `VITE_` prefix to that name, because Vite can put `VITE_*` values in the public bundle. The scripts work on 2026 data. The ones that touch `students` signed out (such as `register-*`) stop working once the current rules are published, because `students` is admin only. `delete-test-accounts` is the exception to the client SDK: it uses `firebase-admin` and needs `FIREBASE_SERVICE_ACCOUNT` in `.env`.

## Design and wording

- `docs/DESIGN.md` has the design rules ("Hall"), and `src/index.css` has the colours and fonts. The home, registration, success, not-found and student exam pages use them, inside `HallPage`. Attendance, the admin pages and `/dashboard` still have the 2026 look.
- The owner wants the 2026 texts kept word for word. They are on `main` at `5af9505`. Never reword them or add slogans.

## Conventions (from `.cursorrules`)

- Functional components in `.jsx`. Use Tailwind v4 utilities in JSX, never `@apply`. Use `lucide-react` for icons.
- Modular Firebase SDK imports only, never `firebase/compat`.
- `.cursorrules` also asks for named exports and `React.lazy` on heavy routes. Existing components use default exports and nothing is lazy-loaded.
- The README lists `src/hooks`, `src/utils`, `src/context`, `tailwind.config.js` and `tsconfig.json`. None of them exist.
