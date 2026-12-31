# FINDINGS REGISTER: Freedom Ministry Academy registration site

Every audit adds its findings here, and every fix marks them FIXED. Rows are never deleted.

| ID | Title | Severity | Source (audit + date) | Status | Found | Closed | Notes |
|----|-------|----------|-----------------------|--------|-------|--------|-------|
| P09-01 | Exam submission and UK registration wait forever, without a message, when the connection drops | HIGH | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | `ConnectionNotice.jsx`, used by the exam, UK registration and also attendance, which had the same fault. Tested offline, with a stalled connection, and after reconnecting. |
| P09-02 | Admin pages show zero registrations or results when the data could not be loaded | MEDIUM | P09 2026-12-25 | OPEN | 2026-12-25 | | |
| P09-03 | UK bank details appear once, and the copy buttons give no sign that they worked | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-28 | The copy buttons show "Copied" or "Copy failed". The page asks people to save it, and the reference is "FMA" plus the name, cut to the 18 characters UK banks accept. |
| P09-04 | On a phone the admin cannot see payment status without scrolling sideways, and attendance rows overlap | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | Below 1280px each registration and result is a small block with the status in view. The register shows the seven days under each name. |
| P09-05 | "YOU ARE IN!" appears before the payment is confirmed, and for anyone who opens the address | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-28 | The page waits until the webhook has saved the payment. Without a payment reference it goes to the home page. Covered by browser tests. |
| P09-06 | Registration form has no visible labels and no autofill hints | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | Page rebuilt in Hall: visible labels, autofill hints, cohort first, errors on the page. Not changed, waiting for the owner because they change the texts: no choice for widowed or divorced people, and no hint for the phone format. Typed answers are still lost on refresh. |
| P09-07 | Home page: the main blue "button" cannot be clicked, and slide text overlaps at every change | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | Home page rebuilt without the slideshow. A button appears only when it can be used. Tested at 320, 360, 820 and 1366px. |
| P09-08 | Text contrast is too low on 12 of 20 screens at phone size | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | All pages now use the Hall colours and were checked with axe: exam pages at four widths, attendance and admin at five. |
| P09-09 | Pop-up windows cannot be closed with Escape and let the keyboard go behind them | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | All pop-ups use `<dialog>`. The admin ones share `src/components/Popup.jsx`. |
| P09-10 | Buttons and fields without names, and exam answers that do not announce which is selected | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | Student exam, attendance and admin pages: named buttons, labelled fields, sortable columns are buttons. |
| P09-11 | Home slideshow cannot be paused, and its content is cut off at 200% zoom | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | Slideshow removed. |
| P09-12 | Home page does not say what a new student needs to know | MEDIUM | P09 2026-12-25 | OPEN | 2026-12-25 | | Owner decided on 2026-12-25 to keep the 2026 texts, so nothing was added. |
| P09-13 | "6 Days" is wrong for Lagos and Ilorin, plus smaller wording problems | LOW | P09 2026-12-25 | OPEN | 2026-12-25 | | Owner decided on 2026-12-25 to keep the 2026 texts, including "6 Days". The owner confirmed this on 2026-12-28. |
| P09-14 | [MISSING] A mistyped address shows a blank white page | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-26 | `NotFoundPage` links to the home page, registration and the exam login. Covered by a browser test. |
| P09-15 | Heavy downloads: a 1.1 MB logo, a 1.0 MB icon and one 950 kB script for every visitor | MEDIUM | P09 2026-12-25 | OPEN | 2026-12-25 | | Home page photos and logo went from 2.7 MB to 0.2 MB. The icon and the single script remain. |
| P09-16 | Unused code, unused packages, and styles that do nothing | LOW | P09 2026-12-25 | OPEN | 2026-12-25 | | |
| P09-17 | README describes a different app, and a log file is in the public repository | LOW | P09 2026-12-25 | OPEN | 2026-12-25 | | |
| P09-18 | [MISSING] No automatic test of registering, paying, or taking the exam | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | `npm run test:e2e`: 17 tests, each at phone and desktop size, on local emulators. Attendance added 2026-12-31. Not covered: the real Paystack window. Nothing runs the tests when code is pushed. |
| P09-19 | The site looks generic, and like four different sites | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | Direction "Hall", rules in `docs/DESIGN.md`. Every page in use now follows it. |
| P09-20 | Remove-student button cannot be seen on a phone or tablet, and other controls are too small to tap | MEDIUM | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | The remove button is always visible. Controls are at least 44px high; at 320px wide the day buttons are 40px wide. |
| P09-21 | Layout faults on phones: UK email runs out of its box, success icon sits under the menu bar | LOW | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-25 | Both pages rebuilt in Hall. Tested at 320, 360, 820 and 1366px. |
| P09-22 | Logo lettering is black on black on the exam, attendance and admin pages | LOW | P09 2026-12-25 | FIXED | 2026-12-25 | 2026-12-31 | Every page uses the logo with white lettering. |
| P09-23 | Two admin areas with no link between them, and no logout on one | LOW | P09 2026-12-25 | OPEN | 2026-12-25 | | |
| P09-24 | [MISSING] No privacy page, although the site collects personal details and location | MEDIUM | P09 2026-12-25 | OPEN | 2026-12-25 | | |

Statuses:
- OPEN: not fixed yet
- FIXED: fixed and re-checked (note the PR or commit)
- ACCEPTED RISK: deliberately not fixed. Needs a reason, who accepted it, and a review date. CRITICAL findings cannot be accepted.
- WON'T FIX: not a real problem in this context (say why)
- OUT OF SCOPE: official compliance steps, which the owner handles separately. Missing privacy features are normal findings, MEDIUM at most
- REGRESSED: was FIXED and came back (keep the original ID)

## Accepted risks

| ID | Reason | Accepted by | Date | Review by |
|----|--------|-------------|------|-----------|
