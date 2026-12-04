/**
 * تبدیل تاریخ جلالی ↔ میلادی، لنگرشده روی یک نقطهٔ تأییدشده.
 *
 * چرا الگوریتم JDN استفاده نشده: جداول leap-break منبع خطای رایج‌اند و این پروژه
 * فقط به بازهٔ ۱۴۰۴–۱۴۰۸ نیاز دارد. اینجا سال‌شماری از یک لنگر قطعی انجام می‌شود:
 *   ۱۴۰۵-۰۱-۰۱ = ۲۰۲۶-۰۳-۲۱
 * و سال کبیسه با چرخهٔ ۳۳ساله سنجیده می‌شود. صحت با `selfTest()` در زمان ساخت
 * بررسی می‌شود؛ اگر لنگر یا چرخه غلط بود، build شکست می‌خورد.
 */

export interface JDate {
  jy: number;
  jm: number;
  jd: number;
}

const ANCHOR: JDate = { jy: 1405, jm: 1, jd: 1 };
const ANCHOR_UTC = Date.UTC(2026, 2, 21);
const DAY_MS = 86_400_000;
const LEAP_REMAINDERS = new Set([1, 5, 9, 13, 17, 22, 26, 30]);

export const MONTH_NAMES = [
  'فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
  'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند',
] as const;

/** روزهای هفته، از شنبه. ایندکس با ستون تقویم یکی است. */
export const WEEKDAYS = ['شنبه', 'یکشنبه', 'دوشنبه', 'سه‌شنبه', 'چهارشنبه', 'پنجشنبه', 'جمعه'] as const;

const mod = (a: number, b: number): number => ((a % b) + b) % b;

export function isLeapYear(jy: number): boolean {
  return LEAP_REMAINDERS.has(mod(jy, 33));
}

export function daysInMonth(jy: number, jm: number): number {
  if (jm <= 6) return 31;
  if (jm <= 11) return 30;
  return isLeapYear(jy) ? 30 : 29;
}

export function daysInYear(jy: number): number {
  return isLeapYear(jy) ? 366 : 365;
}

/** شمارهٔ روز در سال، از ۱. */
export function dayOfYear(jm: number, jd: number): number {
  const before = jm <= 7 ? (jm - 1) * 31 : 186 + (jm - 7) * 30;
  return before + jd;
}

export function parseJDate(value: string): JDate {
  const m = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
  if (!m) throw new Error(`تاریخ جلالی نامعتبر: ${value}`);
  return { jy: Number(m[1]), jm: Number(m[2]), jd: Number(m[3]) };
}

export function formatJDate(d: JDate): string {
  return `${d.jy}-${String(d.jm).padStart(2, '0')}-${String(d.jd).padStart(2, '0')}`;
}

export function toUTC(d: JDate): number {
  let days = 0;
  if (d.jy >= ANCHOR.jy) {
    for (let y = ANCHOR.jy; y < d.jy; y++) days += daysInYear(y);
  } else {
    for (let y = d.jy; y < ANCHOR.jy; y++) days -= daysInYear(y);
  }
  days += dayOfYear(d.jm, d.jd) - 1;
  return ANCHOR_UTC + days * DAY_MS;
}

export function toISO(d: JDate): string {
  return new Date(toUTC(d)).toISOString().slice(0, 10);
}

export function fromISO(iso: string): JDate {
  const [y, m, d] = iso.split('-').map(Number);
  if (!y || !m || !d) throw new Error(`تاریخ میلادی نامعتبر: ${iso}`);
  return fromUTC(Date.UTC(y, m - 1, d));
}

export function fromUTC(ts: number): JDate {
  const utcDay = Date.UTC(
    new Date(ts).getUTCFullYear(),
    new Date(ts).getUTCMonth(),
    new Date(ts).getUTCDate(),
  );
  let rem = Math.round((utcDay - ANCHOR_UTC) / DAY_MS);
  let jy = ANCHOR.jy;
  rem += dayOfYear(ANCHOR.jm, ANCHOR.jd) - 1;
  while (rem >= daysInYear(jy)) {
    rem -= daysInYear(jy);
    jy++;
  }
  while (rem < 0) {
    jy--;
    rem += daysInYear(jy);
  }
  let jm = 1;
  while (rem >= daysInMonth(jy, jm)) {
    rem -= daysInMonth(jy, jm);
    jm++;
  }
  return { jy, jm, jd: rem + 1 };
}

/** ستون تقویم از شنبه (۰ = شنبه … ۶ = جمعه). */
export function weekdayIndex(d: JDate): number {
  return (new Date(toUTC(d)).getUTCDay() + 1) % 7;
}

export function weekdayName(d: JDate): string {
  return WEEKDAYS[weekdayIndex(d)] ?? '';
}

/** تعداد روز از a تا b (مثبت اگر b بعد از a باشد). */
export function daysBetween(a: JDate, b: JDate): number {
  return Math.round((toUTC(b) - toUTC(a)) / DAY_MS);
}

/** تاریخ‌های لنگر برای آزمون صحت. */
const FIXTURES: ReadonlyArray<readonly [JDate, string]> = [
  [{ jy: 1405, jm: 1, jd: 1 }, '2026-03-21'],
  [{ jy: 1405, jm: 9, jd: 15 }, '2026-12-06'],
  [{ jy: 1405, jm: 9, jd: 16 }, '2026-12-07'],
  [{ jy: 1405, jm: 10, jd: 4 }, '2026-12-25'],
  [{ jy: 1405, jm: 10, jd: 12 }, '2027-01-02'],
  [{ jy: 1405, jm: 10, jd: 15 }, '2027-01-05'],
  [{ jy: 1405, jm: 10, jd: 16 }, '2027-01-06'],
  [{ jy: 1405, jm: 11, jd: 30 }, '2027-02-19'],
  [{ jy: 1405, jm: 12, jd: 1 }, '2027-02-20'],
  [{ jy: 1405, jm: 12, jd: 21 }, '2027-03-12'],
  [{ jy: 1405, jm: 12, jd: 22 }, '2027-03-13'],
  [{ jy: 1405, jm: 12, jd: 23 }, '2027-03-14'],
  [{ jy: 1405, jm: 12, jd: 29 }, '2027-03-20'],
  [{ jy: 1406, jm: 1, jd: 1 }, '2027-03-21'],
  [{ jy: 1406, jm: 1, jd: 13 }, '2027-04-02'],
  [{ jy: 1406, jm: 1, jd: 20 }, '2027-04-09'],
  [{ jy: 1406, jm: 1, jd: 21 }, '2027-04-10'],
];

/** @returns پیام خطاها؛ آرایهٔ خالی یعنی تبدیل درست است. */
export function selfTest(): string[] {
  const errors: string[] = [];
  for (const [j, iso] of FIXTURES) {
    const got = toISO(j);
    if (got !== iso) errors.push(`toISO(${formatJDate(j)}) = ${got}، انتظار ${iso}`);
    const back = fromISO(iso);
    if (formatJDate(back) !== formatJDate(j)) {
      errors.push(`fromISO(${iso}) = ${formatJDate(back)}، انتظار ${formatJDate(j)}`);
    }
  }
  // رفت‌وبرگشت پیوسته برای کل بازهٔ ۱۴۰۴–۱۴۰۸
  let ts = toUTC({ jy: 1404, jm: 1, jd: 1 });
  const end = toUTC({ jy: 1409, jm: 1, jd: 1 });
  while (ts < end) {
    const rt = toUTC(fromUTC(ts));
    if (rt !== ts) {
      errors.push(`رفت‌وبرگشت ناپیوسته در ${new Date(ts).toISOString().slice(0, 10)}`);
      break;
    }
    ts += DAY_MS;
  }
  return errors;
}

/** عدد فارسی. */
export function fa(n: number): string {
  return n.toLocaleString('fa-IR');
}
