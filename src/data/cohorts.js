// Shared by the site and api/paystack-webhook.js, so keep this file free of browser and Vite code.
export const STUDENTS_COLLECTION = 'students_2027';
export const CBT_USERS = 'cbt_users_2027';
export const CBT_PROGRESS = 'cbt_progress_2027';
export const CBT_RESULTS = 'cbt_results_2027';
export const ATTENDANCE_STUDENTS = 'attendance_students_2027';
export const PAYSTACK_SUBACCOUNT = 'ACCT_cpxpivjkswnoekf';

export const REGISTRATION_OPENS = 'January';
const OPENS_AT = Date.parse('2027-01-04T00:00:00+01:00');

// In date order. `name` is also the value stored on student records.
// A cohort cannot open while `price` is null. With no `closesAt`, it closes when it starts.
// Prices are last year's, and closing dates are as many days before the start as last year (Abuja as Ilorin), until the pastorate changes them.
// `examDate` is the one day the exam can be started: the last training day, as in 2026.
export const COHORTS = [
  { name: 'Lagos', dates: 'March 7th - 13th, 2027', schedule: 'Sun - Sat (9am - 6pm)', startsAt: '2027-03-07T09:00:00+01:00', examDate: '2027-03-13', closesAt: '2027-03-04T23:59:59+01:00', currency: 'NGN', price: 20000 },
  { name: 'UK', dates: 'May 3rd - 8th, 2027', schedule: 'Mon - Sat (9am - 4pm)', startsAt: '2027-05-03T09:00:00+01:00', examDate: '2027-05-08', closesAt: '2027-04-28T23:59:59+01:00', currency: 'GBP', price: 20 },
  { name: 'Ilorin', dates: 'July 25th - 31st, 2027', schedule: 'Sunday - Saturday', startsAt: '2027-07-25T09:00:00+01:00', examDate: '2027-07-31', closesAt: '2027-07-19T01:00:00+01:00', currency: 'NGN', price: 20000 },
  { name: 'Abuja', dates: 'October 10th - 15th, 2027', schedule: 'Sunday - Friday', startsAt: '2027-10-10T09:00:00+01:00', examDate: '2027-10-15', closesAt: '2027-10-04T01:00:00+01:00', currency: 'NGN', price: 20000 },
];

export const findCohort = (name) => COHORTS.find((c) => c.name === name);

// The cohort the countdown runs to. After the last one starts, it stays on that one.
export const nextCohort = (now = Date.now()) => COHORTS.find((c) => Date.parse(c.startsAt) > now) ?? COHORTS.at(-1);

export const formatMoney = (amount, currency) => `${currency === 'GBP' ? '£' : '₦'}${amount.toLocaleString()}`;

// 'upcoming' | 'open' | 'closed'
export const registrationStatus = (cohort, now = Date.now()) => {
  if (now >= Date.parse(cohort.closesAt ?? cohort.startsAt)) return 'closed';
  return cohort.price && now >= OPENS_AT ? 'open' : 'upcoming';
};

// 'upcoming' | 'open' | 'closed'. Open from midnight to midnight, Nigerian time.
export const examStatus = (cohort, now = Date.now()) => {
  const opensAt = Date.parse(`${cohort.examDate}T00:00:00+01:00`);
  if (now < opensAt) return 'upcoming';
  return now < opensAt + 24 * 60 * 60 * 1000 ? 'open' : 'closed';
};

// shortcut: attendance covers Ilorin only, extend it when the other venues' locations are known.
export const ATTENDANCE_DAYS = [
  '2027-07-25', '2027-07-26', '2027-07-27', '2027-07-28',
  '2027-07-29', '2027-07-30', '2027-07-31',
];
