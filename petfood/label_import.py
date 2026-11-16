"""Merge ingredient panels transcribed from label photos into the catalogue.

For brands that publish no ingredient text anywhere (Maxima, Ostech, Buzz…),
the only source is the pack itself, photographed in shop galleries. Each
transcription file is a list of products with the label image URLs they were
read from (petfood/labels_photo/<brand>.json).

Only complete panels are imported. A list that stops where the photo became
unreadable would be graded on its first half — the meat end — and come out
better than the bag is.

    python -m petfood.label_import petfood/labels_photo/maxima.json [--dry-run]
"""

from __future__ import annotations

import argparse
import json
import re
import shutil
import time
from pathlib import Path

from petfood.ingredient_grades import grade_ingredient
from petfood.parse_ingredients import clean_ingredient_name, meets_aafco, score_food
from petfood.paths import FOODS


def slug(text: str) -> str:
    text = re.sub(r"[^\w\s-]", "", text.lower())
    return re.sub(r"[\s_]+", "-", text).strip("-")[:80]


def to_record(p: dict, now: str) -> dict | None:
    # "ingredients_complete" lets a full panel in without an analysis image —
    # the grade comes from the panel; protein simply stays unknown.
    if not p.get("ingredients_complete", p.get("complete")) or not p.get("ingredients"):
        return None
    rows = []
    for raw in p["ingredients"]:
        name = clean_ingredient_name(raw)
        if name:
            rows.append({"name": name, "grade": grade_ingredient(name), "position": len(rows) + 1})
    if len(rows) < 3:
        return None
    # Transcriptions write {"min": 30} / {"max": 10} as printed; the catalogue keeps the number.
    ga = {k: (next(iter(v.values()), None) if isinstance(v, dict) else v)
          for k, v in (p.get("analysis") or {}).items()}
    ga = {k: float(v) for k, v in ga.items() if isinstance(v, (int, float))}
    wet = p.get("kind") == "wet"
    moisture = ga.get("moisture_pct") or (78.0 if wet else 10.0)
    factor = 1 - moisture / 100
    dm = lambda x: round(x / factor, 1) if x and factor > 0 else 0.0
    weight_kg = round(p["weight_g"] / 1000, 3) if p.get("weight_g") else 1.0
    price = float(p.get("price_thb") or 0)
    rec = {
        "id": f"label-{slug(p['brand'])}-{slug(p['name'])}"[:120],
        "brand": p["brand"],
        "name_en": p["name"],
        "name_th": p.get("name_th") or p["name"],
        "animal": p["animal"],
        "life_stage": p.get("life_stage") or "adult",
        "sub_category": "wet_food" if wet else "dry_food",
        "weight_kg": weight_kg,
        "price_thb": price,
        "price_per_kg": round(price / weight_kg, 2) if price and p.get("weight_g") else 0.0,
        "buy_url": p.get("shop_url") or "",
        "source_url": p.get("shop_url") or "",
        "protein_pct": ga.get("protein_pct") or 0.0,
        "fat_pct": ga.get("fat_pct") or 0.0,
        "fiber_pct": ga.get("fiber_pct") or 0.0,
        "moisture_pct": moisture,
        "protein_dm": dm(ga.get("protein_pct") or 0.0),
        "fat_dm": dm(ga.get("fat_pct") or 0.0),
        "ingredients": rows,
        "ingredients_source": (p.get("label_image_urls") or [p.get("shop_url")])[0],
        "ingredients_method": p.get("method") or "label_photo",
        **score_food(rows),
        "updated_at": now,
    }
    rec["aafco_meets"] = meets_aafco(rec["protein_dm"], rec["fat_dm"], rec["life_stage"])
    return rec


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("files", nargs="+")
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    foods: list[dict] = json.loads(FOODS.read_text(encoding="utf-8"))
    ids = {f["id"] for f in foods}
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    for path in a.files:
        items = json.loads(Path(path).read_text(encoding="utf-8"))
        added = skipped = 0
        for p in items:
            rec = to_record(p, now)
            if rec is None:
                skipped += 1
                continue
            # A shop already in the catalogue for this product: fill that record
            # (keeps its URL, price and slug) instead of adding a twin.
            existing = next((f for f in foods if rec["source_url"] and
                             f.get("source_url", "").rstrip("/") == rec["source_url"].rstrip("/")
                             and not f["id"].startswith("label-")), None)
            if existing is not None:
                for k in ("ingredients", "ingredients_source", "ingredients_method", "green_count",
                          "yellow_count", "red_count", "black_count", "neutral_count",
                          "unknown_count", "ing_total", "updated_at"):
                    existing[k] = rec[k]
                if rec["protein_pct"]:
                    for k in ("protein_pct", "fat_pct", "fiber_pct", "moisture_pct",
                              "protein_dm", "fat_dm", "aafco_meets"):
                        existing[k] = rec[k]
                added += 1
                continue
            if rec["id"] in ids:  # rerun: replace our own record
                foods = [f for f in foods if f["id"] != rec["id"]]
            foods.append(rec)
            ids.add(rec["id"])
            added += 1
        print(f"{Path(path).name}: imported {added}, skipped {skipped} (incomplete/no panel)")
    if a.dry_run:
        return
    shutil.copy2(FOODS, FOODS.with_suffix(".json.labelbak"))
    FOODS.write_text(json.dumps(foods, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"-> {len(foods)} products. next: python -m petfood.regrade; npm run build:index")


if __name__ == "__main__":
    main()
