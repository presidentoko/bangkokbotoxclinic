#!/usr/bin/env python3
"""Venues that said yes to being listed, from the November 2026 Instagram DMs.

Two jobs:

1. data/owner-confirmed.json — which venues confirmed, when, through what,
   and anything the owner told us themselves. The venue page prints it
   (components/OwnerConfirmed.tsx). Owner text is quoted as given; nothing is
   paraphrased into a claim the owner did not make.

2. Venues that confirmed but were not in our data yet are fetched from the
   Google Places API (New) — the same public facts the scraped records carry
   (rating, review count, address, phone, hours, up to 5 reviews and photos) —
   and appended to data/by-niche/<niche>.json in the scraped records' shape.

   trust_score is not invented: it is copied from the existing venue with the
   same Google rating and the nearest review count (the scraped score is, to
   within a point, a function of those two — checked 2026-11-10 on 2,155
   rating/count pairs, 87 with any spread).

   Usage:  python scripts/owner_venues.py            (dry run, prints the plan)
           python scripts/owner_venues.py --write

Needs GOOGLE_API_KEY in ../.env (Places API New). ~6 text searches and ~30
photo lookups per run.
"""
from __future__ import annotations

import json
import math
import re
import sys
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
NICHE_DIR = ROOT / "data" / "by-niche"
OUT = ROOT / "data" / "owner-confirmed.json"

# status: "published" = goes live with the next deploy.
#         "awaiting_approval" = owner asked to see the page first; not added to
#         the niche data and not printed until they approve.
CONFIRMED = [
    # Already listed — confirmation only.
    {"place_id": "ChIJIZtdd6md4jARcP3q1v-IuW0", "niche": "muay-thai", "instagram": "sor.dechapant_muaythai",
     "confirmed_on": "2026-11-07", "status": "published", "owner_said": None},
    {"place_id": "ChIJG1kaTbWf4jAR22BfIs0VXsY", "niche": "muay-thai", "instagram": "innov8_mma",
     "confirmed_on": "2026-11-06", "status": "published", "owner_said": None},
    {"place_id": "ChIJpwPvbgAp2jARd2s0nJTjoIw", "niche": "cooking", "instagram": "sukjaihome_cookingschool",
     "confirmed_on": "2026-11-06", "status": "published",
     # Permission text, not venue information — nothing to print.
     "owner_said": None},
    # New.
    {"place_id": "ChIJY338FKL_VDAR_fXN7uyvyiY", "niche": "muay-thai", "instagram": "jomhod_muaythai_gym",
     "confirmed_on": "2026-11-07", "status": "published", "owner_said": None, "city": "Koh Phangan"},
    {"place_id": "ChIJIffRwoef4jARygcFa4zsntA", "niche": "yoga-pilates", "instagram": "homeofpilates.bkk",
     "confirmed_on": "2026-11-07", "status": "published", "owner_said": None, "city": "Bangkok"},
    {"place_id": "ChIJl7uGPCf1VDAR5dCp8Mmfde4", "niche": "yoga-pilates", "instagram": "yogakohsamui",
     "confirmed_on": "2026-11-06", "status": "published", "owner_said": None, "city": "Koh Samui"},
    {"place_id": "ChIJgR4KbwidIzERGPA-cq1PGHI", "niche": "spa", "instagram": "parvati_thai_massage",
     "confirmed_on": "2026-11-09", "status": "published", "owner_said": None, "city": "Udon Thani",
     "name": "Parvati Thai Massage (ปารวตี นวดเพื่อสุขภาพ)"},
    {"place_id": "ChIJ0xvZPGSf4jARb9EqF9ySNfI", "niche": "yoga-pilates", "instagram": "elegancepolestudio",
     "confirmed_on": "2026-11-09", "status": "published", "owner_said": None, "city": "Bangkok"},
    {"place_id": "ChIJv4RA33ed4jARLpgdU6rAiHM", "niche": "yoga-pilates", "instagram": "poledancebyvoonsen",
     "confirmed_on": "2026-11-05", "status": "published", "owner_said": None, "city": "Bangkok"},
    {"place_id": "ChIJ1wJsvNCf4jARfrTa--gMG8Q", "niche": "yoga-pilates", "instagram": "flarepolestudio",
     "confirmed_on": "2026-11-09", "status": "awaiting_approval", "city": "Bangkok",
     "owner_said": ("Location: B1 floor at Skyy9 building Pharam 9 (MRT Phraram 9 station). "
                    "We also offer a special beginner-friendly class called Pole Virgin, designed specifically for "
                    "people who have never tried pole dancing before. This class allows everyone to learn the basics "
                    "step by step and progress at their own pace, with no previous experience required. "
                    "For more info about classes and price please contact us via Line Official account: @flarepolestudio")},
    # 2026-12-15 replies (처리목록_2026-12-15)
    {"place_id": "ChIJIak-X7if4jARDB8Lep1eplU", "niche": "yoga-pilates", "instagram": "hillspilates.th",
     "confirmed_on": "2026-12-15", "status": "published", "owner_said": None, "city": "Bangkok"},
    {"place_id": "ChIJufaGPyr0VDARabS4A-vHiNA", "niche": "wellness", "instagram": "samayawellness",
     "confirmed_on": "2026-12-15", "status": "published", "owner_said": None, "city": "Koh Samui",
     "name": "Samaya Wellness Resort"},
    # Prana asked to see the page before it is published: no badge, not promoted.
    {"place_id": "ChIJ24mLk58vUDARF7SOviQmUmQ", "niche": "yoga-pilates", "instagram": "prana_yoga_phuket",
     "confirmed_on": "2026-12-15", "status": "awaiting_approval", "owner_said": None, "city": "Phuket"},
]

FIELDS = ",".join([
    "id", "displayName", "formattedAddress", "rating", "userRatingCount", "nationalPhoneNumber",
    "websiteUri", "googleMapsUri", "regularOpeningHours", "primaryTypeDisplayName", "reviews",
    "photos", "businessStatus",
])
DAYS = ["Sunday", "Monday", "Tuesday", "Wednesday", "Thursday", "Friday", "Saturday"]


def api_key() -> str:
    for line in (ROOT.parent / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("GOOGLE_API_KEY="):
            return line.split("=", 1)[1].strip().strip('"')
    sys.exit("GOOGLE_API_KEY not in ../.env")


def get(url: str, key: str, fields: str | None = None) -> dict:
    headers = {"X-Goog-Api-Key": key}
    if fields:
        headers["X-Goog-FieldMask"] = fields
    with urllib.request.urlopen(urllib.request.Request(url, headers=headers), timeout=30) as r:
        return json.load(r)


def clock(h: int, m: int) -> str:
    """Google Maps' scraped style: '8 AM', '8:30 PM', '12 AM'."""
    h %= 24
    suffix = "AM" if h < 12 else "PM"
    h12 = h % 12 or 12
    return f"{h12}:{m:02d} {suffix}" if m else f"{h12} {suffix}"


def hours_json(roh: dict | None) -> str | None:
    if not roh or not roh.get("periods"):
        return None
    periods = roh["periods"]
    if len(periods) == 1 and "close" not in periods[0]:
        return json.dumps({d: "Open 24 hours" for d in DAYS[1:] + DAYS[:1]})
    by_day: dict[str, list[str]] = {d: [] for d in DAYS}
    for p in periods:
        o, c = p["open"], p.get("close")
        if not c:
            continue
        by_day[DAYS[o["day"]]].append(f"{clock(o['hour'], o.get('minute', 0))} to {clock(c['hour'], c.get('minute', 0))}")
    order = DAYS[1:] + DAYS[:1]
    return json.dumps({d: (", ".join(by_day[d]) if by_day[d] else "Closed") for d in order})


def slugify(s: str) -> str:
    return re.sub(r"-+", "-", re.sub(r"[^a-z0-9]+", "-", s.lower())).strip("-")


def load_niches() -> dict[str, dict]:
    return {f.stem: json.loads(f.read_text(encoding="utf-8")) for f in sorted(NICHE_DIR.glob("*.json"))}


def trust_like(rating: float, count: int, niche: str, niches: dict[str, dict]) -> int:
    """Median score of the five same-niche venues with this rating and the
    nearest review counts. One nearest neighbour picked up outliers (a 5.0/127
    gym came out 84 against 72-77 for its peers)."""
    def pool_for(ds):
        return [p for d in ds for p in d["places"]
                if p.get("rating") == rating and p.get("review_count") and p.get("trust_score", 0) > 0]
    pool = pool_for([niches[niche]]) or pool_for(niches.values())
    if not pool:
        sys.exit(f"no existing venue rated {rating} to take a trust score from")
    near = sorted(pool, key=lambda p: abs(math.log1p(p["review_count"]) - math.log1p(count)))[:5]
    scores = sorted(p["trust_score"] for p in near)
    return int(scores[len(scores) // 2])


def build(c: dict, g: dict, key: str, niches: dict[str, dict]) -> dict:
    niche = c["niche"]
    template = next(p for p in niches[niche]["places"] if p.get("affiliate"))
    name = c.get("name") or g["displayName"]["text"].replace("​", "").strip()
    rating = g.get("rating")
    count = g.get("userRatingCount") or 0
    reviews = []
    for r in g.get("reviews", [])[:5]:
        text = (r.get("text") or r.get("originalText") or {}).get("text", "").strip()
        if text:
            reviews.append({"source": "google", "reviewer": r.get("authorAttribution", {}).get("displayName", ""),
                            "rating": r.get("rating"), "date": r.get("publishTime"), "text": text})
    photos = []
    for ph in g.get("photos", [])[:5]:
        try:
            m = get(f"https://places.googleapis.com/v1/{ph['name']}/media?maxWidthPx=1600&skipHttpRedirect=true", key)
            if m.get("photoUri"):
                photos.append(m["photoUri"])
        except Exception as e:  # a missing photo is not worth failing the venue over
            print(f"  photo skipped: {e}")
    q = urllib.parse.quote_plus(f"{name} {c['city']} Thailand")
    affiliate = {k: re.sub(r"([?&](?:query|text|q)=)[^&]*", lambda m: m.group(1) + q, v) if v else v
                 for k, v in template["affiliate"].items()}
    longest = max(reviews, key=lambda r: len(r["text"]), default=None)
    rec = {
        "id": g["id"],
        "slug": f"{niche}-{slugify(name)}-{g['id'][-6:].lower().replace('-', '')}",
        "niche": niche,
        "name": name,
        "address": g.get("formattedAddress", ""),
        "city": c["city"],
        "rating": rating,
        "review_count": count,
        "phone": g.get("nationalPhoneNumber", ""),
        "website": g.get("websiteUri", ""),
        "category": (g.get("primaryTypeDisplayName") or {}).get("text", ""),
        "google_maps_url": g.get("googleMapsUri", ""),
        "reviews_scraped_count": len(reviews),
        "avg_scraped_rating": round(sum(r["rating"] for r in reviews) / len(reviews), 2) if reviews else None,
        "top_review_text": longest["text"] if longest else "",
        "reviews_sample": reviews,
        "photos_count": len(g.get("photos", [])),
        "top_photo_url": photos[0] if photos else "",
        "photos_sample": photos,
        "videos_count": 0, "top_video_id": "", "videos_sample": [],
        "price_min_thb": 0, "price_max_thb": 0, "price_unit": "unknown", "price_band": "unknown",
        "opening_hours_json": hours_json(g.get("regularOpeningHours")),
        "is_open_24h": False,
        "is_beginner_friendly": False, "is_advanced_oriented": False, "beginner_score": 0,
        "languages": {k: False for k in template["languages"]},
        "source_badges": {**{k: 0 for k in template["source_badges"]}, "google_reviews": len(reviews), "photos": len(photos)},
        "trust_score": trust_like(rating, count, niche, niches) if rating else 0,
        "is_suspected_viral": False,
        "affiliate": affiliate,
        "is_partner": False,
    }
    missing = set(template) - set(rec)
    if missing:  # fields only some scraped records carry; mirror the template's emptiness
        for k in missing:
            v = template[k]
            rec[k] = [] if isinstance(v, list) else {} if isinstance(v, dict) else None if v is None else type(v)()
    return rec


def main() -> None:
    write = "--write" in sys.argv
    key = api_key()
    niches = load_niches()
    known = {p["id"]: (n, p) for n, d in niches.items() for p in d["places"]}
    added: dict[str, list[dict]] = {}
    out = []
    for c in CONFIRMED:
        entry = {k: c[k] for k in ("place_id", "niche", "instagram", "confirmed_on", "status", "owner_said")}
        entry["channel"] = "Instagram direct message"
        if c["place_id"] in known:
            n, p = known[c["place_id"]]
            entry["slug"] = p["slug"]
            print(f"listed   {n:13} {p['slug']}")
        elif c["status"] != "published":
            entry["slug"] = None
            print(f"held     {c['niche']:13} {c['instagram']} ({c['status']})")
        else:
            g = get(f"https://places.googleapis.com/v1/places/{c['place_id']}?languageCode=en", key, FIELDS)
            if g.get("businessStatus") != "OPERATIONAL":
                sys.exit(f"{c['instagram']}: business status {g.get('businessStatus')}")
            rec = build(c, g, key, niches)
            entry["slug"] = rec["slug"]
            added.setdefault(c["niche"], []).append(rec)
            print(f"NEW      {c['niche']:13} {rec['slug']}  ★{rec['rating']} ({rec['review_count']})  trust {rec['trust_score']}"
                  f"  reviews {len(rec['reviews_sample'])} photos {len(rec['photos_sample'])}  hours {'yes' if rec['opening_hours_json'] else 'no'}  [{rec['category']}]")
        out.append(entry)

    if not write:
        print("\ndry run — pass --write to save")
        return
    for niche, recs in added.items():
        d = niches[niche]
        d["places"].extend(recs)
        d["total"] = len(d["places"])
        # Same bytes as the scraper writes: indent 1, CRLF, no trailing newline.
        path = NICHE_DIR / f"{niche}.json"
        text = json.dumps(d, ensure_ascii=False, indent=1).replace("\n", "\r\n")
        path.write_bytes(text.encode("utf-8"))
    OUT.write_text(json.dumps({"updated": max(e["confirmed_on"] for e in out), "venues": out},
                              ensure_ascii=False, indent=2) + "\n", encoding="utf-8")
    print(f"\nwrote {sum(map(len, added.values()))} new venues, {len(out)} confirmations")


if __name__ == "__main__":
    main()
