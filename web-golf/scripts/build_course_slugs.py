"""Assign each course a stable, readable URL slug -> data/course_slugs.json.

2026-12-01: course URLs were Google place ids (/course/ChIJ29Yt...). Slugs
are derived from the name once and then frozen in the JSON: re-running only
adds courses that have none, so a renamed course or a new namesake never moves
an existing URL. Old id URLs 308 to the slug (app/course/[id]/page.tsx).

Rules:
  - NFKC first (𝐆𝐎𝐋𝐅 -> golf), ASCII only — non-ASCII slugs 404'd on this
    stack before (thaigle, 663 Thai slugs).
  - Collision: append the city, then the district, then -2, -3 ...
  - No Latin letters at all (Thai/Korean/Japanese-only names, 34 of 641):
    <category>-<city>-<6 chars of the place id>.

  python scripts/build_course_slugs.py
"""
from __future__ import annotations

import json
import re
import unicodedata
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
DB = ROOT / "data" / "master_db.json"
OUT = ROOT / "data" / "course_slugs.json"
MAX = 60
CAT_WORD = {
    "course": "golf-course", "club": "golf-club", "country_club": "country-club",
    "resort": "golf-resort", "driving_range": "driving-range", "indoor": "indoor-golf",
    "instructor": "golf-lessons", "shop": "golf-shop", "mini_golf": "mini-golf",
    "private_club": "golf-club",
}


def slugify(s: str) -> str:
    s = unicodedata.normalize("NFKC", s or "").lower().replace("&", " and ")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    if len(s) > MAX:
        s = s[:MAX].rsplit("-", 1)[0]
    return s


def main() -> None:
    courses = json.loads(DB.read_text(encoding="utf-8"))["courses"]
    slugs: dict[str, str] = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {}
    taken = set(slugs.values())
    added = 0
    # Most-reviewed first, so the well-known course keeps the bare name.
    for c in sorted(courses, key=lambda c: -(c.get("total_reviews") or 0)):
        if c["id"] in slugs:
            continue
        base = slugify(c.get("name", ""))
        city = slugify(c.get("city") or "")
        if len(base) < 4 or not re.search(r"[a-z]", base):
            cat = CAT_WORD.get((c.get("categories") or [""])[0], "golf")
            base = f"{cat}-{city}-{slugify(c['id'])[-6:]}".strip("-")
        cands = [base, f"{base}-{city}", f"{base}-{city}-{slugify(c.get('district') or '')}"]
        slug = next((s for s in (x.strip("-") for x in cands) if s and s not in taken), None)
        n = 2
        while slug is None:
            if f"{base}-{n}" not in taken:
                slug = f"{base}-{n}"
            n += 1
        slugs[c["id"]] = slug
        taken.add(slug)
        added += 1
    assert len(set(slugs.values())) == len(slugs), "duplicate slug"
    assert all(re.fullmatch(r"[a-z0-9-]+", s) for s in slugs.values()), "non-ascii slug"
    OUT.write_text(json.dumps(slugs, ensure_ascii=False, indent=0, sort_keys=True) + "\n", encoding="utf-8")
    print(f"{len(slugs)} slugs ({added} new) -> {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
