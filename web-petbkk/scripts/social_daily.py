"""ThailandPetHub: one card-news carousel a day, sent to Telegram for the operator to post.

    PYTHONPATH=. python web-petbkk/scripts/social_daily.py            # build + send today's post
    PYTHONPATH=. python web-petbkk/scripts/social_daily.py --no-send  # build only
    PYTHONPATH=. python web-petbkk/scripts/social_daily.py --list     # show the rotation

Same pipeline as cosmetics/social/daily.py (renderer CSS, Telegram helpers), other data:
 - special pets: clinics an owner wrote about bringing that animal to (hospital-signals.json)
 - 24h hospitals per city (hospitals.json, by Google review count)
 - two findings from review-report.json

Every number and name comes from web-petbkk/data at build time. Review text is never
quoted on a card: it is the owners' writing, not ours.

Output: web-petbkk/scripts/social_out/<date>/<topic>/NN.png + caption.txt
State:  web-petbkk/scripts/social_state.json
"""
from __future__ import annotations

import html
import json
import sys
from datetime import date
from pathlib import Path

from playwright.sync_api import sync_playwright

from cosmetics.social import make_cards as mc
from cosmetics.social.daily import _call, CHAT_ID

WEB = Path(__file__).resolve().parents[1]
DATA = WEB / "data"
OUT = Path(__file__).resolve().parent / "social_out"
STATE = Path(__file__).resolve().parent / "social_state.json"
SITE = "thailandpethub.com"
E = html.escape

CSS = mc.CSS.replace("#B4416A", "#15803D").replace("#F2A7C3", "#86EFAC").replace("#FBF6F1", "#F6FAF5") \
    .replace("#F8DCE7", "#DCFCE7") + """
.row { display: flex; justify-content: space-between; align-items: baseline; gap: 24px;
       background: #fff; border-radius: 22px; padding: 26px 32px; margin-top: 20px; }
.row .n { font-size: 38px; font-weight: 700; line-height: 1.25; }
.row .s { font-size: 26px; color: #8A7B75; margin-top: 6px; }
.row .v { font-size: 34px; font-weight: 700; color: #15803D; white-space: nowrap; }
.vs { display: grid; grid-template-columns: 1fr 1fr; gap: 24px; margin-top: 60px; }
.vs div { background: #fff; border-radius: 28px; padding: 44px 36px; }
.vs b { display: block; font-size: 130px; font-weight: 800; line-height: 1; color: #15803D; }
.vs .lo b { color: #9C8F8A; }
.vs span { display: block; font-size: 32px; color: #5B4D48; margin-top: 18px; }
.big { font-size: 170px; font-weight: 800; color: #15803D; line-height: 1; margin-top: 40px; }
"""

CITY_TH = {"bangkok": "กรุงเทพฯ", "nonthaburi": "นนทบุรี", "samutprakan": "สมุทรปราการ",
           "chiangmai": "เชียงใหม่", "pattaya": "พัทยา", "phuket": "ภูเก็ต"}
ANIMALS = {  # key: (Thai, hashtags)
    "rabbit": ("กระต่าย", "#กระต่าย #หมอกระต่าย #คนเลี้ยงกระต่าย"),
    "bird": ("นก", "#นกแก้ว #หมอนก #คนเลี้ยงนก"),
    "reptile": ("เต่า / สัตว์เลื้อยคลาน", "#เต่า #หมอเต่า #สัตว์เลื้อยคลาน"),
    "rodent": ("แฮมสเตอร์ / หนู / เม่นแคระ", "#แฮมสเตอร์ #เม่นแคระ #หมอสัตว์เล็ก"),
}
BASE_TAGS = "#โรงพยาบาลสัตว์ #สัตวแพทย์ #คนเลี้ยงสัตว์ #thailandpethub"


def page(body: str, idx: int, total: int, cls: str = "") -> str:
    foot = f'<div class="foot"><b>{SITE}</b><span>{idx}/{total}</span></div>'
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>'
            f'<body class="{cls}">{body}{foot}</body></html>')


def load():
    hospitals = json.loads((DATA / "hospitals.json").read_text(encoding="utf-8"))
    excluded = set(json.loads((DATA / "hospital-excluded.json").read_text(encoding="utf-8"))["excluded"])
    pub = {h["id"]: h for h in hospitals if h["id"] not in excluded}
    signals = json.loads((DATA / "hospital-signals.json").read_text(encoding="utf-8"))["hospitals"]
    report = json.loads((DATA / "review-report.json").read_text(encoding="utf-8"))
    lic = json.loads((DATA / "hospital-licenses.json").read_text(encoding="utf-8"))["licenses"]
    return pub, signals, report, lic


def name(h: dict) -> str:
    # Map names carry SEO tails ("... | เปิดบริการ 24 ชั่วโมง"); a card has no room for them.
    return (h.get("name_th") or h["name_en"]).split("|")[0].strip()


def rows(items: list[tuple[str, str, str]]) -> str:
    return "".join(f'<div class="row"><div><div class="n">{E(n)}</div><div class="s">{E(s)}</div></div>'
                   f'<div class="v">{E(v)}</div></div>' for n, s, v in items)


def vs(hi: float, lo: float) -> str:
    return (f'<div class="vs"><div><b>{hi}%</b><span>คลินิก 4.8 ดาวขึ้นไป</span></div>'
            f'<div class="lo"><b>{lo}%</b><span>คลินิกต่ำกว่า 4.4 ดาว</span></div></div>')


def cta(path: str, lead: str) -> tuple[str, str]:
    return (f'<div class="kicker">ดูรายชื่อทั้งหมด</div><h1 style="font-size:84px">โทรถามก่อนไปทุกครั้ง</h1>'
            f'<div class="lead">{lead}</div><div class="url">{SITE}{path}</div><div class="grow"></div>', "cta")


def animal_set(key: str, pub, signals, lic):
    th, tags = ANIMALS[key]
    found = []
    for hid, rec in signals.items():
        sig = (rec.get("animals") or {}).get(key)
        if sig and hid in pub:
            found.append((sig["count"], pub[hid]))
    if len(found) < 4:
        return None
    found.sort(key=lambda x: (-x[0], -(x[1].get("google_review_count") or 0)))
    top = found[:8]
    items = [(name(h), CITY_TH.get(h["city"], h["city"]) + (" · มีใบอนุญาตในทะเบียน" if h["id"] in lic else ""),
              f"{c} รีวิว") for c, h in top]
    slides = [
        (f'<div class="kicker">หมอสัตว์พิเศษ</div><h1>พา<em>{E(th)}</em><br>ไปหาหมอที่ไหนดี?</h1>'
         f'<div class="lead">เราอ่านรีวิว Google ภาษาไทย แล้วคัดคลินิกที่มีเจ้าของเขียนว่าพา{E(th)}ไปรักษาจริง '
         f'พบ <b>{len(found)} แห่ง</b></div><div class="grow"></div>', ""),
        (f'<h2>มีคนพา{E(th)}ไปมากที่สุด</h2>{rows(items[:4])}<div class="grow"></div>', ""),
    ]
    if len(items) > 4:
        slides.append((f'<h2>รายชื่อต่อ</h2>{rows(items[4:])}<div class="grow"></div>', ""))
    slides.append(cta("/hospital/exotic", f"ตัวเลขคือจำนวนรีวิวที่เอ่ยถึง{E(th)} ไม่ใช่การรับรองฝีมือ "
                                          "หมอเฉพาะทางอาจไม่ได้อยู่ทุกวัน"))
    caption = (f"พา{th}ไปหาหมอที่ไหนดี? 🐾\nเราคัดจากรีวิวจริงที่เจ้าของเขียนว่าพา{th}ไปรักษา พบ {len(found)} แห่ง\n"
               f"รายชื่อเต็มที่ {SITE}/hospital/exotic (โทรถามก่อนไปทุกครั้งนะคะ)\n\n{tags} {BASE_TAGS}")
    return slides, caption, f"หมอ{th}"


def open24_set(city: str, pub, signals, lic):
    found = [h for h in pub.values() if h["city"] == city and h["is_24h"]]
    if len(found) < 4:
        return None
    found.sort(key=lambda h: -(h.get("google_review_count") or 0))
    items = [(name(h), ("⭐ %.1f" % h["google_rating"] if h.get("google_rating") else "")
              + (" · มีใบอนุญาตในทะเบียน" if h["id"] in lic else ""),
              f"{h['google_review_count']:,} รีวิว") for h in found[:8]]
    cth = CITY_TH[city]
    slides = [
        (f'<div class="kicker">เก็บไว้ก่อนฉุกเฉิน</div><h1>โรงพยาบาลสัตว์<br><em>24 ชั่วโมง</em><br>{E(cth)}</h1>'
         f'<div class="lead">{len(found)} แห่งที่ระบุว่าเปิด 24 ชม. เรียงตามจำนวนรีวิว Google — เซฟไว้ก่อนต้องใช้</div>'
         f'<div class="grow"></div>', ""),
        (f'<h2>{E(cth)} · 24 ชม.</h2>{rows(items[:4])}<div class="grow"></div>', ""),
    ]
    if len(items) > 4:
        slides.append((f'<h2>รายชื่อต่อ</h2>{rows(items[4:])}<div class="grow"></div>', ""))
    slides.append(cta("/hospital/24h", "เวลาเปิดอาจเปลี่ยน โทรยืนยันก่อนออกจากบ้าน และบอกอาการสัตว์ให้ทีมเตรียมตัว"))
    caption = (f"เซฟไว้! โรงพยาบาลสัตว์ 24 ชั่วโมง {cth} 🚑\n{len(found)} แห่ง เรียงตามจำนวนรีวิว\n"
               f"ดูทั้งหมด + เบอร์โทร: {SITE}/hospital/24h\n\n#โรงพยาบาลสัตว์24ชั่วโมง #{cth.replace('ฯ','')} {BASE_TAGS}")
    return slides, caption, f"24시간 {cth}"


def clean_set(pub, signals, lic, report):
    sep = {s["key"]: s for s in report["separation"]}
    n = report["sample"]
    c, k = sep["clean"], sep["skilled"]
    slides = [
        (f'<div class="kicker">อ่านรีวิว {n["reviews"]:,} รีวิว</div><h1>คลินิกดาวสูง<br>เพราะ<em>สะอาด</em><br>มากกว่าหมอเก่ง</h1>'
         f'<div class="lead">รีวิว Google ของโรงพยาบาลสัตว์ {n["clinics"]:,} แห่ง นับว่าคนชมเรื่องอะไร</div><div class="grow"></div>', ""),
        (f'<h2>พูดถึง “สะอาด”</h2><div class="lead">สัดส่วนรีวิวที่เอ่ยถึง</div>{vs(c["top"], c["low"])}'
         f'<div class="lead" style="margin-top:60px;font-size:44px;font-weight:600;color:#2A2220">ต่างกันเกือบ 2 เท่า</div><div class="grow"></div>', ""),
        (f'<h2>พูดถึง “หมอเก่ง”</h2><div class="lead">สัดส่วนรีวิวที่เอ่ยถึง</div>{vs(k["top"], k["low"])}'
         f'<div class="lead">แทบไม่ต่างกัน — ดาวรีวิวบอกเรื่องความสะอาดและการดูแล มากกว่าฝีมือรักษา</div><div class="grow"></div>', ""),
        cta("/hospital/report", f"รีวิว Google เท่านั้น เก็บถึง {report['built']} เราไม่ได้ตรวจคุณภาพการรักษาเอง"),
    ]
    caption = (f"ดาวรีวิวโรงพยาบาลสัตว์บอกอะไรเราบ้าง? 🤔\nอ่าน {n['reviews']:,} รีวิว: คลินิกดาวสูงถูกชมเรื่องสะอาด {c['top']}% "
               f"(ดาวต่ำ {c['low']}%) แต่เรื่องหมอเก่งแทบเท่ากัน\nวิธีนับ: {SITE}/hospital/report\n\n{BASE_TAGS}")
    return slides, caption, "청결 vs 실력"


def replies_set(pub, signals, lic, report):
    r = report["replies"]
    pct = round(100 * r["negative_replied"] / r["negative"], 1)
    slides = [
        (f'<div class="kicker">รีวิวติดลบ {r["negative"]:,} รีวิว</div><h1>คลินิกตอบกลับ<br>แค่ <em>{pct}%</em></h1>'
         f'<div class="lead">และ {r["never"]} จาก {r["clinics"]} คลินิก ไม่เคยตอบรีวิวติดลบเลย</div><div class="grow"></div>', ""),
        (f'<h2>ก่อนเลือกคลินิก ลองดูว่า…</h2><div class="steps">'
         f'<div class="step"><div class="n">1</div><div>เปิดรีวิว 1–2 ดาว ดูว่าคลินิกตอบไหม ตอบยังไง</div></div>'
         f'<div class="step"><div class="n">2</div><div>เช็กเลขใบอนุญาตสถานพยาบาลสัตว์ (กรมปศุสัตว์)</div></div>'
         f'<div class="step"><div class="n">3</div><div>ถามราคาล่วงหน้า ว่ารวมตรวจเลือด / VAT / ค่าฝากนอนไหม</div></div>'
         f'</div><div class="grow"></div>', ""),
        cta("/hospital/report", f"นับจากรีวิว Google เก็บถึง {report['built']}"),
    ]
    caption = (f"รีวิวติดลบ {r['negative']:,} รีวิว คลินิกตอบกลับแค่ {pct}% 😶\n3 อย่างที่ควรเช็กก่อนพาน้องไปหาหมอ\n"
               f"{SITE}/hospital/report\n\n{BASE_TAGS}")
    return slides, caption, "부정리뷰 답변률"


TOPICS = (
    [("report_clean", lambda d: clean_set(*d))]
    + [(f"open24_{c}", (lambda c: lambda d: open24_set(c, *d[:3]))(c)) for c in ("bangkok", "chiangmai")]
    + [(f"animal_{a}", (lambda a: lambda d: animal_set(a, *d[:3]))(a)) for a in ("rabbit", "reptile")]
    + [("report_replies", lambda d: replies_set(*d))]
    + [(f"open24_{c}", (lambda c: lambda d: open24_set(c, *d[:3]))(c)) for c in ("pattaya", "phuket")]
    + [(f"animal_{a}", (lambda a: lambda d: animal_set(a, *d[:3]))(a)) for a in ("bird", "rodent")]
)


def render(slides, d: Path) -> list[Path]:
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.png"):
        old.unlink()
    files = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1080, "height": 1350})
        for i, (body, cls) in enumerate(slides, 1):
            pg.set_content(page(body, i, len(slides), cls), wait_until="networkidle")
            pg.evaluate("document.fonts.ready")
            f = d / f"{i:02d}.png"
            pg.screenshot(path=str(f))
            files.append(f)
        b.close()
    return files


def send(files, caption, title, folder):
    _call("sendMessage", {"chat_id": CHAT_ID, "text":
          f"🐾 ThailandPetHub 오늘 카드뉴스 ({len(files)}장)\n주제: {title}\n\n"
          f"사진 저장 → 인스타·틱톡·페북 페이지에 순서대로, 아래 메시지를 캡션으로.\n\nPC 폴더: {folder}"})
    _call("sendMediaGroup", {"chat_id": CHAT_ID, "media": [{"type": "photo", "media": f"attach://p{i}"} for i in range(len(files))]},
          {f"p{i}": f for i, f in enumerate(files)})
    _call("sendMessage", {"chat_id": CHAT_ID, "text": caption})


def main(argv):
    st = json.loads(STATE.read_text(encoding="utf-8")) if STATE.exists() else {"next": 0, "history": []}
    today = date.today().isoformat()
    if "--list" in argv:
        for i, (k, _) in enumerate(TOPICS):
            print(("-> " if i == st["next"] % len(TOPICS) else "   ") + k)
        return
    if any(h["date"] == today for h in st["history"]) and "--force" not in argv:
        print("already built today; pass --force")
        return
    pub, signals, report, lic = load()
    for step in range(len(TOPICS)):
        idx = (st["next"] + step) % len(TOPICS)
        key, fn = TOPICS[idx]
        built = fn((pub, signals, lic, report))
        if built:
            break
    else:
        raise SystemExit("no topic could be built")
    slides, caption, title = built
    d = OUT / today / key
    files = render(slides, d)
    (d / "caption.txt").write_text(caption, encoding="utf-8")
    print(key, len(files), "slides ->", d)
    if "--no-send" in argv:
        return
    send(files, caption, title, d)
    st["next"] = idx + 1
    st["history"].append({"date": today, "topic": key})
    STATE.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")
    print("sent to Telegram")


if __name__ == "__main__":
    main(sys.argv[1:])
