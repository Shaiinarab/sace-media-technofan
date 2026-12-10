#!/usr/bin/env node
/**
 * سازندهٔ صفحهٔ تقویم.
 *
 * خط لوله: data/calendar.json → اعتبارسنجی → HTML ثابت + قطعه‌های htmx.
 * اگر مهلتی داخل پنجرهٔ قفل بیفتد، ساخت **شکست می‌خورد**. قاعده در حافظهٔ کسی
 * نمی‌ماند؛ در build بررسی می‌شود.
 *
 * خروجی در docs/ نوشته می‌شود (ریشهٔ GitHub Pages).
 */

import {
  copyFileSync,
  existsSync,
  mkdirSync,
  readFileSync,
  readdirSync,
  rmSync,
  writeFileSync,
} from 'node:fs';
import { dirname, join, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import * as J from '../src/jalali.js';
import type { CalendarData, CalendarEvent, CalendarWindow } from '../src/model.js';

const HERE = dirname(fileURLToPath(import.meta.url));
const APP = resolve(HERE, '../..'); // <repo>/calendar
const REPO = resolve(APP, '..'); // <repo>
const DOCS = join(REPO, 'docs'); // ریشهٔ GitHub Pages
const CHECK_ONLY = process.argv.includes('--check');

const eco = [
  ['SACE Hub', 'https://shaiinarab.github.io/sace-hub/'],
  ['Workshop Zero', 'https://shaiinarab.github.io/sace-roadmap-everyday-ai/'],
  ['Linux Roadmap', 'https://shaiinarab.github.io/sace-roadmap-linux/'],
  ['Windows Roadmap', 'https://shaiinarab.github.io/sace-roadmap-windows/'],
  ['Web3 & DeFi', 'https://shaiinarab.github.io/sace-roadmap-web3/'],
  ['Research', 'https://shaiinarab.github.io/sace-roadmap-research/'],
  ['CE English', 'https://shaiinarab.github.io/sace-course-technical-english/'],
  ['Quant', 'https://shaiinarab.github.io/sace-roadmap-quant/'],
  ['FinTech', 'https://shaiinarab.github.io/sace-roadmap-fintech/'],
] as const;

const esc = (s: string): string =>
  s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');

const fa = (n: number): string => n.toLocaleString('fa-IR');
/** سال و شمارهٔ روز نباید جداکنندهٔ هزارگان بگیرند: ۱۴۰۵ نه ۱٬۴۰۵ */
const faPlain = (n: number): string => n.toLocaleString('fa-IR', { useGrouping: false });
const monthName = (jm: number): string => J.MONTH_NAMES[jm - 1] ?? '';
const jShort = (d: J.JDate): string => `${faPlain(d.jd)} ${monthName(d.jm)}`;
const jLong = (d: J.JDate): string => `${faPlain(d.jd)} ${monthName(d.jm)} ${faPlain(d.jy)}`;

interface Resolved {
  win: CalendarWindow;
  from: J.JDate;
  to: J.JDate;
  days: number;
}

interface Issue {
  level: 'error' | 'warn';
  msg: string;
}

// ---------------------------------------------------------------- ورودی

function loadData(): CalendarData {
  return JSON.parse(readFileSync(join(APP, 'data/calendar.json'), 'utf8')) as CalendarData;
}

function resolveWindows(data: CalendarData): Resolved[] {
  const horizonTo = J.parseJDate(data.horizon.to);
  return data.windows
    .map((win) => {
      const from = J.parseJDate(win.from);
      const to = win.to ? J.parseJDate(win.to) : horizonTo;
      return { win, from, to, days: J.daysBetween(from, to) + 1 };
    })
    .sort((a, b) => J.daysBetween(b.from, a.from));
}

// ---------------------------------------------------------------- بررسی

function validate(data: CalendarData, wins: Resolved[]): Issue[] {
  const issues: Issue[] = [];
  const err = (msg: string): void => void issues.push({ level: 'error', msg });
  const warn = (msg: string): void => void issues.push({ level: 'warn', msg });

  if (!wins.length) {
    err('هیچ پنجره‌ای تعریف نشده است.');
    return issues;
  }

  // آیین تبدیل تاریخ
  for (const e of J.selfTest()) err(`تبدیل تاریخ: ${e}`);

  // پنجره‌ها: یکتا، پیوسته، در محدودهٔ افق
  const ids = new Set<string>();
  for (const w of wins) {
    if (ids.has(w.win.id)) err(`شناسهٔ تکراری پنجره: ${w.win.id}`);
    ids.add(w.win.id);
    if (w.days <= 0) err(`پنجرهٔ ${w.win.id}: تاریخ پایان قبل از شروع است.`);
  }
  if (J.formatJDate(wins[0]!.from) !== data.horizon.from) {
    err(`افق تقویم از ${data.horizon.from} شروع می‌شود اما اولین پنجره ${J.formatJDate(wins[0]!.from)} است.`);
  }
  for (let i = 1; i < wins.length; i++) {
    const prev = wins[i - 1]!;
    const cur = wins[i]!;
    const gap = J.daysBetween(prev.to, cur.from);
    if (gap !== 1) {
      err(
        `شکاف بین پنجرهٔ ${prev.win.id} و ${cur.win.id}: ${fa(gap - 1)} روز بی‌پوشش. ` +
          `پنجره‌ها باید پیوسته باشند وگرنه روزی بی‌قاعده می‌ماند.`,
      );
    }
  }

  // رویدادها
  const evIds = new Set<string>();
  for (const ev of data.events) {
    if (evIds.has(ev.id)) err(`شناسهٔ تکراری رویداد: ${ev.id}`);
    evIds.add(ev.id);
    if (!data.tracks[ev.t]) err(`رویداد ${ev.id}: مسیر «${ev.t}» در tracks نیست.`);

    let at: J.JDate;
    try {
      at = J.parseJDate(ev.j);
    } catch {
      err(`رویداد ${ev.id}: تاریخ ${ev.j} نامعتبر است.`);
      continue;
    }
    const owner = wins.find((w) => J.daysBetween(w.from, at) >= 0 && J.daysBetween(at, w.to) >= 0);
    if (!owner) {
      err(`رویداد ${ev.id} (${ev.j}) داخل هیچ پنجره‌ای نیست.`);
      continue;
    }
    if (owner.win.kind === 'frozen') {
      err(
        `رویداد ${ev.id} «${ev.fa}» در پنجرهٔ قفل «${owner.win.fa}» افتاده است. ` +
          `یا تاریخ را جابه‌جا کن یا رویداد را حذف کن — قاعده است، نه سلیقه.`,
      );
    }
    if (owner.win.id === 'A' && ev.tentative) {
      warn(`رویداد ${ev.id} در پنجرهٔ A «پیش‌نویس» علامت خورده، ولی پنجرهٔ A قطعی است.`);
    }
    if (owner.win.id !== 'A' && ev.gate && !ev.tentative) {
      warn(`دروازهٔ ${ev.id} در پنجرهٔ ${owner.win.id} قطعی علامت خورده؛ تا اعلام تقویم ترم باید پیش‌نویس بماند.`);
    }
    // جمعه برای «مهلت تحویل» ایرادی ندارد؛ برای کارگاه و آیین که سالن و آدم می‌خواهد ایراد دارد.
    if (J.weekdayIndex(at) === 6 && (ev.t === 'tech' || ev.t === 'ops')) {
      warn(`رویداد ${ev.id} «${ev.fa}» روی جمعه (${ev.j}) افتاده و به سالن و حضور نیاز دارد.`);
    }
  }

  return issues;
}

// ---------------------------------------------------------------- رندر

function eventsOf(data: CalendarData, win: Resolved): CalendarEvent[] {
  return data.events
    .filter((ev) => {
      const at = J.parseJDate(ev.j);
      return J.daysBetween(win.from, at) >= 0 && J.daysBetween(at, win.to) >= 0;
    })
    .sort((a, b) => J.daysBetween(J.parseJDate(b.j), J.parseJDate(a.j)));
}

function eventRow(ev: CalendarEvent): string {
  const at = J.parseJDate(ev.j);
  const marks = [
    ev.gate ? '<span class="gate-mark">◆ دروازه</span>' : '',
    ev.tentative ? '<span class="tentative-mark">پیش‌نویس</span>' : '',
  ]
    .filter(Boolean)
    .join(' ');
  return [
    '<li>',
    `<span class="when">${jShort(at)} · ${J.weekdayName(at)}</span>`,
    `<span>${esc(ev.fa)}</span>`,
    `<span class="chip">${esc(ev.owner)}</span>`,
    marks,
    '</li>',
  ].join('');
}

function renderPanel(data: CalendarData, win: Resolved): string {
  const evs = eventsOf(data, win);
  const range = `${jLong(win.from)} → ${jLong(win.to)}`;
  const rangeNote = win.win.to === null ? `${range} (باز)` : range;
  const kindChip =
    win.win.kind === 'frozen'
      ? '<span class="chip frozen">پنجرهٔ قفل</span>'
      : '<span class="chip tech">پنجرهٔ فعال</span>';

  const body =
    win.win.kind === 'frozen'
      ? `<p class="empty">در این پنجره هیچ نشست و هیچ مهلتی برنامه‌ریزی نشده است — ${fa(win.days)} روز بی‌تعهد.</p>`
      : evs.length
        ? `<ul>${evs.map(eventRow).join('')}</ul>`
        : '<p class="empty">هنوز رویدادی برای این پنجره ثبت نشده است.</p>';

  return [
    '<div class="p-head">',
    kindChip,
    `<h3>پنجرهٔ ${esc(win.win.id)} — ${esc(win.win.fa)}</h3>`,
    `<p class="p-range">${rangeNote} · ${fa(win.days)} روز</p>`,
    '</div>',
    `<p class="p-note">${esc(win.win.note)}</p>`,
    body,
    `<p class="p-rule"><strong>قاعده:</strong> ${esc(win.win.rule)}</p>`,
  ].join('');
}

function renderSeason(data: CalendarData, wins: Resolved[], activeFirst: boolean): string {
  return wins
    .map((w) => {
      const pressed = activeFirst && w.win === wins[0]!.win ? 'true' : 'false';
      return [
        `<button type="button" class="seg" data-window="${esc(w.win.id)}" data-kind="${w.win.kind}"`,
        ` aria-pressed="${pressed}" aria-controls="panel"`,
        ` style="flex-grow:${w.days}"`,
        ` hx-get="fragments/window-${esc(w.win.id)}.html" hx-target="#panel" hx-swap="innerHTML" hx-indicator="#panel">`,
        `<span class="seg-id">پنجرهٔ ${esc(w.win.id)}${w.win.kind === 'frozen' ? ' · قفل' : ''}</span>`,
        `<span class="seg-fa">${esc(w.win.fa)}</span>`,
        `<span class="seg-days">${fa(w.days)} روز</span>`,
        '</button>',
      ].join('');
    })
    .join('');
}

function renderMonths(data: CalendarData, wins: Resolved[]): string {
  const from = J.parseJDate(data.horizon.from);
  const to = J.parseJDate(data.horizon.to);
  const byDate = new Map<string, CalendarEvent>();
  for (const ev of data.events) byDate.set(ev.j, ev);

  const months: Array<{ jy: number; jm: number }> = [];
  let jy = from.jy;
  let jm = from.jm;
  while (jy < to.jy || (jy === to.jy && jm <= to.jm)) {
    months.push({ jy, jm });
    jm++;
    if (jm > 12) {
      jm = 1;
      jy++;
    }
  }

  const cards = months.map(({ jy: y, jm: m }) => {
    const len = J.daysInMonth(y, m);
    const pad = J.weekdayIndex({ jy: y, jm: m, jd: 1 });
    let cells: string = J.WEEKDAYS.map((w) => `<div class="wh" aria-hidden="true">${w.slice(0, 1)}</div>`).join('');
    for (let i = 0; i < pad; i++) cells += '<div class="day is-blank" aria-hidden="true"></div>';

    for (let d = 1; d <= len; d++) {
      const jd: J.JDate = { jy: y, jm: m, jd: d };
      const key = J.formatJDate(jd);
      const ev = byDate.get(key);
      const win = wins.find((w) => J.daysBetween(w.from, jd) >= 0 && J.daysBetween(jd, w.to) >= 0);
      const inHorizon = J.daysBetween(from, jd) >= 0 && J.daysBetween(jd, to) >= 0;
      const cls = ['day'];
      if (!inHorizon) cls.push('is-out');
      if (win?.win.kind === 'frozen') cls.push('is-frozen');
      if (ev) cls.push('has-ev');
      if (ev?.gate) cls.push('is-gate');
      const title = ev
        ? ` data-tip="${esc(ev.fa)} — ${esc(J.weekdayName(jd))} ${esc(J.toISO(jd))}"`
        : ` data-tip="${esc(J.toISO(jd))}"`;
      cells +=
        `<div class="${cls.join(' ')}" data-day="${key}"${title}>` +
        `<span class="n">${faPlain(d)}</span>` +
        (ev ? '<span class="dot"></span>' : '') +
        '</div>';
    }

    return [
      '<article class="month">',
      `<h3>${monthName(m)} <span>${faPlain(y)}</span></h3>`,
      `<div class="mgrid" role="grid" aria-label="${monthName(m)} ${faPlain(y)}">${cells}</div>`,
      '</article>',
    ].join('');
  });

  return [
    '<div class="months">',
    cards.join(''),
    '</div>',
    '<div class="legend">',
    '<span><i class="normal"></i>روز عادی</span>',
    '<span><i class="frozen"></i>پنجرهٔ قفل — بی‌تعهد</span>',
    '<span><i class="ev"></i>رویداد</span>',
    '<span><i class="gate"></i>دروازه (تاریخ قفل)</span>',
    '</div>',
  ].join('');
}

function renderTimeline(data: CalendarData, wins: Resolved[]): string {
  const rows: string[] = [];
  for (const w of wins) {
    const evs = eventsOf(data, w);
    if (!evs.length) continue;
    rows.push(
      `<tr class="win-row${w.win.kind === 'frozen' ? ' win-frozen' : ''}"><td colspan="4">` +
        `پنجرهٔ ${esc(w.win.id)} — ${esc(w.win.fa)} ` +
        `<span>${jShort(w.from)} → ${jShort(w.to)} · ${fa(w.days)} روز · ${fa(evs.length)} رویداد</span>` +
        '</td></tr>',
    );
    for (const ev of evs) {
      const at = J.parseJDate(ev.j);
      rows.push(
        `<tr><td class="when"><b>${jShort(at)}</b><small>${J.toISO(at)} · ${J.weekdayName(at)}</small></td>` +
          `<td>${esc(ev.fa)}${ev.gate ? ' <span class="gate-mark">◆</span>' : ''}` +
          `${ev.tentative ? ' <span class="tentative-mark">پیش‌نویس</span>' : ''}</td>` +
          `<td><span class="chip">${esc(ev.owner)}</span></td>` +
          `<td><span class="chip ${ev.t === 'tech' ? 'tech' : ev.gate ? 'gate' : ''}">${esc(data.tracks[ev.t]?.fa ?? ev.t)}</span></td></tr>`,
      );
    }
  }
  return `<table class="tl"><caption>همهٔ تعهدهای تاریخ‌دار، گروه‌بندی‌شده بر اساس پنجره</caption>
    <thead><tr><th>تاریخ</th><th>تعهد</th><th>مالک</th><th>نوع</th></tr></thead>
    <tbody>${rows.join('')}</tbody></table>`;
}

function renderIndex(data: CalendarData, wins: Resolved[]): string {
  const from = J.parseJDate(data.horizon.from);
  const to = J.parseJDate(data.horizon.to);
  const activeDays = wins.filter((w) => w.win.kind === 'active').reduce((s, w) => s + w.days, 0);
  const frozenDays = wins.filter((w) => w.win.kind === 'frozen').reduce((s, w) => s + w.days, 0);
  const gateCount = data.events.filter((e) => e.gate).length;

  const json = JSON.stringify(data).replace(/</g, '\\u003c');

  return `<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<meta name="theme-color" content="#faf6ec">
<meta name="description" content="تقویم برنامهٔ زند: پنجره‌های فعال و قفل‌شده از ۱۵ آذر ۱۴۰۵ تا ترم بهار ۱۴۰۶، با امتحانات دی‌بهمن و تعطیلی نوروز.">
<title>تقویم برنامهٔ زند — ${jShort(from)} ۱۴۰۵ تا ترم بهار ۱۴۰۶</title>
<link rel="icon" href="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 32 32'%3E%3Crect width='32' height='32' rx='8' fill='%2312312f'/%3E%3Cpath d='M9 10h14M9 16h14M9 22h9' stroke='%23faf6ec' stroke-width='2.5' stroke-linecap='round'/%3E%3C/svg%3E">
<link rel="stylesheet" href="assets/site.css">
<script defer src="assets/htmx.min.js"></script>
<script type="module" src="assets/app.js"></script>
</head>
<body>
<header class="masthead"><div class="wrap">
  <a class="brand" href="./"><i>ز</i> تقویم برنامهٔ زند</a>
  <nav aria-label="ناوبری">
    <a href="#months">ماه‌ها</a>
    <a href="#timeline">تعهدها</a>
    <a href="#rules">قواعد</a>
    <a href="https://github.com/Shaiinarab/sace-media-technofan" target="_blank" rel="noreferrer">مخزن ↗</a>
  </nav>
</div></header>

<main>
  <div class="wrap hero">
    <h1>برنامه با <em>دسترسی واقعی دانشجو</em> تنظیم می‌شود،<br>نه با تقویم ایده‌آل.</h1>
    <p>${esc(data.subtitle)}. دو پنجره در این سال قفل‌اند: امتحانات پایان‌ترم (${jShort(J.parseJDate('1405-10-16'))} تا ${jShort(J.parseJDate('1405-11-30'))}) و نوروز (${jShort(J.parseJDate('1405-12-23'))} تا ${jShort(J.parseJDate('1406-01-20'))}). در این بازه‌ها هیچ کارگاه و هیچ مهلتی نیست؛ فقط مسیرهای خودگام ادامه دارند.</p>
    <div class="rule-line">
      <span class="chip">${fa(activeDays)} روز فعال</span>
      <span class="chip frozen">${fa(frozenDays)} روز قفل</span>
      <span class="chip gate">${fa(gateCount)} دروازه</span>
      <span class="chip">${jShort(from)} ۱۴۰۵ → ${jShort(to)} ۱۴۰۶</span>
    </div>
  </div>

  <div class="wrap">
    <div class="season" role="group" aria-label="پنجره‌های تقویم">${renderSeason(data, wins, true)}</div>
    <p class="status" id="status" aria-live="polite">تقویم در حال بارگذاری…</p>
  </div>

  <section id="panel-section" aria-label="جزئیات پنجره">
    <div class="wrap">
      <div class="panel" id="panel" aria-live="polite">${renderPanel(data, wins[0]!)}</div>
    </div>
  </section>

  <section id="months">
    <div class="wrap">
      <header><p class="eyebrow">MONTH VIEW</p><h2>ماه‌به‌ماه</h2>
      <p>رنگ‌ها معنی دارند: خانه‌های هاشورخورده پنجرهٔ قفل‌اند و در آن‌ها هیچ تعهدی نیست. یک دروازه یعنی «بعد از این تاریخ فقط حذف».</p></header>
      ${renderMonths(data, wins)}
    </div>
  </section>

  <section id="timeline">
    <div class="wrap">
      <header><p class="eyebrow">COMMITMENTS</p><h2>تعهدهای تاریخ‌دار</h2>
      <p>هر ردیف یک خروجی قابل بررسی دارد. تاریخ‌های خاکستری‌رنگ پیش‌نویس‌اند و تا اعلام تقویم ترم بهار به‌عنوان تعهد اعلام نمی‌شوند.</p></header>
      ${renderTimeline(data, wins)}
    </div>
  </section>

  <section id="rules">
    <div class="wrap">
      <header><p class="eyebrow">RULES</p><h2>چهار قاعده‌ای که برنامه را نگه می‌دارد</h2></header>
      <ol class="rules">${data.rules.map((r) => `<li>${esc(r)}</li>`).join('')}</ol>
    </div>
  </section>
</main>

<footer><div class="wrap">
  <p>${esc(data.title)} · ${esc(data.note)}</p>
  <p>منبع تاریخ‌ها: <code>${esc(data.sourceOfTruth)}</code></p>
  <nav class="eco" aria-label="صفحه‌های زندهٔ اکوسیستم زند">
    ${eco.map(([label, url]) => `<a href="${url}" target="_blank" rel="noreferrer">${esc(label)} ↗</a>`).join('')}
  </nav>
</div></footer>

<script type="application/json" id="calendar-data">${json}</script>
</body>
</html>
`;
}

// ---------------------------------------------------------------- نوشتن

function findFont(): { file: string; latin?: string } | null {
  const dir = join(APP, 'node_modules/@fontsource-variable/vazirmatn/files');
  if (!existsSync(dir)) return null;
  const files = readdirSync(dir).filter((f) => f.endsWith('.woff2'));
  if (!files.length) return null;
  const arabic = files.find((f) => /arabic.*wght.*normal/.test(f)) ?? files.find((f) => /arabic/.test(f));
  if (!arabic) return null;
  const latin = files.find((f) => /latin.*wght.*normal/.test(f) && !/latin-ext/.test(f));
  return latin ? { file: arabic, latin } : { file: arabic };
}

function writeAssets(): void {
  const assets = join(DOCS, 'assets');
  mkdirSync(assets, { recursive: true });

  const htmx = join(APP, 'node_modules/htmx.org/dist/htmx.min.js');
  if (!existsSync(htmx)) throw new Error('htmx 4 پیدا نشد — `npm install` را اجرا کن.');
  copyFileSync(htmx, join(assets, 'htmx.min.js'));

  for (const f of ['app.js', 'jalali.js']) {
    const src = join(APP, '.build/src', f);
    if (!existsSync(src)) throw new Error(`خروجی tsc پیدا نشد: ${f}`);
    copyFileSync(src, join(assets, f));
  }

  let fontCss = '';
  const font = findFont();
  if (font) {
    copyFileSync(join(APP, 'node_modules/@fontsource-variable/vazirmatn/files', font.file), join(assets, 'vazirmatn-arabic.woff2'));
    fontCss += `@font-face{font-family:'Vazirmatn';src:url('vazirmatn-arabic.woff2') format('woff2');font-weight:100 900;font-display:swap;}\n`;
    if (font.latin) {
      copyFileSync(join(APP, 'node_modules/@fontsource-variable/vazirmatn/files', font.latin), join(assets, 'vazirmatn-latin.woff2'));
      fontCss += `@font-face{font-family:'Vazirmatn';src:url('vazirmatn-latin.woff2') format('woff2');font-weight:100 900;font-display:swap;unicode-range:U+0000-00FF,U+2000-206F;}\n`;
    }
  } else {
    console.warn('  ⚠ فونت Vazirmatn پیدا نشد؛ قلم سیستم استفاده می‌شود (بدون وابستگی بیرونی).');
  }

  const css = readFileSync(join(APP, 'src/site.css'), 'utf8');
  writeFileSync(join(assets, 'site.css'), fontCss + css, 'utf8');
}

function main(): void {
  const data = loadData();
  const wins = resolveWindows(data);
  const issues = validate(data, wins);
  const errors = issues.filter((i) => i.level === 'error');
  const warns = issues.filter((i) => i.level === 'warn');

  for (const i of warns) console.warn(`  ⚠ ${i.msg}`);
  if (errors.length) {
    for (const e of errors) console.error(`  ✖ ${e.msg}`);
    console.error(`\n${fa(errors.length)} خطا — ساخت متوقف شد.`);
    process.exit(1);
  }

  if (CHECK_ONLY) {
    console.log(`  ✓ اعتبارسنجی و تبدیل تاریخ درست است (${fa(warns.length)} هشدار).`);
    return;
  }

  rmSync(join(DOCS, 'fragments'), { recursive: true, force: true });
  rmSync(join(DOCS, 'assets'), { recursive: true, force: true });
  mkdirSync(join(DOCS, 'fragments'), { recursive: true });

  for (const w of wins) {
    writeFileSync(join(DOCS, 'fragments', `window-${w.win.id}.html`), renderPanel(data, w), 'utf8');
  }
  writeFileSync(join(DOCS, 'index.html'), renderIndex(data, wins), 'utf8');
  writeFileSync(join(DOCS, 'calendar.json'), JSON.stringify(data, null, 2) + '\n', 'utf8');
  writeFileSync(join(DOCS, '.nojekyll'), '', 'utf8');
  writeAssets();

  const gates = data.events.filter((e) => e.gate).length;
  console.log(
    `  ✓ ${fa(wins.length)} پنجره · ${fa(data.events.length)} رویداد (${fa(gates)} دروازه) · ` +
      `${fa(wins.filter((w) => w.win.kind === 'frozen').length)} پنجرهٔ قفل · ${fa(warns.length)} هشدار`,
  );
  console.log(`  ✓ خروجی: docs/ (index.html + ${fa(wins.length)} قطعهٔ htmx)`);
}

main();
