"""Correct ฿/kg for multipacks priced per pack but weighed per sachet.

Shop listings such as "Nekko อาหารแมวเปียก …-70g (12ซอง)" carry the price of
the 12-pack (฿252) and the weight of one sachet (0.07 kg), so ฿/kg came out as
3,600 instead of 300. That made wet food look 12× dearer than it is.

Only fixed when the name states both the unit weight and the count, and the
stated unit weight equals the stored weight_kg — so the count can only refer to
how many of that unit the price buys. "Tamago 36g. 1 ห่อ (6ซอง)" is left
alone: 36 g may be the whole pack.

    python -m petfood.fix_multipack_price [--dry-run]
"""

from __future__ import annotations

import argparse
import json
import re
import shutil

from petfood.paths import FOODS

UNIT = r"(\d+(?:\.\d+)?)\s*g\.?"
COUNT_WORDS = r"(?:ซอง|กระป๋อง|ชิ้น|pcs|packs?)"
PATTERNS = [
    re.compile(rf"-\s*{UNIT}\s*\((?:ได้\s*)?(\d+)\s*{COUNT_WORDS}\)", re.I),   # -70g (12ซอง) / (ได้ 6 ซอง)
    re.compile(rf"\(\s*{UNIT}\s*[x×]\s*(\d+)\s*\)", re.I),                     # (70g.x12)
]
BRACKET = re.compile(rf"\[\s*(\d+)\s*{COUNT_WORDS}\s*\]", re.I)                # [12 ซอง] … needs the unit elsewhere


def pack_count(food: dict) -> int | None:
    name = f"{food.get('name_en', '')} {food.get('name_th', '')}"
    unit_g = round(food.get("weight_kg", 0) * 1000)
    for pat in PATTERNS:
        m = pat.search(name)
        if m and round(float(m.group(1))) == unit_g and int(m.group(2)) > 1:
            return int(m.group(2))
    m = BRACKET.search(name)
    if m and re.search(rf"\b{unit_g}\s*g", name) and int(m.group(1)) > 1:
        return int(m.group(1))
    return None


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("--dry-run", action="store_true")
    a = ap.parse_args()
    foods = json.loads(FOODS.read_text(encoding="utf-8"))
    fixed = 0
    for f in foods:
        if f.get("price_thb", 0) <= 0 or f.get("weight_kg", 0) <= 0 or f.get("pack_count"):
            continue
        n = pack_count(f)
        if not n:
            continue
        new = round(f["price_thb"] / (f["weight_kg"] * n), 2)
        print(f"  {f['price_per_kg']:8.0f} -> {new:6.0f}  x{n}  {f['name_en'][:60]}")
        f["pack_count"] = n
        f["price_per_kg"] = new
        fixed += 1
    print(f"fixed {fixed}")
    if a.dry_run or not fixed:
        return
    shutil.copy2(FOODS, FOODS.with_suffix(".json.packbak"))
    FOODS.write_text(json.dumps(foods, ensure_ascii=False, indent=2), encoding="utf-8")


if __name__ == "__main__":
    main()
