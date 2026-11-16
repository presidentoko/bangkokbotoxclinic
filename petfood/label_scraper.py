"""Ingredient panels and guaranteed analysis from brands' own Thai sites.

Why this exists: 1,400 of the catalogue's 1,686 products had no ingredient
list, so the site printed "ไม่มีข้อมูล" where the grade should be — including
every Whiskas and Purina product, the two brands Thai owners feed most. The
records were already there (scraped from these same official pages), but the
old scrapers split panels on commas, and whiskas.co.th writes its Thai panel
space-separated. Nothing parsed, nothing errored.

Sources here are manufacturer pages only — the label text the brand itself
publishes for the Thai market, never a marketplace listing or a global site.

    python -m petfood.label_scraper whiskas            # fetch -> checkpoint
    python -m petfood.label_scraper whiskas --apply    # merge into catalogue

Merging only ever adds: an existing record gets ingredients/analysis filled
where it had none, and keeps whatever it had when the page gives less
(see feedback: writes are monotonic when the source is outside our control).
"""

from __future__ import annotations

import argparse
import html as htmllib
import json
import re
import shutil
import sys
import time
import urllib.request
from pathlib import Path

from petfood.parse_ingredients import parse_ingredients, score_food, meets_aafco
from petfood.paths import FOODS

HERE = Path(__file__).parent
UA = "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124 Safari/537.36"


def fetch(url: str, timeout: float = 30.0) -> str:
    req = urllib.request.Request(url, headers={"User-Agent": UA, "Accept-Language": "th,en;q=0.8"})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read().decode("utf-8", "replace")


def text_cells(html: str) -> list[str]:
    """The page as a flat list of visible text cells, in document order."""
    html = re.sub(r"(?is)<(script|style|noscript)[^>]*>.*?</\1>", " ", html)
    parts = re.split(r"<[^>]+>", html)
    out = []
    for p in parts:
        t = re.sub(r"\s+", " ", htmllib.unescape(p).replace("​", "")).strip()
        if t:
            out.append(t)
    return out


_PCT = re.compile(r"(\d+(?:\.\d+)?)\s*%")

ANALYSIS_LABELS = {
    "protein_pct": ("โปรตีน", "protein", "crude protein"),
    "fat_pct": ("ไขมัน", "fat", "crude fat"),
    "fiber_pct": ("กาก", "เยื่อใย", "fiber", "fibre", "crude fiber", "crude fibre"),
    "moisture_pct": ("ความชื้น", "moisture"),
}


def analysis_from_cells(cells: list[str]) -> dict:
    """Label cell followed by a % cell ("โปรตีน ไม่น้อยกว่า" | "30.0%")."""
    ga: dict[str, float] = {}
    for i, c in enumerate(cells[:-1]):
        low = c.lower()
        for key, labels in ANALYSIS_LABELS.items():
            if key in ga or not any(low.startswith(l) for l in labels):
                continue
            if len(c) > 40:
                continue
            m = _PCT.search(c) or _PCT.fullmatch(cells[i + 1].strip()) or _PCT.match(cells[i + 1].strip())
            if m:
                ga[key] = float(m.group(1))
    return ga


_PROSE = re.compile(r"®|ของเรา|เพื่อ|อุดมด้วย|อุดมไปด้วย|ผลิตจาก|พัฒนา|คุณภาพดี|คุณภาพสูง|ครบถ้วน|อร่อย|เจ้าเหมียว|สำหรับสุนัข|สำหรับแมว|เดือนขึ้นไป|[!?]")


def is_prose(text: str) -> bool:
    """A sentence about the food rather than the list on its label."""
    return bool(_PROSE.search(text))


def split_thai_panel(raw: str) -> str:
    """Thai labels separate ingredients with spaces; turn them into commas.

    Only when the panel has no commas of its own — a comma-separated panel is
    already split correctly, and its internal spaces belong to names
    ("chicken meal"). Parenthesised groups keep their inner spaces.
    """
    raw = re.sub(r"^(โดย)?ประกอบ(ไป)?ด้วย\s*", "", raw.strip().rstrip("."))
    raw = re.sub(r"^วัตถุดิบที่ใช้เป็นส่วนผสมอาหาร(สัตว์)?\s*:?\s*", "", raw)  # heading repeated inside the panel
    raw = re.sub(r"(^|[,\s])และ(?=\S)", r"\1", raw)  # "... และสารปรุงแต่งสี" -> last item
    # Label typos seen on pedigree.co.th: a stray space inside one ingredient,
    # and a doubled tone mark where the separator should be.
    raw = re.sub(r"สารถนอม(อาหาร)?\s+คุณภาพ", "สารถนอมคุณภาพ", raw)
    raw = raw.replace("โซเดียมไน ไ", "โซเดียมไนไ").replace("ไลซ์์", "ไลซ์ ")
    # Only commas outside brackets mean the label is comma-separated: "เจลลี่ผง
    # (คาราจีแนน, แซนแทนกัม)" in an otherwise space-separated panel is not.
    depth, top_comma = 0, False
    for ch in raw:
        depth += ch in "(["
        depth -= ch in ")]" and depth > 0
        if ch in ",،" and depth == 0:
            top_comma = True
            break
    if top_comma:
        return raw
    out, depth, buf = [], 0, []
    for i, ch in enumerate(raw):
        if ch in "([":
            depth += 1
        elif ch in ")]":
            depth = max(0, depth - 1)
        # "พลาสมาผง (แกะ)": the group belongs to the word before it
        if ch == " " and depth == 0 and raw[i + 1:i + 2] not in ("(", "["):
            out.append("".join(buf))
            buf = []
        else:
            buf.append(ch)
    out.append("".join(buf))
    return ", ".join(p for p in out if p)


# ---------------------------------------------------------------- Whiskas ---

WHISKAS = "https://www.whiskas.co.th"


def whiskas_urls() -> list[str]:
    xml = fetch(f"{WHISKAS}/sitemap.xml")
    urls = re.findall(r"<loc>([^<]*/our-products/[^<]+)</loc>", xml)
    # category pages are /our-products/<cat>; products are one level deeper
    return sorted({u.strip() for u in urls if u.rstrip("/").count("/") >= 5})


def whiskas_product(url: str) -> dict | None:
    html = fetch(url)
    cells = text_cells(html)
    h1 = re.search(r"(?is)<h1[^>]*>(.*?)</h1>", html)
    name = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", "", h1.group(1)))).strip() if h1 else ""
    # The panel sits between the "วัตถุดิบที่ใช้เป็นส่วนผสมอาหาร" heading and the
    # AAFCO statement — but on several pages the first cell there is a
    # marketing paragraph, and on five dry foods it is the *only* cell. A
    # paragraph parsed as a panel gave "ลองเปลี่ยนมาให้อาหารแมว" as an
    # ingredient; no panel is better than that.
    panel = ""
    for i, c in enumerate(cells):
        if c.startswith("วัตถุดิบที่ใช้เป็นส่วนผสม") and len(c) < 40:
            for nxt in cells[i + 1:i + 4]:
                if nxt.startswith("แถลงการณ์"):
                    break
                # "...ผ่านการคัดสรรเป็นอย่างดี โดยประกอบไปด้วย ปลาทูน่า ผลพลอยได้..." —
                # a paragraph that ends in the list; keep only the list.
                tail = re.split(r"(?:โดย)?ประกอบ(?:ไป)?ด้วย\s*:?\s*", nxt)[-1]
                if len(tail) > 15 and not is_prose(tail):
                    panel = re.sub(r"^ส่วนผสม\s*:\s*", "", tail)
                    break
            break
    ga = analysis_from_cells(cells)
    if not name or not (panel or ga):
        return None
    path = url.split("/our-products/")[1]
    # The label decides, not the URL: Creamy lickables sit under dry-food/ at 85% moisture.
    wet = (ga.get("moisture_pct", 0) > 14 or path.startswith("wet-food")
           or any(w in name for w in ("เพาช์", "เปียก", "ซอง", "กระป๋อง")))
    kitten = any(w in (name + path).lower() for w in ("kitten", "junior", "ลูกแมว", "จูเนียร์"))
    return {
        "brand": "Whiskas",
        "name_th": name,
        "source_url": url,
        "animal": "cat",
        "life_stage": "puppy" if kitten else ("senior" if any(w in (name + path).lower() for w in ("senior", "7+", "11+", "แมวแก่")) else "adult"),
        "sub_category": "wet_food" if wet else "dry_food",
        "panel_raw": panel,
        "analysis": ga,
    }


# ----------------------------------------------------------------- Purina ---

PURINA = "https://www.purina.co.th"


def purina_urls() -> list[str]:
    xml = fetch(f"{PURINA}/sitemap.xml")
    return sorted({u.strip() for u in re.findall(r"<loc>([^<]*/food/(?:cat|dog)/[^<]+)</loc>", xml)})


def purina_brand(name: str, url: str) -> str:
    from petfood.purina_scraper import _detect_brand
    hay = f"{name} {url}".lower()
    if "เพียวริน่า วัน" in hay or "purina-one" in hay:
        return "Purina One"
    if "โปรแพลน" in hay or "pro-plan" in hay or "proplan" in hay:
        return "Purina Pro Plan"
    if "ฟริสกี้" in hay:
        return "Friskies"
    if "เฟลิกซ์" in hay:
        return "Felix"
    return _detect_brand(name, url)


def purina_product(url: str) -> dict | None:
    html = fetch(url)
    cells = text_cells(html)
    h1 = re.search(r"(?is)<h1[^>]*>(.*?)</h1>", html)
    name = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", "", h1.group(1)))).replace("​", "").strip() if h1 else ""
    panel = ""
    for i, c in enumerate(cells):
        if c in ("วัตถุดิบ", "ส่วนผสม", "ส่วนประกอบ") and i + 1 < len(cells):
            nxt = cells[i + 1]
            if len(nxt) < 40:
                # Pro Plan pages: one ingredient per <li>, up to the feeding table
                items = []
                for x in cells[i + 1:i + 60]:
                    if x.startswith(("ปริมาณ", "องค์ประกอบ", "คุณค่า", "วิธี")) or len(x) > 60:
                        break
                    items.append(x)
                if len(items) >= 3 and not any(is_prose(x) for x in items):
                    panel = ", ".join(items)
            # supplements list "active ingredients per sachet" — not a food panel
            elif not is_prose(nxt) and "สารออกฤทธิ์" not in nxt:
                panel = nxt
            panel = re.split(r"\s*หมายเหตุ", panel)[0]  # "หมายเหตุ: วัตถุดิบที่ไม่ได้มาจากธรรมชาติได้แก่ ..."
            break
    ga = analysis_from_cells(cells)
    if not name or not (panel or ga):
        return None
    animal = "dog" if "/food/dog/" in url else "cat"
    hay = (name + " " + url).lower()
    young = any(w in hay for w in ("kitten", "puppy", "junior", "ลูกแมว", "ลูกสุนัข"))
    old = any(w in hay for w in ("senior", "mature", "7+", "สูงวัย", "แมวแก่", "สุนัขแก่"))
    wet = ga.get("moisture_pct", 0) > 14 or any(w in name for w in ("เปียก", "เพาช์", "กระป๋อง", "ซอง"))
    return {
        "brand": purina_brand(name, url),
        "name_th": name,
        "source_url": url,
        "animal": animal,
        "life_stage": "puppy" if young else ("senior" if old else "adult"),
        "sub_category": "wet_food" if wet else "dry_food",
        "panel_raw": panel,
        "analysis": ga,
    }


# ----------------------------------------------------------------- Orijen ---
# Orijen's country selector sends Thailand to the APAC site, so this is the
# label Champion publishes for the region Thai stock is sold under.

ORIJEN = "https://apac.orijenpetfoods.com"


def orijen_urls() -> list[str]:
    urls = set()
    for listing in ("/en/cats/cat-food", "/en/dogs/dog-food"):
        html = fetch(ORIJEN + listing)
        urls |= {ORIJEN + u for u in re.findall(r'href="(/en/(?:cats/cat|dogs/dog)-food/[^"]+\.html)"', html)}
    return sorted(urls)


def orijen_product(url: str) -> dict | None:
    html = fetch(url)
    cells = text_cells(html)
    h1 = re.search(r"(?is)<h1[^>]*>(.*?)</h1>", html)
    name = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", "", h1.group(1)))).strip() if h1 else ""
    panel = ""
    for i, c in enumerate(cells):
        if c == "Ingredients" and i + 1 < len(cells) and cells[i + 1].count(",") >= 5:
            # Orijen writes the panel in lower case; the parser reads a run of
            # 3+ lower-case words as prose and drops it ("raw whole herring",
            # "whole red lentils" — 25 of 42 rows). Title-case it, as labels are.
            panel = re.sub(r"\b([a-z])", lambda m: m.group(1).upper(), cells[i + 1])
            break
    ga = analysis_from_cells(cells)
    if not name or not panel:
        return None
    hay = (name + url).lower()
    return {
        "brand": "Orijen",
        "name_th": re.sub(r"(?<=\S)(Dry (Cat|Dog) Food)$", r" \1", name if name.lower().startswith("orijen") else f"ORIJEN {name}"),
        "source_url": url,
        "animal": "cat" if "/cats/" in url else "dog",
        "life_stage": "puppy" if ("kitten" in hay or "puppy" in hay) else ("senior" if "senior" in hay else "adult"),
        "sub_category": "dry_food",
        "panel_raw": panel,
        "analysis": ga,
    }


# --------------------------------------------------------------- Pedigree ---
# Same Mars CMS as whiskas.co.th, but the panel sits under a "ส่วนผสม" section
# heading (the word also appears once earlier as a tab label).

PEDIGREE = "https://www.pedigree.co.th"


def pedigree_urls() -> list[str]:
    xml = fetch(f"{PEDIGREE}/sitemap.xml")
    urls = re.findall(r"<loc>([^<]*/our-products/[^<]+)</loc>", xml)
    return sorted({u.strip() for u in urls if re.search(r"/our-products/[^/]+/[^/]+$", u.strip())})


def pedigree_product(url: str) -> dict | None:
    html = fetch(url)
    cells = text_cells(html)
    h1 = re.search(r"(?is)<h1[^>]*>(.*?)</h1>", html)
    name = re.sub(r"\s+", " ", htmllib.unescape(re.sub(r"<[^>]+>", "", h1.group(1)))).strip() if h1 else ""
    panel = ""
    for i, c in enumerate(cells[:-1]):
        nxt = cells[i + 1]
        if c in ("ส่วนผสม", "วัตถุดิบที่ใช้เป็นส่วนผสมอาหาร") and len(nxt) > 15 and not is_prose(nxt):
            panel = re.sub(r"^ส่วนผสม\s*:\s*", "", nxt)
            break
    ga = analysis_from_cells(cells)
    if not name or not (panel or ga):
        return None
    hay = (name + url).lower()
    wet = ga.get("moisture_pct", 0) > 14 or "/wet-food/" in url or "เปียก" in name
    return {
        "brand": "Pedigree",
        "name_th": name,
        "source_url": url,
        "animal": "dog",
        "life_stage": "puppy" if ("pupp" in hay or "ลูกสุนัข" in hay) else ("senior" if ("senior" in hay or "สูงวัย" in hay) else "adult"),
        "sub_category": "wet_food" if wet else "dry_food",
        "panel_raw": panel,
        "analysis": ga,
    }


SITES = {
    "pedigree": (pedigree_urls, pedigree_product),
    "whiskas": (whiskas_urls, whiskas_product),
    "purina": (purina_urls, purina_product),
    "orijen": (orijen_urls, orijen_product),
}


# ------------------------------------------------------------------ merge ---

def slug(text: str) -> str:
    text = re.sub(r"[^\w\s-]", "", text.lower())
    return re.sub(r"[\s_]+", "-", text).strip("-")[:80]


def to_fields(p: dict) -> dict:
    """Catalogue fields this page can vouch for."""
    ga = p["analysis"]
    moisture = ga.get("moisture_pct") or (78.0 if p["sub_category"] == "wet_food" else 10.0)
    factor = 1 - moisture / 100
    dm = lambda x: round(x / factor, 1) if x and factor > 0 else 0.0
    ings = parse_ingredients(split_thai_panel(p["panel_raw"])) if p["panel_raw"] else []
    f = {
        "protein_pct": ga.get("protein_pct", 0.0),
        "fat_pct": ga.get("fat_pct", 0.0),
        "fiber_pct": ga.get("fiber_pct", 0.0),
        "moisture_pct": moisture,
        "protein_dm": dm(ga.get("protein_pct", 0.0)),
        "fat_dm": dm(ga.get("fat_pct", 0.0)),
        "ingredients": ings,
        "ingredients_source": p["source_url"] if ings else None,
        **score_food(ings),
    }
    f["aafco_meets"] = meets_aafco(f["protein_dm"], f["fat_dm"], p["life_stage"])
    return f


def apply(site: str, checkpoint: Path) -> None:
    pages: list[dict] = json.loads(checkpoint.read_text(encoding="utf-8"))
    foods: list[dict] = json.loads(FOODS.read_text(encoding="utf-8"))
    by_url = {f.get("source_url", "").rstrip("/"): f for f in foods}
    now = time.strftime("%Y-%m-%dT%H:%M:%SZ", time.gmtime())
    filled = added = kept = 0
    # labels_<site>_aliases.json: {official-page slug: existing record's source_url},
    # written by hand after checking the names, for products a shop already
    # put in the catalogue. Fills that record instead of adding a duplicate.
    alias_file = checkpoint.with_name(f"labels_{site}_aliases.json")
    aliases: dict[str, str] = json.loads(alias_file.read_text(encoding="utf-8")) if alias_file.exists() else {}
    for p in pages:
        fields = to_fields(p)
        cur = by_url.get(p["source_url"].rstrip("/"))
        page_slug = p["source_url"].rstrip("/").rsplit("/", 1)[-1].removesuffix(".html")
        if cur is None and page_slug in aliases:
            cur = by_url.get(aliases[page_slug].rstrip("/"))
        if cur is None:
            rec = {
                "id": f"{site}-{slug(p['name_th'])}",
                "brand": p["brand"], "name_en": p["name_th"], "name_th": p["name_th"],
                "animal": p["animal"], "life_stage": p["life_stage"], "sub_category": p["sub_category"],
                "weight_kg": 1.0, "price_thb": 0.0, "price_per_kg": 0.0,
                "buy_url": f"https://shopee.co.th/search?keyword={p['brand']}+{p['name_th']}",
                "source_url": p["source_url"], **fields, "updated_at": now,
            }
            if rec["id"] in {f["id"] for f in foods}:
                rec["id"] += "-" + slug(p["source_url"].rsplit("/", 1)[-1])[:30]
            foods.append(rec)
            by_url[p["source_url"].rstrip("/")] = rec
            added += 1
            continue
        changed = False
        # A panel this scraper wrote from the same page is ours to refresh
        # (parser fixes); anything else is only ever replaced by a longer one.
        ours = cur.get("ingredients_source") == fields["ingredients_source"]
        if fields["ingredients"] and (ours or len(fields["ingredients"]) > len(cur.get("ingredients") or [])):
            for k in ("ingredients", "ingredients_source", "green_count", "yellow_count", "red_count",
                      "black_count", "neutral_count", "unknown_count", "ing_total"):
                cur[k] = fields[k]
            changed = True
        if fields["protein_pct"] and not cur.get("protein_pct"):
            for k in ("protein_pct", "fat_pct", "fiber_pct", "moisture_pct", "protein_dm", "fat_dm", "aafco_meets"):
                cur[k] = fields[k]
            changed = True
        if changed:
            cur["updated_at"] = now
            filled += 1
        else:
            kept += 1
    shutil.copy2(FOODS, FOODS.with_suffix(f".json.{site}bak"))
    FOODS.write_text(json.dumps(foods, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"{site}: filled {filled}, added {added}, unchanged {kept}  -> {len(foods)} products")
    print("next: npm run build:index (web-petbkk)")


def main() -> None:
    ap = argparse.ArgumentParser()
    ap.add_argument("site", choices=sorted(SITES))
    ap.add_argument("--apply", action="store_true")
    a = ap.parse_args()
    checkpoint = HERE / f"labels_{a.site}.json"
    if a.apply:
        return apply(a.site, checkpoint)
    list_urls, parse = SITES[a.site]
    urls = list_urls()
    print(f"{len(urls)} product urls")
    out, empty = [], []
    for u in urls:
        try:
            p = parse(u)
        except Exception as e:  # one bad page must not lose the others
            print("ERR", u, e, file=sys.stderr)
            continue
        (out if p else empty).append(p or u)
        time.sleep(0.5)
    # A selector that stopped matching looks like "0 products", not an error.
    with_panel = sum(1 for p in out if p["panel_raw"])
    print(f"parsed {len(out)}  with ingredient panel {with_panel}  no data {len(empty)}")
    for u in empty:
        print("  no data:", u)
    checkpoint.write_text(json.dumps(out, ensure_ascii=False, indent=1), encoding="utf-8")
    print("wrote", checkpoint.name)


if __name__ == "__main__":
    main()
