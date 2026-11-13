"""Copy official ingredient panels onto the shop listings of the same product.

thonglorpetshop.com listings came into the catalogue before the official-site
panels did, under shop names ("PROPLAN Adult Chicken Formula – โปรแพลน ...").
They are the same products as purina.co.th / whiskas.co.th pages, but no rule
can tell that from the names alone, so the pairs are listed by hand in
labels_shop_twins.json as {official source_url: shop source_url}. Only pairs
where the shop name names exactly one official formula are listed — "PURINA
ONE HEALTHY KITTEN" with no flavour could be the chicken or the salmon one,
so it stays without a panel.

    python -m petfood.fill_shop_twins
"""

from __future__ import annotations

import json
import shutil
from pathlib import Path

from petfood.paths import FOODS

PAIRS = Path(__file__).with_name("labels_shop_twins.json")
FIELDS = ("ingredients", "ingredients_source", "green_count", "yellow_count", "red_count",
          "black_count", "neutral_count", "unknown_count", "ing_total")
ANALYSIS = ("protein_pct", "fat_pct", "fiber_pct", "moisture_pct", "protein_dm", "fat_dm", "aafco_meets")


def main() -> None:
    pairs: dict[str, str] = json.loads(PAIRS.read_text(encoding="utf-8"))
    foods = json.loads(FOODS.read_text(encoding="utf-8"))
    by_url = {f.get("source_url", "").rstrip("/"): f for f in foods}
    done = missing = 0
    for official, shop in pairs.items():
        src, dst = by_url.get(official.rstrip("/")), by_url.get(shop.rstrip("/"))
        if not src or not dst or not src.get("ingredients"):
            print("  missing:", official if not src else shop)
            missing += 1
            continue
        for k in FIELDS:
            dst[k] = src[k]
        if src.get("protein_pct"):
            for k in ANALYSIS:
                dst[k] = src[k]
        done += 1
    shutil.copy2(FOODS, FOODS.with_suffix(".json.twinsbak"))
    FOODS.write_text(json.dumps(foods, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"filled {done} shop listings, {missing} pairs not found")


if __name__ == "__main__":
    main()
