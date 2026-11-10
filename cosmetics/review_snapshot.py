"""Append-only history of each product's rating and review count, per source.

    PYTHONPATH=. python cosmetics/review_snapshot.py

Why: master_db.json is a single snapshot, so nothing on the site can say when a
product's reviews arrived, and a sudden surge (one of the five checks consumer
groups recommend) is invisible. This builds that history from now on.

A row is written only when (rating, count, source-fetched-at) differs from the
product's last row for that source. That is deliberate: Konvy is WAF-blocked
and its rows were last scraped in June 2026, so re-recording an unchanged
snapshot every day would produce a long, flat file that LOOKS like history but
carries none. Until a source is actually re-scraped this script adds nothing,
and that is the correct output.

The file is cosmetics/state/review_snapshots.csv:
    product_id, source, rating, count, source_fetched_at, recorded_at
"""
from __future__ import annotations

import csv
import json
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent
DB = ROOT / "web" / "data" / "master_db.json"
OUT = ROOT / "state" / "review_snapshots.csv"
FIELDS = ["product_id", "source", "rating", "count", "source_fetched_at", "recorded_at"]


def rows_for(pid: str, p: dict, generated: str):
    """(source, rating, count, source_fetched_at) for every source the product has."""
    fetched = str(p.get("fetched_at") or "")[:10]
    n = int(p.get("konvy_review_count") or 0)
    if n or p.get("konvy_rating"):
        yield "konvy", float(p.get("konvy_rating") or 0), n, fetched
    b = p.get("boots") or {}
    if b.get("review_count"):
        yield "boots", float(b.get("rating") or 0), int(b["review_count"]), generated
    w = p.get("watsons") or {}
    if w.get("review_count"):
        yield "watsons", 0.0, int(w["review_count"]), generated
    pt = p.get("pantip") or {}
    if pt.get("mention_count"):
        yield "pantip_mentions", 0.0, int(pt["mention_count"]), generated


def last_rows() -> dict[tuple[str, str], tuple[str, str, str]]:
    last: dict[tuple[str, str], tuple[str, str, str]] = {}
    if not OUT.exists():
        return last
    with OUT.open(encoding="utf-8", newline="") as f:
        for r in csv.DictReader(f):
            last[(r["product_id"], r["source"])] = (r["rating"], r["count"], r["source_fetched_at"])
    return last


def main() -> int:
    db = json.loads(DB.read_text(encoding="utf-8"))
    generated = str(db.get("generated_at") or "")[:10]
    now = datetime.now(timezone.utc).strftime("%Y-%m-%dT%H:%M:%SZ")
    last = last_rows()
    new = []
    for pid, p in db["products"].items():
        for src, rating, count, fetched in rows_for(pid, p, generated):
            key = (rating_s := f"{rating:g}", str(count), fetched)
            if last.get((pid, src)) == key:
                continue
            new.append({"product_id": pid, "source": src, "rating": rating_s, "count": count,
                        "source_fetched_at": fetched, "recorded_at": now})
    if new:
        OUT.parent.mkdir(parents=True, exist_ok=True)
        write_header = not OUT.exists()
        with OUT.open("a", encoding="utf-8", newline="") as f:
            w = csv.DictWriter(f, fieldnames=FIELDS)
            if write_header:
                w.writeheader()
            w.writerows(new)
    print(f"review snapshots: {len(new)} new rows ({len(last)} product-sources already tracked)")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
