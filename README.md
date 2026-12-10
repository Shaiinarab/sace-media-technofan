# TechnoFan — issue archive, production plan, and the program calendar

**Live page:** <https://shaiinarab.github.io/zand-ce-media-technofan/> — the calendar is the front door.

This repo has three things that belong together: the reproducible extraction of Issue 1,
the draft of Issue 2, and the **season calendar** that governs when any of it can be made.

| Directory | What it is |
|---|---|
| `calendar/` | The program calendar — availability windows, gates, build pipeline (TypeScript 7 + htmx 4) |
| `docs/` | **Generated.** GitHub Pages root; do not edit by hand |
| `PLAN.md` | Issue 3 production plan (content, matrix, reservations — no dates) |
| `technofan-issue*.html` | Issue 1 plain-text edition and the Issue 2 draft |
| `generate_issue1.py` | Reproducible Issue 1 extractor |

## Files

| File | Size | What it is |
|---|---|---|
| `technofan-issue1-pictureless.html` | ~71 KB | Full text of all 47 pages, RTL, inline CSS, **zero images** |
| `technofan-issue2-draft.html` | ~20 KB | Newly written Issue 2 draft about Internet of Bodies (IOB) |
| `generate_issue1.py` | — | Reproducible extractor (`pdftotext -raw` per page → cleaned HTML) |

Source PDF: `/home/shai/Documents/نشریه تکنوفن_شماره 1.pdf` — 63,989,747 bytes, 47 A4 pages,
created with Canva, Autumn 1403 (2024). Size reduction: **~900×** (64 MB → 71 KB).

## How the conversion works

The PDF is *not* a scan: it has a complete Persian text layer (Noto Sans Arabic / IRANSans /
Lalezar / XBNiloofar fonts). Almost all of its 64 MB is full-page JPEGs used as backgrounds.
So no OCR was needed. The generator:

1. extracts each page with `pdftotext -raw` (raw order follows each column correctly, unlike
   `-layout`, which interleaves the two columns);
2. strips bidi control characters, running headers, page numbers and diagram labels;
3. joins rendered lines into paragraphs using a short-line/terminal-punctuation rule;
4. maps 33 real sub-headings explicitly (guessing from line length produced false headings);
5. fixes systematic author typos (`معریف`→`معرفی`, `اطالعات`→`اطلاعات`, `مهندیس`→`مهندسی`,
   `پزشیک`→`پزشکی`, `درابره`→`درباره`, `باال`→`بالا`, …) and bidi debris around `RFID`;
6. repairs three lines in the editor's letter that were out of order in the PDF text layer;
7. emits a single self-contained HTML file: `dir="rtl"`, no `<img>`, no SVG, no base64,
   no external fonts or scripts — only text and inline CSS. Print-friendly.

The original wording is otherwise preserved, including the source's factual slip where the
descriptions of "active" and "passive" RFID tags are swapped. That is flagged in an editor's
note inside the HTML and should be corrected when Issue 2 is written.

## What Issue 1 actually contains

A student-edited Persian quarterly from the Computer / Electrical / Biomedical Engineering
groups (Zand Institute of Higher Education, Shiraz). Editor-in-chief: **Houman Fattant**
(هومن فطانت فرد حقیقی); managing director: **Dr. Mohammad Reza Eslami-Nejad**.
Permission no. 140303227/2287, registration no. 6713.

Content arc:

- **01–03** — introductions to the three engineering majors and their job markets.
- **04–07** and **17–29** — the issue's main feature: RFID. Definition and three components
  (tag, reader, antenna); history from WWII IFF (1945, Harry Stockman's 1948 paper) through
  1950s–60s theory, 1970s–80s access control, 1990s Walmart-scale supply chains, 2000s IoT
  integration; tag anatomy (IC + antenna + substrate), HF (13.56 MHz) vs UHF (860–960 MHz),
  inlay / label / hard tags, and the four EPC Gen2 memory banks (EPC, User, TID, Reserved).
  Then applications in computer engineering (databases, analytics, wireless networks, ML,
  APIs/SDKs, IoT, simulation), electrical engineering (asset management, supply chain, smart
  grid, safety, automation), medicine (access control, drug distribution, patient IDs,
  implantable tags), and other industries (logistics, livestock, public transport, anti-theft
  in jewellery).
- **30–33** — interviews with **Dr. Mohammad Sadegh Beskari** and **Dr. Amirhossein Rasekh**
  on RFID careers, benefits (accuracy, speed) and risks (security, high deployment cost).
- **34–37** — introduction to **Pi** as an emotion-aware conversational AI assistant.
- **38–39** — news item: two people communicating through lucid dreams (REMspace, "Remmyo").
- **40** — teaser for Issue 2: **Internet of Bodies (IOB)**.

Recurring editorial themes: linking university to industry, employability, and introducing
practical technology to students in plain Persian.

## Issue 2 draft

`technofan-issue2-draft.html` picks up the IOB teaser: definition and three layers (on-body,
in-body, implanted), the bridge from RFID to IOB, applications, the four hard problems
(biometric privacy, device security, power/heat, consent), the role of all three majors, and a
responsible workflow for using LLMs with wearable signals. It ends with a teaser for Issue 3
(cybersecurity of medical devices). It is explicitly marked as a draft needing editorial and
clinical review; no interviews or statistics are attributed to real people.

## Regenerate

```bash
cd projects/Uni/technofan
python3 generate_issue1.py
```

Requires `pdftotext` (poppler-utils) and Python 3.

## The calendar (`calendar/`)

The calendar is not decoration: it is the machine check on the plan. It renders five
availability windows and 25 dated commitments, and **the build fails** if any deadline is
placed inside a frozen window (exams, Nowruz). A rule that only lives in prose gets broken;
this one lives in `scripts/build.ts`.

```bash
cd calendar
npm install
npm run build     # tsc (TypeScript 7) → data validation → docs/
npm run check     # validation only, writes nothing (use in CI)
npm run serve     # http://localhost:8099
```

What the build enforces, in order:

1. **Jalali conversion is self-tested** against 17 known Jalali↔Gregorian pairs and round-trips
   every day from 1404 to 1409. Wrong calendar math fails the build, not the reader.
2. **Windows are contiguous and cover the horizon** — a day that belongs to no window is an error.
3. **No event inside a frozen window** — the rule the whole schedule exists for.
4. **No workshop or gathering on a Friday** — submission deadlines are fine on Friday, a room
   booking is not.
5. Gates outside window A must be marked `tentative` until the spring term calendar is published.

Data lives in **one** file: `calendar/data/calendar.json`. The page, the fragments and the
`docs/calendar.json` copy are all built from it — never edit `docs/` directly.

htmx 4 is used for real: each window button fetches `fragments/window-X.html` into `#panel`.
Without JavaScript the page still reads, because the timeline, month grids and the default
panel are rendered at build time.

### No runtime dependencies

htmx, the font and the CSS are **vendored into `docs/assets/` at build time** from pinned
`devDependencies` (`htmx.org@4.0.2`, `@fontsource-variable/vazirmatn@5.3.0`). Nothing is
fetched from a CDN when a student opens the page — which is the same rule Workshop 10 teaches,
and the reason `fonts.googleapis.com` must not appear anywhere here.
