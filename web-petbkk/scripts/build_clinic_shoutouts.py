"""Per-clinic "share this" images, built only from facts the site already publishes.

    PYTHONPATH=. python web-petbkk/scripts/build_clinic_shoutouts.py

A clinic gets an image when at least one of these is true (same rules as the page that shows it):
  - answers bad reviews:   review-report.json `answerers` (>=3 of 1-2 star reviews, answered >=3/4) -> /hospital/report
  - sees exotic pets:      hospital-signals.json, an owner wrote about bringing a special animal  -> /hospital/exotic
  - foreign owners review: hospital-profiles.json, >=3 non-Thai reviews and >=15% of text reviews  -> /english-speaking-vets
The DLD licence line is added when the clinic has one, but on its own it does not earn an image
(the licence badge already covers that).

Nothing on an image ranks or recommends: every line is a count with where it came from.

Output:
  web-petbkk/public/share/<slug>.png         1080x1080, what the clinic posts
  web-petbkk/data/clinic-shoutouts.json      facts per slug, read by /for-clinics
  data/outreach/petbkk_shoutouts_<date>.csv  who to contact, how, and the message to send
"""
from __future__ import annotations

import csv
import datetime as dt
import html
import json
import subprocess
import sys
from pathlib import Path

from playwright.sync_api import sync_playwright

WEB = Path(__file__).resolve().parents[1]
ROOT = WEB.parent
DATA = WEB / "data"
PUBLIC = WEB / "public" / "share"
SITE = "https://www.thailandpethub.com"
E = html.escape
TODAY = dt.date.today()

SPECIAL = ["rabbit", "rodent", "bird", "reptile", "sugarglider", "exotic"]
MIN_FX_REVIEWS, MIN_FX_SHARE = 3, 0.15          # app/english-speaking-vets/page.tsx
CITY_TH = {"bangkok": "กรุงเทพฯ", "chiangmai": "เชียงใหม่", "pattaya": "พัทยา", "phuket": "ภูเก็ต",
           "nonthaburi": "นนทบุรี", "samutprakan": "สมุทรปราการ"}


def slugs() -> dict[str, str]:
    p = WEB / "scripts" / "_slugs.json"
    tmp = WEB / "scripts" / "_tmp_slugs.ts"
    tmp.write_text("import { loadHospitals, hospitalSlug } from '../lib/hospitals'\n"
                   "const o: Record<string,string> = {}\n"
                   "for (const h of loadHospitals()) o[h.id] = hospitalSlug(h)\n"
                   "console.log(JSON.stringify(o))\n", encoding="utf-8")
    try:
        out = subprocess.run("npx --yes tsx scripts/_tmp_slugs.ts", cwd=WEB, shell=True,
                             capture_output=True, text=True, encoding="utf-8", check=True).stdout
        p.write_text(out, encoding="utf-8")
    finally:
        tmp.unlink(missing_ok=True)
    return json.loads(p.read_text(encoding="utf-8"))


def load_json(name):
    return json.loads((DATA / name).read_text(encoding="utf-8"))


def facts() -> dict[str, dict]:
    slug = slugs()
    hospitals = {h["id"]: h for h in load_json("hospitals.json") if h["id"] in slug}
    report = load_json("review-report.json")
    signals = load_json("hospital-signals.json")["hospitals"]
    profiles = load_json("hospital-profiles.json")["hospitals"]
    lic = load_json("hospital-licenses.json")["licenses"]

    out: dict[str, dict] = {}

    def rec(hid):
        h = hospitals[hid]
        return out.setdefault(slug[hid], {
            "id": hid, "name": (h.get("name_th") or h["name_en"]).split("|")[0].strip(),
            "city": h["city"], "lines": [], "pages": [],
        })

    for a in report["answerers"]:
        if a["id"] in hospitals:
            r = rec(a["id"])
            r["lines"].append({"kind": "answers", "th": f"ตอบรีวิว 1–2 ดาว {a['replied']} จาก {a['of']} ครั้ง",
                               "en": f"Answered {a['replied']} of {a['of']} one- and two-star reviews"})
            r["pages"].append("/hospital/report")
    for hid, s in signals.items():
        animals = s.get("animals") or {}
        kinds = [(k, animals[k]) for k in SPECIAL if k in animals]
        if hid in hospitals and kinds:
            kinds.sort(key=lambda x: -x[1]["count"])
            n = sum(v["count"] for _, v in kinds)
            names = ", ".join(v["label_th"] for _, v in kinds[:3])
            r = rec(hid)
            r["lines"].append({"kind": "exotic", "th": f"เจ้าของเขียนรีวิวว่าพา{names}มารักษา ({n} รีวิว)",
                               "en": f"{n} owner reviews mention bringing " + ", ".join(v['label_en'] for _, v in kinds[:3])})
            r["pages"].append("/hospital/exotic")
    for hid, p in profiles.items():
        L = p.get("languages") or {}
        if hid in hospitals and L.get("with_text") and L.get("non_thai", 0) >= MIN_FX_REVIEWS \
                and L["non_thai"] / L["with_text"] >= MIN_FX_SHARE:
            r = rec(hid)
            r["lines"].append({"kind": "expat", "th": f"รีวิวจากเจ้าของชาวต่างชาติ {L['non_thai']} รีวิว",
                               "en": f"{L['non_thai']} reviews from owners writing in other languages"})
            r["pages"].append("/english-speaking-vets")
    for s, r in out.items():
        if r["id"] in lic:
            r["license_no"] = lic[r["id"]]["license_no"]
            r["lines"].append({"kind": "licence", "th": f"พบในทะเบียนกรมปศุสัตว์ เลขที่ {r['license_no']}",
                               "en": f"Found in the DLD clinic register, no. {r['license_no']}"})
    return out


CSS = """
@import url('https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700;800&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1080px; height: 1080px; }
body { font-family: 'Prompt', sans-serif; background: #F6FAF5; color: #1F2A1F;
       display: flex; flex-direction: column; padding: 70px 76px 56px; }
.k { font-size: 30px; font-weight: 600; color: #15803D; }
h1 { font-size: 66px; line-height: 1.18; font-weight: 800; margin-top: 18px; }
.city { font-size: 30px; color: #6B7A6B; margin-top: 10px; }
.l { display: flex; gap: 22px; align-items: flex-start; background: #fff; border-radius: 24px;
     padding: 26px 30px; margin-top: 18px; font-size: 32px; line-height: 1.4; font-weight: 500; }
.l b { width: 46px; height: 46px; border-radius: 50%; background: #15803D; color: #fff; flex-shrink: 0;
       display: flex; align-items: center; justify-content: center; font-size: 28px; margin-top: 2px; }
.g { flex: 1; }
.f { font-size: 24px; color: #6B7A6B; line-height: 1.5; border-top: 2px solid #DCE7DA; padding-top: 22px; }
.f u { text-decoration: none; color: #15803D; font-weight: 600; font-size: 28px; }
"""


def page(slug: str, r: dict) -> str:
    rows = "".join(f'<div class="l"><b>✓</b><div>{E(x["th"])}</div></div>' for x in r["lines"])
    size = "66px" if len(r["name"]) < 34 else "52px"
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head><body>'
            f'<div class="k">ข้อมูลจาก ThailandPetHub</div><h1 style="font-size:{size}">{E(r["name"])}</h1>'
            f'<div class="city">{E(CITY_TH.get(r["city"], r["city"]))}</div>{rows}<div class="g"></div>'
            f'<div class="f">นับจากรีวิว Google และทะเบียนกรมปศุสัตว์ · ไม่ใช่การจัดอันดับ<br>'
            f'<u>thailandpethub.com/hospital/{E(slug)}</u></div></body></html>')


def message(slug: str, r: dict) -> str:
    lines = "\n".join(f"- {x['th']}" for x in r["lines"])
    return (f"สวัสดีค่ะ ติดต่อจาก ThailandPetHub (thailandpethub.com) เว็บไซต์รวมข้อมูลโรงพยาบาลสัตว์ค่ะ\n\n"
            f"เราอ่านรีวิว Google ของคลินิกสัตว์ 795 แห่ง และ {r['name']} มีข้อมูลที่น่าสนใจดังนี้\n{lines}\n\n"
            f"เราทำภาพสรุปไว้ให้ ถ้าอยากนำไปโพสต์บนเพจของคลินิก ใช้ได้เลยฟรี ไม่มีเงื่อนไขค่ะ\n"
            f"ภาพ: {SITE}/share/{slug}.png\nหน้าคลินิก: {SITE}/hospital/{slug}\n\n"
            f"ถ้ามีข้อมูลไหนไม่ถูกต้อง แจ้งกลับมาได้เลยค่ะ ขอบคุณค่ะ 🙏")


def main() -> None:
    data = facts()
    keep = {s: r for s, r in data.items() if any(x["kind"] != "licence" for x in r["lines"])}
    PUBLIC.mkdir(parents=True, exist_ok=True)
    for old in PUBLIC.glob("*.png"):
        if old.stem not in keep:
            old.unlink()
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1080, "height": 1080})
        for s, r in keep.items():
            pg.set_content(page(s, r), wait_until="networkidle")
            pg.evaluate("document.fonts.ready")
            pg.screenshot(path=str(PUBLIC / f"{s}.png"))
        b.close()
    (DATA / "clinic-shoutouts.json").write_text(json.dumps(
        {"built": TODAY.isoformat(), "note": "Facts per clinic for its share image; see scripts/build_clinic_shoutouts.py",
         "clinics": {s: {k: v for k, v in r.items() if k != "id"} for s, r in keep.items()}},
        ensure_ascii=False, indent=1), encoding="utf-8")

    hospitals = {h["id"]: h for h in load_json("hospitals.json")}
    emails = {}
    for f in sorted((ROOT / "data" / "outreach").glob("petbkk_clinic_emails_*.csv")):
        for row in csv.DictReader(f.open(encoding="utf-8-sig")):
            em = [e for e in row["emails"].split(";") if e and "petmap.co" not in e and "cmhy.city" not in e]
            if em:
                emails[row["id"]] = ";".join(em)
    out = ROOT / "data" / "outreach" / f"petbkk_shoutouts_{TODAY:%Y%m%d}.csv"
    with out.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["name", "city", "facts", "email", "facebook", "website", "phone", "image", "message_th", "contacted", "posted"])
        for s, r in sorted(keep.items(), key=lambda x: -len(x[1]["lines"])):
            h = hospitals[r["id"]]
            web = h.get("website") or ""
            fb = web if "facebook.com" in web else ""
            w.writerow([r["name"], r["city"], " | ".join(x["kind"] for x in r["lines"]), emails.get(r["id"], ""),
                        fb, "" if fb else web, h.get("phone", ""), f"{SITE}/share/{s}.png", message(s, r), "", ""])
    print(f"{len(keep)} images -> {PUBLIC}\n{out}", file=sys.stderr)


if __name__ == "__main__":
    main()
