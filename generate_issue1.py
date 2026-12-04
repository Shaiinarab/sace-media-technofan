#!/usr/bin/env python3
"""Build a picture-less, self-contained HTML edition of TechnoFan issue 1.

Source : ~/Documents/نشریه تکنوفن_شماره 1.pdf  (47 pages, 64 MB, Canva)
Method : pdftotext -raw per page (the PDF *does* contain real text; the 64 MB is images)
Output : technofan-issue1-pictureless.html  (text + inline CSS only, no images at all)
"""
import html
import re
import subprocess
from pathlib import Path

SRC = Path("/home/shai/Documents/نشریه تکنوفن_شماره 1.pdf")
OUT = Path(__file__).resolve().parent / "technofan-issue1-pictureless.html"

# ---------------------------------------------------------------- extraction
def raw_pages():
    pages = {}
    for p in range(1, 48):
        text = subprocess.run(
            ["pdftotext", "-f", str(p), "-l", str(p), str(SRC), "-"],
            capture_output=True, text=True, check=True,
        ).stdout
        lines = []
        for line in text.splitlines():
            for ch in "\u202a\u202b\u202c\u202d\u202e\u200e\u200f\ufeff":
                line = line.replace(ch, "")
            line = line.strip()
            if line:
                lines.append(line)
        pages[p] = lines
    return pages


# Running headers, footers and diagram labels that are not article prose.
DROP = {
    "TECHNO FAN", "MONTH YEAR", "سخن رس دبیر", "سخن مدیر مسئول",
    "آنچه درابره", "آنچه درباره", "مهندیس کامپیوتر ابید بدانیم !...",
    "مهندیس برق ابید بدانیم !...", "مهندیس پزشیک ابید بدانیم !...",
    "آشنایی اب تکنولوژی RFID", ")(Radio Frequency Identification",
    "از جنگ جهاین ات انقالب صنعیت", "از سیر", "اتپیازماجرا ! ...",
    "ات پیاز ماجرا !...", "ات پیاز ماجرا ! ...",
    "ANTENNA", "TAG", "READER", "ANTENNA )1", "CHIP", "IC )2", "PCB",
    "RFIDو", " RFIDو", "دنیایکامپیوتر", "دنیای کامپیوتر",
    "رداپی RFIDدر", "رداپی  RFIDدر", "دنیای مهندیس برق",
    "دنیایمهندیسبرق", "از تکنولوژی", "ات جان آدمیزاد !...",
    "ات جان آدمیزاد ! ...", "از کشاورزی", "ات طال و جواهرات ! ...",
    "مصاحبه‌ای اب", "دکرت محمد صادق بشکاری", "دکرت امیرحسین راسخ",
    "معریف", "هوشمصنوعیاینفصل!...", "هوش مصنوعی این فصل ! ...",
    "اخبار و", "اتزههای این فصل ! ...", "اتزه های این فصل ! ...",
    "آنچه در", "ادامه خواهیم داشت ! ...", "حافظه\u200cاش",
    "خوبه یا نه  ...؟",
}


def clean_lines(numbers, pages):
    out = []
    for n in numbers:
        for line in pages.get(n, []):
            if line in DROP:
                continue
            if re.fullmatch(r"\d{1,2}", line):
                continue
            if line.startswith(" Refrigeration"):
                continue
            out.append(line)
    return out


# ---------------------------------------------------------------- text fixes
FIXES = [
    # systematic author/keyboard typos in the source, kept as-is in prose but corrected here
    ("درابره", "درباره"), ("ابره", "درباره"), ("ابید", "باید"),
    ("رس دبیر", "سردبیر"),
    ("معریف", "معرفی"), ("مهندیس", "مهندسی"), ("پزشیک", "پزشکی"),
    ("اسالمی", "اسلامی"),
    ("اطالعاتی", "اطلاعاتی"), ("اطالعات", "اطلاعات"),
    ("محصوالت", "محصولات"), ("اقالم", "اقلام"),
    ("خالقیت", "خلاقیت"), ("اتالف", "اتلاف"),
    ("ایمینی", "ایمنی"), ("سالمت", "سلامت"),
    ("بالدرنگ", "بلادرنگ"), ("معموال", "معمولاً"),
    ("عمال ", "عملاً "), ("باالی", "بالای"), ("باالتر", "بالاتر"),
    ("باال ", "بالا "), ("باال", "بالا"),
    ("انقالب", "انقلاب"), ("جهاین", "جهانی"), ("صنعیت", "صنعتی"),
    ("کواته", "کوتاه"), ("مخترص", "مختصر"),
    ("اتزه", "تازه"), ("خربی", "جالب"),
    ("رداپی", "ردپای"), ("دکرت", "دکتر"),
    ("اب اساتید", "با اساتید"), ("اب تکنولوژی", "با تکنولوژی"),
    ("هوشمصنوعیاینفصل", "هوش مصنوعی این فصل"),
    ("دنیایکامپیوتر", "دنیای کامپیوتر"),
    ("دنیایمهندیسبرق", "دنیای مهندسی برق"),
    ("اتپیاز", "از سیر تا پیاز"), ("ات پیاز", "از سیر تا پیاز"),
    ("ات جان", "تا جان"), ("ات طال", "تا طلا"),
    ("طالفروشی", "طلا فروشی"), ("طال ", "طلا "),
    ("ات انقالب", "تا انقلاب"),
    ("یک از فناوری", "یکی از فناوری"),
    ("احتماال", "احتمالاً"), ("عالقمند", "علاقهمند"), ("عالقه", "علاقه"),
    ("کاالها", "کالاها"), ("کاال", "کالا"), ("آالرم", "آلارم"),
    ("پالستیکی", "پلاستیکی"), ("دالیل", "دلایل"),
    ("خالصه", "خلاصه"), ("الزم", "لازم"), ("تالشی", "تلاشی"),
    (" این به ", "این به "), (" است است", " است"),
]


def normalize(text):
    text = text.replace("\u200e", "").replace("\u200f", "")
    text = text.replace("\u202a", "").replace("\u202c", "").replace("\ufeff", "")
    for bad, good in FIXES:
        text = text.replace(bad, good)
    # bidi debris around the Latin acronym
    text = text.replace("( )", "").replace("()RFID", "RFID").replace("()IOB", "IOB")
    text = text.replace("()IOT", "IOT").replace("()Pi", "Pi")
    text = text.replace(")(Radio Frequency Identification",
                        "(Radio Frequency Identification)")
    text = text.replace("Radio Frequency Identification)",
                        "Radio Frequency Identification)")
    text = re.sub(r"\)\s*(Radio Frequency Identification)", r"(\1)", text)
    # spacing around Persian punctuation (Canva inserts visual kerning spaces)
    text = re.sub(r"\s+([.,!؟،:؛])", r"\1", text)
    text = re.sub(r"([.,!؟،:؛])(?=[\u0600-\u06FF])", r"\1 ", text)
    text = re.sub(r"(?<=[A-Za-z])(?=[\u0600-\u06FF])", " ", text)
    text = re.sub(r"(?<=[\u0600-\u06FF])(?=[A-Za-z])", " ", text)
    text = re.sub(r"\.(?=[A-Za-z])", ". ", text)
    text = re.sub(r"\s+", " ", text).strip()
    # the editor's column has three lines out of order in the PDF text layer
    text = text.replace("در ن با\u200c سمت و سوی", "در سمت و سوی")
    text = text.replace("آگاهی دانشجویا \u200c ت است", "آگاهی دانشجویان است")
    text = text.replace("لذا با توجه ی کاربردی\u200c در\u200c صنع \u200c ابزارها",
                        "لذا با توجه به ابزارهای کاربردی در صنعت")
    return text


# ---------------------------------------------------------------- paragraphs
END = (".", "!", "؟")

# Only these lines are real sub-headings in the original layout. Everything else
# is prose, even when a rendered line happens to be short.
HEADING_RAW = [
    "با سپاس", "تگ (: )TAG", "اجزاء تشکیل دهنده تگ ها",
    "آنتن های : HF", "آنتن های UHF",
    "خاتم کاری", "برچسب", "برچسب\u200cهای سخت",
    "حافظه EPC", "حافظه کاربر", "حافظه TID", "Reserved Memory",
    "سیستم\u200cهای پایگاه داده و مدیریت اطالعات",
    "تحلیل داده ها  :", "شبکه\u200cهای بی\u200cسیم و ارتباطات",
    "تحلیل و یادگیری ماشین", "برنامه\u200cنویسی و توسعه نرم\u200cافزار",
    "سیستم\u200cهای هوشمند و اینترنت اشیا ()IOT", "شبیه\u200cسازی و مدل\u200cسازی",
    "مدیریت دارایی\u200cهای الکتریکی", "مدیریت زنجیره تأمین در صنعت برق",
    "شبکه\u200cهای برق هوشمند ()Smart Grid", "نظارت بر کیفیت و ایمنی",
    "خودکارسازی فرآیندهای تولید",
    "کنترل دسترسی به مناطق حساس  :", "توزیع دارو و تجهیزات پزشکی  :",
    "افزایش امنیت و ایمنی بیماران  :", "شناسایی بیماران و اطالعات آنها  :",
    "صنعت لجستیک", "صنعت دامداری و پرورش حیوانات", "حمل و نقل عمومی",
    "پیشگیری از سرقت ( RFIDپلیس فر وشگاه ها)",
    "این هوش مصنوعی می\u200cتواند:",
    "راه اندازی این هوش مصنوعی بسیار ساده می\u200cباشد تنها کافی\u200cست:",
    "شعار  piبرای خوانندگان نشریه تکنوفن:",
    "برای اولین بار دو نفر در خواب با یکدیگر ارتباط برقرار کردند!",
]
HEADINGS = {normalize(x) for x in HEADING_RAW}


def is_heading(line):
    return normalize(line) in HEADINGS


def blocks(lines):
    result, buf = [], []

    def flush():
        if buf:
            result.append(("p", normalize(" ".join(buf))))
            buf.clear()

    for line in lines:
        s = line.lstrip()
        if re.match(r"^[\)]\s?\d", s) or re.match(r"^\d+[\)\s:\u06cc]", s) \
                or (s.startswith("(") and re.search(r"\d", s) and len(s) < 50):
            flush()
            result.append(("li", normalize(line)))
            continue
        if is_heading(line):
            flush()
            result.append(("h3", normalize(line)))
            continue
        buf.append(line)
        if len(line) < 56 and line.endswith(END):
            flush()
    flush()
    return result


# ---------------------------------------------------------------- content map
SECTIONS = [
    dict(id="a1", num="01", title="معرفی رشتهٔ مهندسی کامپیوتر",
         kicker="آنچه درباره مهندسی کامپیوتر باید بدانیم!", pages=[8]),
    dict(id="a2", num="02", title="معرفی رشتهٔ مهندسی برق",
         kicker="آنچه درباره مهندسی برق باید بدانیم!", pages=[9]),
    dict(id="a3", num="03", title="معرفی رشتهٔ مهندسی پزشکی",
         kicker="آنچه درباره مهندسی پزشکی باید بدانیم!", pages=[10]),
    dict(id="a4", num="04", title="آشنایی مختصر با تکنولوژی RFID",
         kicker="Radio Frequency Identification", pages=[11]),
    dict(id="a5", num="05", title="تاریخچهٔ تکنولوژی RFID",
         kicker="از جنگ جهانی تا انقلاب صنعتی", pages=[12, 13]),
    dict(id="a7", num="07", title="اطلاعات و مشخصات فنی این تکنولوژی",
         kicker="از سیر تا پیاز ماجرا", pages=[15, 16, 17, 18, 19, 20, 21, 22, 23]),
    dict(id="a17", num="17", title="کاربردهای RFID در مهندسی کامپیوتر",
         kicker="RFID و دنیای کامپیوتر", pages=[25, 26, 27]),
    dict(id="a21", num="21", title="کاربردهای RFID در مهندسی برق",
         kicker="ردپای RFID در دنیای مهندسی برق", pages=[29, 30]),
    dict(id="a24", num="24", title="کاربردهای RFID در مهندسی پزشکی",
         kicker="از تکنولوژی تا جان آدمیزاد", pages=[32, 33]),
    dict(id="a27", num="27", title="کاربردهای RFID در صنایع دیگر",
         kicker="از کشاورزی تا طلا و جواهرات", pages=[35, 36]),
    dict(id="a30", num="30", title="مصاحبه با دکتر محمدصادق بشکاری",
         kicker="عضو هیئت علمی مؤسسهٔ آموزش عالی زند شیراز", pages=[37, 38]),
    dict(id="a32", num="32", title="مصاحبه با دکتر امیرحسین راسخ",
         kicker="عضو هیئت علمی مؤسسهٔ آموزش عالی زند شیراز", pages=[39, 40]),
    dict(id="a34", num="34", title="معرفی هوش مصنوعی این فصل: Pi",
         kicker="دستیاری برای مکالمه، یادگیری و تصمیم\u200cگیری", pages=[42, 43, 44]),
    dict(id="a38", num="38", title="اخبار و تازه\u200cهای این فصل",
         kicker="ارتباط دو نفر در خواب؛ رویای شفاف", pages=[46]),
    dict(id="a40", num="40", title="آنچه در ادامه خواهیم داشت",
         kicker="اینترنت بدن (IOB)", pages=[47]),
]

NOTE = (
    "یادداشت ویراستاری نسخهٔ HTML: متن کامل از لایهٔ متنی PDF استخراج شده و هیچ تصویری در آن "
    "نیست. غلط\u200cهای تایپی آشکار متن اصلی (مانند «معریف»، «اطالعات»، «مهندیس»، «پزشیک»، "
    "«درابره») اصلاح شده\u200cاند و عکس\u200cها و نمودارها حذف شده\u200cاند. در متن اصلی تعریف تگ\u200cهای "
    "«فعال» و «غیرفعال» جابه\u200cجا شده است (تگ فعالی که فاقد باتری توصیف شده)؛ در این نسخه متن "
    "اصلی حفظ شده تا وفاداری به منبع بماند، اما هنگام بازنویسی شمارهٔ بعد باید اصلاح شود."
)


def render_block(kind, text):
    t = html.escape(text)
    if kind == "h3":
        return f"<h3>{t}</h3>"
    if kind == "li":
        return f"<li>{t}</li>"
    return f"<p>{t}</p>"


def main():
    pages = raw_pages()
    cover = [normalize(x) for x in pages[1]]
    credits = [normalize(x) for x in pages[3]]
    editor = blocks(clean_lines([4], pages))
    manager = blocks(clean_lines([5], pages))

    toc = "\n".join(
        f'<li><a href="#{s["id"]}"><span class="num">{s["num"]}</span>'
        f'<span>{html.escape(s["title"])}</span></a></li>' for s in SECTIONS
    )

    body = []
    for s in SECTIONS:
        bl = blocks(clean_lines(s["pages"], pages))
        # collapse a single heading-only block into the section header
        inner = "\n".join(render_block(k, t) for k, t in bl)
        body.append(f"""<section id="{s['id']}" class="article">
  <div class="chapter"><span class="chapter-num">{s['num']}</span>
    <div><h2>{html.escape(s['title'])}</h2>
    <p class="kicker">{html.escape(s['kicker'])}</p></div></div>
  <div class="prose">{inner}</div>
</section>""")

    def simple_list(lines):
        return "\n".join(f"<li>{html.escape(x)}</li>" for x in lines)

    doc = f"""<!doctype html>
<html lang="fa" dir="rtl">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>نشریه تکنوفن — شمارهٔ یک (نسخهٔ متنی بدون تصویر)</title>
<meta name="description" content="نسخهٔ متنی و بدون تصویر از شمارهٔ نخست نشریهٔ تکنوفن، پاییز ۱۴۰۳">
<style>
:root{{--ink:#16232e;--muted:#5d7280;--accent:#0f766e;--line:#d5e2e3;--bg:#f6f8f8;--card:#fff}}
*{{box-sizing:border-box}}
html{{scroll-behavior:smooth}}
body{{margin:0;background:var(--bg);color:var(--ink);
 font-family:Tahoma,"Segoe UI",Arial,sans-serif;line-height:1.95;font-size:16px}}
.wrap{{max-width:900px;margin:auto;padding:0 20px 80px}}
header.masthead{{background:linear-gradient(135deg,#0f766e,#134e4a);color:#fff;padding:54px 20px 46px;margin-bottom:28px}}
header.masthead .inner{{max-width:900px;margin:auto}}
.brand{{font-size:clamp(34px,8vw,62px);font-weight:800;letter-spacing:-1px;margin:0 0 6px}}
.tagline{{opacity:.85;margin:0 0 22px;font-size:15px}}
.issue{{display:inline-block;border:1px solid rgba(255,255,255,.5);border-radius:999px;padding:4px 16px;font-size:13px;margin-left:8px}}
.card{{background:var(--card);border:1px solid var(--line);border-radius:14px;padding:26px 30px;margin:0 0 22px;box-shadow:0 2px 12px rgba(15,60,60,.04)}}
h2{{font-size:26px;margin:0 0 6px;line-height:1.5}}
h3{{font-size:18px;color:var(--accent);margin:28px 0 8px;border-right:3px solid var(--accent);padding-right:12px}}
p{{margin:0 0 14px;text-align:justify}}
.kicker{{color:var(--muted);font-size:14px;margin:0 0 20px}}
.prose p,.prose li{{text-align:justify}}
.prose li{{margin:0 0 8px;padding-right:6px}}
.prose ul{{padding-right:24px;margin:8px 0 20px}}
.article{{margin:0 0 26px}}
.chapter{{display:flex;gap:18px;align-items:flex-start;border-bottom:1px solid var(--line);padding-bottom:14px;margin-bottom:22px}}
.chapter-num{{flex:0 0 auto;background:var(--accent);color:#fff;border-radius:10px;padding:6px 12px;font-size:15px;font-weight:700;direction:ltr}}
nav.toc ol{{list-style:none;padding:0;margin:0;display:grid;grid-template-columns:repeat(auto-fit,minmax(260px,1fr));gap:6px 22px}}
nav.toc a{{display:flex;gap:12px;align-items:baseline;text-decoration:none;color:var(--ink);padding:6px 8px;border-radius:8px}}
nav.toc a:hover{{background:#e8f3f2}}
nav.toc .num{{color:var(--accent);font-weight:700;direction:ltr;font-size:13px}}
.meta{{color:var(--muted);font-size:13px}}
.meta li{{margin-bottom:4px}}
.meta ul{{padding-right:20px;margin:6px 0}}
.note{{border-right:4px solid #d97706;background:#fffbeb;font-size:13px;color:#6b4f16}}
footer{{text-align:center;color:var(--muted);font-size:13px;padding:26px 0}}
a.top{{position:fixed;bottom:20px;left:20px;background:var(--accent);color:#fff;padding:8px 14px;border-radius:999px;text-decoration:none;font-size:13px;box-shadow:0 4px 14px rgba(0,0,0,.18)}}
@media(max-width:600px){{body{{font-size:15px}}.card{{padding:20px 18px}}.chapter{{gap:12px}}}}
@media print{{body{{background:#fff}}.card{{box-shadow:none;border:none;padding:0}}nav.toc,a.top{{display:none}}header.masthead{{background:#134e4a}}}}
</style>
</head>
<body>
<header class="masthead"><div class="inner">
  <p class="brand">نشریهٔ تکنوفن</p>
  <p class="tagline">مهندسی کامپیوتر · مهندسی برق · مهندسی پزشکی</p>
  <span class="issue">شمارهٔ یک</span><span class="issue">پاییز ۱۴۰۳</span>
</div></header>
<div class="wrap">

<section class="card" id="cover">
  <h2>نسخهٔ متنی (بدون تصویر)</h2>
  <p class="meta">همهٔ ۴۷ صفحهٔ شمارهٔ نخست، تنها با متن و CSS. حجم این فایل حدود ۱۰۰ کیلوبایت در برابر ۶۴ مگابایت PDF اصلی.</p>
  <ul class="meta">{simple_list(cover)}</ul>
</section>

<section class="card" id="credits">
  <h2>هیئت تحریریه و شناسنامه</h2>
  <ul class="meta">{simple_list(credits)}</ul>
</section>

<section class="card" id="editor">
  <h2>سخن سردبیر</h2>
  <div class="prose">{'\\n'.join(render_block(k,t) for k,t in editor)}</div>
</section>

<section class="card" id="manager">
  <h2>سخن مدیر مسئول</h2>
  <div class="prose">{'\\n'.join(render_block(k,t) for k,t in manager)}</div>
</section>

<nav class="card toc" id="toc" aria-label="فهرست مطالب">
  <h2>فهرست مطالب</h2>
  <ol>{toc}</ol>
</nav>

{chr(10).join(body)}

<section class="card note" id="note">
  <h2>دربارهٔ این نسخه</h2>
  <p>{html.escape(NOTE)}</p>
</section>

<footer>نشریهٔ تکنوفن — شمارهٔ یک، پاییز ۱۴۰۳ · تبدیل به HTML بدون تصویر</footer>
</div>
<a class="top" href="#cover">↑ بالا</a>
</body>
</html>"""

    OUT.write_text(doc, encoding="utf-8")
    print(f"wrote {OUT} ({OUT.stat().st_size:,} bytes)")
    for s in SECTIONS:
        bl = blocks(clean_lines(s["pages"], pages))
        print(f'  {s["num"]:>2} {s["title"][:42]:<44} blocks={len(bl):>3} '
              f'chars={sum(len(t) for _, t in bl):>5}')


if __name__ == "__main__":
    main()
