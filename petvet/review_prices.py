"""
web-petbkk/data/review-prices.json — what owners say they actually paid.

Clinics rarely publish prices (clinic_prices.py found 42 that do). Owners do:
of the ~20,000 Google reviews collected on 2026-10-16, a few hundred name an
amount in baht. Those amounts are the one price source nobody else has, and the
only one that shows the bill rather than the list price.

Nothing here is extracted automatically. Every review containing an amount was
read by hand and labelled in petvet/review_prices_labels.json: which item the
amount is for, and what the owner said it included. Amounts that cannot be
tied to a comparable item ("paid 3,400 for diarrhoea") are left unlabelled —
a total for an unnamed treatment compares with nothing.

This script only joins those labels back to the reviews, drops reviews older
than SINCE (a 2019 price says little about 2026), checks that each labelled
amount really appears in the review text, and cuts the quote shown on the page.

  python petvet/review_prices.py
"""
from __future__ import annotations

import glob
import json
import re
import statistics
import sys
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
WEB = ROOT / "web-petbkk" / "data"
RUN_DIR = ROOT / "apify_exports" / "petbkk_reviews_20261016"
LABELS = Path(__file__).resolve().parent / "review_prices_labels.json"
OUT = WEB / "review-prices.json"

SINCE = "2023-01-01"
# Below this many reports a median is one owner's bill dressed up as a
# statistic; the page lists the reports instead.
MIN_FOR_MEDIAN = 8

SERVICES = {
    "neuter_cat_f": "ทำหมันแมวตัวเมีย",
    "neuter_cat_m": "ทำหมันแมวตัวผู้",
    "neuter_cat": "ทำหมันแมว (ไม่ระบุเพศ)",
    "neuter_dog_f": "ทำหมันสุนัขตัวเมีย",
    "neuter_dog_m": "ทำหมันสุนัขตัวผู้",
    "neuter_dog": "ทำหมันสุนัข (ไม่ระบุเพศ)",
    "vaccine_combo": "วัคซีนรวม (ต่อเข็ม)",
    "vaccine_rabies": "วัคซีนพิษสุนัขบ้า",
    "bloodtest": "ตรวจเลือด",
    "xray": "เอกซเรย์",
    "ultrasound": "อัลตราซาวด์",
    "bath": "อาบน้ำ",
    "groom": "อาบน้ำตัดขน",
    "boarding": "ฝากเลี้ยง (ต่อคืน)",
    "deposit": "เงินมัดจำก่อนแอดมิต",
    "after_hours": "ค่าบริการนอกเวลา",
}

MONEY = re.compile(r"(\d{1,3}(?:,\d{3})+|\d{3,6})\s*(?:บาท|baht|฿|thb|บ\.)", re.I)


def load_reviews():
    rows = []
    for f in sorted(glob.glob(str(RUN_DIR / "*.json"))):
        rows += json.loads(Path(f).read_text(encoding="utf-8"))
    out = {}
    for r in rows:
        rid = r.get("reviewId")
        text = (r.get("text") or "").strip()
        if not rid or not text or rid in out:
            continue
        s = r.get("searchString") or ""
        out[rid] = {
            "pid": s[len("place_id:"):] if s.startswith("place_id:") else "",
            "text": text,
            "stars": r.get("stars"),
            "date": (r.get("publishedAtDate") or "")[:10],
        }
    return out


def price_span(text: str, price: int):
    """Where the labelled amount is written, in any of the ways owners write it."""
    n = str(price)
    forms = [f"{price:,}", n]
    if price >= 1000 and price % 1000 == 0:
        forms.append(f"{price // 1000}พัน")
    for f in forms:
        m = re.search(r"(?<![\d,])" + re.escape(f).replace(r"\,", r",\s?") + r"(?![\d])", text)
        if m:
            return m.span()
    return None


def quote(text: str, span, before=90, after=70) -> str:
    a, b = max(0, span[0] - before), min(len(text), span[1] + after)
    # Do not start or end mid-word where a space is close by.
    if a > 0:
        sp = text.find(" ", a, span[0])
        a = sp + 1 if sp != -1 else a
    if b < len(text):
        sp = text.rfind(" ", span[1], b)
        b = sp if sp != -1 else b
    q = re.sub(r"\s+", " ", text[a:b]).strip()
    return ("…" if a > 0 else "") + q + ("…" if b < len(text) else "")


def main():
    labels = json.loads(LABELS.read_text(encoding="utf-8"))
    reviews = load_reviews()
    hospitals = json.loads((WEB / "hospitals.json").read_text(encoding="utf-8"))
    excluded = set(json.loads((WEB / "hospital-excluded.json").read_text(encoding="utf-8"))["excluded"])
    by_pid = {h["google_place_id_new"]: h["id"] for h in hospitals
              if h["id"] not in excluded and h.get("google_place_id_new")}

    errors = []
    services: dict[str, list] = {k: [] for k in SERVICES}
    for it in labels["items"]:
        r = reviews.get(it["review_id"])
        if not r:
            errors.append(f"review {it['review_id']} not in the export")
            continue
        hid = by_pid.get(r["pid"])
        if not hid or r["date"] < SINCE:
            continue
        span = price_span(r["text"], it["price"])
        if not span:
            errors.append(f"{it['service']} {it['price']} not found in review {it['review_id']}")
            continue
        services[it["service"]].append({
            "hospital": hid,
            "price": it["price"],
            **({"note": it["note"]} if it.get("note") else {}),
            "stars": r["stars"],
            "date": r["date"],
            "quote": quote(r["text"], span),
        })

    mismatch = []
    for rid in labels["bill_mismatch"]:
        r = reviews.get(rid)
        hid = r and by_pid.get(r["pid"])
        if not hid or r["date"] < SINCE:
            continue
        m = MONEY.search(r["text"])
        mismatch.append({
            "hospital": hid,
            "stars": r["stars"],
            "date": r["date"],
            "quote": quote(r["text"], m.span() if m else (0, 0), before=140, after=110),
        })

    if errors:
        print("\n".join(errors))
        return 1

    priced = sum(1 for r in reviews.values()
                 if r["date"] >= SINCE and by_pid.get(r["pid"]) and MONEY.search(r["text"]))

    out_services = {}
    for k, rows in services.items():
        if not rows:
            continue
        rows.sort(key=lambda x: x["price"])
        prices = [x["price"] for x in rows]
        out_services[k] = {
            "label": SERVICES[k],
            "n": len(rows),
            "min": min(prices),
            "max": max(prices),
            **({"median": statistics.median(prices)} if len(rows) >= MIN_FOR_MEDIAN else {}),
            "items": rows,
        }

    out = {
        "source": "Google Maps reviews (Thai and English originals), retrieved 2026-10-16, read and labelled by hand",
        "since": SINCE,
        "reviews_with_amount": priced,
        "min_for_median": MIN_FOR_MEDIAN,
        "services": out_services,
        "bill_mismatch": sorted(mismatch, key=lambda x: x["date"], reverse=True),
    }
    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print(f"{OUT.name}: {priced} priced reviews since {SINCE}, "
          f"{sum(v['n'] for v in out_services.values())} labelled items, {len(mismatch)} bill mismatches")
    for k, v in out_services.items():
        print(f"  {k:14} n={v['n']:3}  {v['min']:,}–{v['max']:,}  median={v.get('median', '-')}")
    return 0


if __name__ == "__main__":
    sys.exit(main())
