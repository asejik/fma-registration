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
node --test --test-name-pattern="closing date" "tests/*.test.js"   # one test
```

- Tests cover only the registration dates and the webhook's payment check. For components, `npm run build` is the only automated check.
- Never run bare `node --test`: it would also pick up `scripts/test-webhook.mjs`, which posts to the live results spreadsheet.
- `npm run lint` passes without checking the app: `eslint.config.js` only has rules for `*.ts`/`*.tsx`, and all components are `.jsx`.
- `npm run dev` does not serve `api/`. That folder is a Vercel serverless function.
- There is one Firebase project, `fma-registration`. Local dev and everything in `scripts/` work on live data.

## Architecture

React 19 single-page app (plain JSX, Tailwind v4, no `tsconfig.json`), hosted on Vercel, talking directly to Firestore and Firebase Auth from the browser. There is no app server except the Paystack webhook. `firestore.rules` is therefore the only real access control; route checks in components are just UX. The repo has no `firebase.json`, so editing `firestore.rules` changes nothing until the rules are deployed separately.

`src/App.jsx` holds all routes. Three mostly independent features share `src/services/firebase.js`:

### Registration (`/`, `/register`, `/dashboard`)

- `src/data/cohorts.js` is the single source for the 2027 cohorts: dates, prices, closing dates, collection name and Paystack subaccount. The homepage, `/register`, `/uk-success`, `/dashboard` and the webhook all read it. `registrationStatus()` decides if a cohort is open. A cohort stays shut while its `price` is `null`, even after the opening date.
- 2027 registrations go to `students_2027`. The `students` and `registrations` collections hold 2026 data. Do not mix them.
- **Nigeria (Paystack)**: the browser saves nothing. `api/paystack-webhook.js` is the only writer. It checks the signature, subaccount, currency and amount, saves with `firebase-admin` (which bypasses the rules), then calls the Google Apps Script. Any 500 makes Paystack retry, and `processed: true` stops repeats. A payment below the price is saved as `status: 'review'` and gets no email.
- **UK (bank transfer)**: the browser creates a `status: 'pending'` document, the only write the rules allow the public, then goes to `/uk-success`. Nothing in the app marks it as paid; that is done by hand in Firestore.
- The Google Apps Script (spreadsheet row and emails) is not in this repo.
- `/dashboard` has no login of its own. It needs an admin session from `/cbt/admin-login`.
- `RegistrationForm.jsx` (the old waitlist, `registrations` collection) and `src/pages/LoginPage.jsx` are not used.

### CBT exam portal (`/cbt/*`)

Still on 2026 data: it looks students up in `students`, and its cohort lists do not include Abuja.

Collections are keyed by Auth UID: `cbt_users` (profile, `hasTakenExam`), `cbt_progress` (questions, answers, deadline), `cbt_results` (cannot be updated once created).

- **Activation**: `CbtActivatePage` creates the Auth account first, because the rules require sign-in to read `students`. It then looks up the student by email and cohort, and deletes the account again if there is no match. The lookup uses a lowercased email. 2026 registrations were saved as typed, so mixed-case ones do not match; 2027 ones are saved in lowercase.
- **Profile recovery**: `CbtWelcomePage` and `CbtExamPage` each rebuild a missing `cbt_users` document from `students`. Keep the two copies in step.
- **Exam**: scoring happens in the browser. The timer runs from an absolute deadline saved in `cbt_progress`, so throttled tabs and refreshes do not change the time left. Interval callbacks read state through refs (`submitExamRef`, `answersRef`) to avoid submitting stale answers.
- **The portal is currently closed.** `CbtExamPage` only resumes an existing `cbt_progress` document and no longer creates one, and `CbtWelcomePage` shows a closed banner. Commit `5af9505` made this change; reopening means restoring what it removed. Until then, deleting a result in the admin dashboard does not give the student a retake, because it also deletes their progress.
- **Questions**: `src/data/cbtQuestions.js`. UK students do not get FMA 510 questions.
- Changing the exam length means editing `TOTAL_TIME_SECONDS` in `CbtExamPage` and the rules text in `CbtWelcomePage`.

### Attendance (`/attendance`, and a tab in `/cbt/admin`)

- Still set to the 2026 Ilorin dates. Ilorin only. The public form needs no login. It checks that today is a training day, that the admin has opened that day's window (`attendance_windows/{YYYY-MM-DD}`), and that the device is within 100 m of the academy. These checks run only in the browser.
- `attendance_students` is the source of truth for names. `src/data/attendanceStudents.js` only seeds it when it is empty, so editing that file does not change the live list.
- Records match students by exact name, not by ID.

## Values repeated across files

- Admin email `admin@fma.com`: `firestore.rules`, `CbtAdminLoginPage.jsx`, `CbtAdminDashboard.jsx`
- `TRAINING_DAYS`: `AttendancePage.jsx`, `AttendanceAdminTab.jsx`
- Cohort names (`Lagos`, `Ilorin`, `UK`) are plain strings compared throughout the app

## Environment variables

`VITE_FIREBASE_*` (six values) and `VITE_PAYSTACK_PUBLIC_KEY`, plus three separate Google Apps Script URLs that are easy to confuse:

- `VITE_REGISTRATION_SHEET_URL`: registrations. The webhook reads it too, so it must be set in Vercel.
- `VITE_GOOGLE_SHEETS_WEBHOOK_URL`: backup of exam results
- `VITE_GOOGLE_SHEET_URL`: old waitlist form only

The webhook also needs, in Vercel only, `PAYSTACK_SECRET_KEY` and `FIREBASE_SERVICE_ACCOUNT` (the service account key JSON on one line). Without either it returns 500 and saves nothing. The `VITE_EMAILJS_*` variables in the README are not used.

## Scripts

`scripts/*.mjs` are one-off admin tools run with `node scripts/<name>.mjs`. They use the client SDK with the config inlined, not `firebase-admin`, so the Firestore rules apply to them. `create-admin` and the `check-results*` scripts sign in as the admin and need `FMA_ADMIN_PASSWORD` from `.env`: `node --env-file=.env scripts/check-results.mjs`. Do not add a `VITE_` prefix to that name, because Vite can put `VITE_*` values in the public bundle. The `register-*` scripts run signed out: they can add new students, but re-running them fails for students who already exist, despite what their comments say.

## Conventions (from `.cursorrules`)

- Functional components in `.jsx`. Use Tailwind v4 utilities in JSX, never `@apply`. Use `lucide-react` for icons.
- Modular Firebase SDK imports only, never `firebase/compat`.
- `.cursorrules` also asks for named exports and `React.lazy` on heavy routes. Existing components use default exports and nothing is lazy-loaded.
- The README lists `src/hooks`, `src/utils`, `src/context`, `tailwind.config.js` and `tsconfig.json`. None of them exist.
