/**
 * رفتار سمت مرورگر: وضعیت «امروز»، پرش به پنجرهٔ جاری، و نشانگر مهلت بعدی.
 *
 * عمداً کم است: تقویم و همهٔ محتوا در زمان ساخت رندر می‌شوند و بی‌جاوااسکریپت هم
 * خوانده می‌شوند. این فایل فقط چیزی را اضافه می‌کند که ساخت نمی‌تواند بداند: تاریخ امروز.
 */

import { fromUTC, formatJDate, parseJDate, daysBetween, fa } from './jalali.js';
import type { CalendarData, CalendarEvent, CalendarWindow } from './model.js';

interface Resolved {
  win: CalendarWindow;
  from: ReturnType<typeof parseJDate>;
  to: ReturnType<typeof parseJDate>;
}

const dataEl = document.getElementById('calendar-data');
if (dataEl?.textContent) {
  const data = JSON.parse(dataEl.textContent) as CalendarData;
  boot(data);
}

function today(): ReturnType<typeof parseJDate> {
  const override = new URLSearchParams(location.search).get('at');
  if (override) {
    try {
      return parseJDate(override);
    } catch {
      /* ?at= نامعتبر → تاریخ واقعی */
    }
  }
  const now = new Date();
  return fromUTC(Date.UTC(now.getFullYear(), now.getMonth(), now.getDate()));
}

function boot(data: CalendarData): void {
  const horizonTo = parseJDate(data.horizon.to);
  const resolved: Resolved[] = data.windows
    .map((win) => ({
      win,
      from: parseJDate(win.from),
      to: win.to ? parseJDate(win.to) : horizonTo,
    }))
    .sort((a, b) => daysBetween(b.from, a.from));

  const now = today();
  const current = resolved.find((r) => daysBetween(r.from, now) >= 0 && daysBetween(now, r.to) >= 0);

  document.querySelectorAll<HTMLElement>('[data-day]').forEach((cell) => {
    cell.classList.toggle('is-today', cell.dataset.day === formatJDate(now));
  });

  const status = document.getElementById('status');
  if (status) status.innerHTML = statusText(now, current, data);

  const buttons = Array.from(document.querySelectorAll<HTMLButtonElement>('.seg'));
  const activate = (btn: HTMLButtonElement | undefined): void => {
    if (!btn) return;
    buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    btn.click();
  };

  buttons.forEach((btn) => {
    btn.addEventListener('click', () => {
      buttons.forEach((b) => b.setAttribute('aria-pressed', String(b === btn)));
    });
  });

  // بی‌htmx هنوز کار می‌کند: پنل پیش‌فرض رندر شده است.
  const wanted = current?.win.id ?? resolved[0]?.win.id;
  const target = buttons.find((b) => b.dataset.window === wanted);
  if (target && target.getAttribute('aria-pressed') !== 'true') {
    activate(target);
  } else if (target) {
    target.setAttribute('aria-pressed', 'true');
  }
}

function statusText(
  now: ReturnType<typeof parseJDate>,
  current: Resolved | undefined,
  data: CalendarData,
): string {
  const parts: string[] = [`امروز <strong>${faPlain(now.jd)} ${jalaliMonth(now.jm)} ${faPlain(now.jy)}</strong>`];

  if (current) {
    const left = daysBetween(now, current.to);
    parts.push(
      current.win.kind === 'frozen'
        ? `در پنجرهٔ قفل «${current.win.fa}» — <strong>${fa(left)}</strong> روز تا پایان؛ هیچ مهلتی در این بازه نیست.`
        : `در پنجرهٔ «${current.win.fa}» — <strong>${fa(left)}</strong> روز تا پایان.`,
    );
  } else {
    parts.push('خارج از بازهٔ این تقویم.');
  }

  const nextGate = nextGateAfter(now, data);
  if (nextGate) {
    const d = daysBetween(now, parseJDate(nextGate.j));
    parts.push(
      d === 0
        ? `مهلت امروز: <strong>${nextGate.fa}</strong>`
        : `مهلت بعدی: <strong>${nextGate.fa}</strong> — ${fa(d)} روز دیگر.`,
    );
  }
  return parts.join(' · ');
}

function nextGateAfter(now: ReturnType<typeof parseJDate>, data: CalendarData): CalendarEvent | undefined {
  return data.events
    .filter((e) => e.gate && daysBetween(now, parseJDate(e.j)) >= 0)
    .sort((a, b) => daysBetween(parseJDate(a.j), parseJDate(b.j)))[0];
}

/** سال و روز نباید جداکنندهٔ هزارگان بگیرند. */
function faPlain(n: number): string {
  return n.toLocaleString('fa-IR', { useGrouping: false });
}

function jalaliMonth(jm: number): string {
  return (
    ['فروردین', 'اردیبهشت', 'خرداد', 'تیر', 'مرداد', 'شهریور',
      'مهر', 'آبان', 'آذر', 'دی', 'بهمن', 'اسفند'][jm - 1] ?? ''
  );
}
