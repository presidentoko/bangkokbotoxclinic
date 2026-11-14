"""One card-news carousel a day, sent to Telegram for the operator to post.

    PYTHONPATH=. python cosmetics/social/daily.py            # build + send today's post
    PYTHONPATH=. python cosmetics/social/daily.py --no-send  # build only
    PYTHONPATH=. python cosmetics/social/daily.py --list     # show the topic rotation

Topics rotate through TOPICS. A product featured in the last REPEAT_DAYS days
is skipped, so the same topic on its second pass shows the next products down
the ranking rather than the same three. Everything on a card comes from
master_db.json at build time.

Output: cosmetics/social/out/<today>/<NN_topic>/NN.png + caption.txt
State:  cosmetics/social/state.json (rotation index + what was featured when)
"""
from __future__ import annotations

import json
import mimetypes
import os
import sys
import urllib.request
import uuid
from datetime import date, timedelta
from pathlib import Path

from playwright.sync_api import sync_playwright

from cosmetics.social import make_cards as mc

ROOT = Path(__file__).resolve().parent
REPO = ROOT.parent.parent
STATE = ROOT / "state.json"
REPEAT_DAYS = 21
CHAT_ID = "8488265054"

FILTER_TH = {
    "salicylic-acid": ("มี BHA (Salicylic Acid)", "#BHA #SalicylicAcid"),
    "vitamin-c": ("มีวิตามินซีจริง", "#วิตามินซี #VitaminC"),
    "retinol": ("มีเรตินอลจริง", "#เรตินอล #retinol"),
    "niacinamide": ("มี Niacinamide", "#Niacinamide #ไนอาซินาไมด์"),
    "hyaluronic-acid": ("มีไฮยาลูรอน", "#ไฮยาลูรอน #HyaluronicAcid"),
    "fragrance-free": ("ไม่มีน้ำหอม", "#ไม่มีน้ำหอม #fragrancefree"),
}
CONCERN_TAGS = {
    "acne": "#สิว #รักษาสิว #สกินแคร์สิว",
    "whitening": "#หน้าใส #ฝ้า #จุดด่างดำ",
    "antiaging": "#ชะลอวัย #ริ้วรอย #antiaging",
    "sensitive": "#ผิวแพ้ง่าย #ผิวบอบบาง",
    "pores": "#รูขุมขน #สิวเสี้ยน #รูขุมขนกว้าง",
    "oilcontrol": "#หน้ามัน #คุมมัน #ผิวมัน",
}
CONCERN_EMOJI = {"acne": "🔍", "whitening": "✨", "antiaging": "⏳", "sensitive": "🌿",
                 "pores": "🔎", "oilcontrol": "💧"}
COMMON_TAGS = "#รีวิวสกินแคร์ #สกินแคร์ #skincarethailand #lemon8"

# (key, concern, filter slug or None, max price or None)
TOPICS = [
    ("pores", "pores", None, None),
    ("whitening_vitc", "whitening", "vitamin-c", None),
    ("acne_u300", "acne", None, 300),
    ("antiaging_retinol", "antiaging", "retinol", None),
    ("oilcontrol", "oilcontrol", None, None),
    ("whitening_niacinamide", "whitening", "niacinamide", None),
    ("sensitive_u300", "sensitive", None, 300),
    ("acne_bha", "acne", "salicylic-acid", None),
    ("antiaging_ha", "antiaging", "hyaluronic-acid", None),
    ("whitening_u300", "whitening", None, 300),
    ("acne_fragrancefree", "acne", "fragrance-free", None),
    ("antiaging_u300", "antiaging", None, 300),
    ("acne", "acne", None, None),
    ("whitening", "whitening", None, None),
    ("sensitive", "sensitive", None, None),
    ("antiaging", "antiaging", None, None),
]

def FDA_MATCHED() -> int:
    """Products with an FDA notification number on the site (same file the product pages read)."""
    p = REPO / "cosmetics" / "web" / "data" / "fda_registry.json"
    return len(json.loads(p.read_text(encoding="utf-8"))) if p.exists() else 0


def url_live(url: str) -> bool:
    """A card that points at a page must not go out before the page answers 200."""
    try:
        req = urllib.request.Request(url, headers={"User-Agent": "Mozilla/5.0"})
        with urllib.request.urlopen(req, timeout=20) as r:
            return r.status == 200
    except Exception:
        return False


# What the 2026-11-05 launch batch already featured (posted by hand).
_LAUNCH = {"date": "2026-11-05", "topic": "launch_batch", "products": []}


def load_state() -> dict:
    if STATE.exists():
        return json.loads(STATE.read_text(encoding="utf-8"))
    st = {"next": 0, "history": []}
    launch = dict(_LAUNCH)
    keys = []
    for c in ("acne", "whitening", "antiaging", "sensitive"):
        keys += [p["variant_key"] for p in mc.top_n(c, 3)]
    # the launch batch's under-฿100 set and the retinol #1 slide
    for c, n in (("whitening", 2), ("acne", 1), ("sensitive", 1), ("antiaging", 1)):
        keys += [p["variant_key"] for _, p in pick(c, None, 100, set(keys), n)]
    keys += [p["variant_key"] for _, p in pick("antiaging", "retinol", None, set(), 1)]
    launch["products"] = keys
    st["history"].append(launch)
    return st


def recently_featured(st: dict, today: date) -> set[str]:
    cutoff = (today - timedelta(days=REPEAT_DAYS)).isoformat()
    return {k for h in st["history"] if h["date"] >= cutoff for k in h["products"]}


def pick(concern, filt, max_price, skip, n=3):
    """[(rank, product)] best-first, one per variant, skipping recent features."""
    out, seen = [], set()
    for rank, e in enumerate(mc.R[concern], 1):
        p = mc.P[e["product_id"]]
        k = p["variant_key"]
        if k in seen or k in skip:
            continue
        seen.add(k)
        if filt and filt not in (p.get("ingredient_filters") or []):
            continue
        if max_price and not (0 < p["price_thb"] <= max_price):
            continue
        out.append((rank, p))
        if len(out) == n:
            break
    return out


def pool_size(concern: str, filt, max_price) -> int:
    seen, n = set(), 0
    for e in mc.R[concern]:
        p = mc.P[e["product_id"]]
        if p["variant_key"] in seen:
            continue
        seen.add(p["variant_key"])
        if filt and filt not in (p.get("ingredient_filters") or []):
            continue
        if max_price and not (0 < p["price_thb"] <= max_price):
            continue
        n += 1
    return n


def build_topic(topic, skip):
    key, concern, filt, max_price = topic
    items = pick(concern, filt, max_price, skip)
    if len(items) < 3:
        return None
    label, path = mc.CONCERN_TH[concern]
    n_pool = pool_size(concern, filt, max_price)
    E = mc.E
    if filt:
        ftitle = FILTER_TH[filt][0]
        kicker = f"{label} · {ftitle}"
        title = f'<em>{E(label)}</em><br>{E(ftitle)}<br>ตัวไหนดี?'
        lead = f"คัดจาก {n_pool:,} ตัวที่{E(ftitle)}จริงตามฉลาก<br>ไม่ใช่แค่เขียนไว้บนชื่อ"
        cap_title = f"{label}: {ftitle} ตัวไหนคะแนนดี"
        cta_path = f"/{path}/{filt}"
    elif max_price:
        kicker = f"งบไม่เกิน ฿{max_price:,.0f}"
        title = f'<em>{E(label)}</em><br>งบไม่เกิน<br>฿{max_price:,.0f}'
        lead = f"คัดจาก {n_pool:,} ตัวในงบนี้<br>เรียงตามส่วนผสม + รีวิวจริง"
        cap_title = f"{label} งบไม่เกิน ฿{max_price:,.0f} ตัวไหนคะแนนดี"
        cta_path = f"/{path}"
    else:
        kicker = f"จัดอันดับจาก {n_pool:,} ตัวที่ขายในไทย"
        title = f'<em>{E(label)}</em><br>3 ตัวน่าใช้<br>ตามคะแนน'
        lead = "ไม่ได้ดูแค่ชื่อบนขวด<br>เช็กส่วนผสมจริง + รีวิวจริง + ราคาต่อปริมาณ"
        cap_title = f"{label}: 3 ตัวน่าใช้จาก {n_pool:,} ตัว"
        cta_path = f"/{path}"
    slides = [(mc.cover(kicker, title, lead, ["ส่วนผสม 45%", "รีวิวจริง 45%", "ความคุ้มค่า 10%"]), "")]
    for rank, p in items:
        slides.append((mc.product_slide(p, concern, f"#{rank}",
                                        f"อันดับ {rank} จาก {len(mc.R[concern]):,} ตัวในหมวด{label}"), ""))
    slides.append((mc.cta_slide(cta_path, "อันดับเต็ม พร้อมตัวกรอง<br>ราคา · ไม่มีน้ำหอม · ส่วนผสม"), "cta"))

    lines = [f"{cap_title} {CONCERN_EMOJI[concern]}", ""]
    for rank, p in items:
        lines.append(f"#{rank} {p['name']} — {p['total_score'][concern]:.0f}/100 · ฿{p['price_thb']:,.0f}")
    lines += ["", "คะแนน = ส่วนผสม 45% + รีวิวจริง 45% + ความคุ้มค่า 10%",
              f"ราคาจาก Konvy ณ {mc.DATE_TH} ราคาอาจเปลี่ยน",
              "ตัวไหนเคยใช้แล้ว เม้นบอกหน่อย 👇",
              "อันดับเต็ม ค้นหา bangkokfillers.com", "",
              " ".join(x for x in [CONCERN_TAGS[concern], FILTER_TH[filt][1] if filt else "",
                                   "#สกินแคร์ราคาถูก" if max_price else "", COMMON_TAGS] if x)]
    return slides, "\n".join(lines) + "\n", [p["variant_key"] for _, p in items], cap_title


def render(slides, d: Path) -> list[Path]:
    d.mkdir(parents=True, exist_ok=True)
    for old in d.glob("*.png"):
        old.unlink()
    files = []
    with sync_playwright() as pw:
        b = pw.chromium.launch()
        pg = b.new_page(viewport={"width": 1080, "height": 1350})
        for i, (body, cls) in enumerate(slides, 1):
            pg.set_content(mc.page(body, i, len(slides), cls), wait_until="networkidle")
            pg.evaluate("document.fonts.ready")
            f = d / f"{i:02d}.png"
            pg.screenshot(path=str(f))
            files.append(f)
        b.close()
    return files


# --- Telegram ---------------------------------------------------------------------

def _token() -> str:
    tok = os.environ.get("TELEGRAM_BOT_TOKEN")
    if tok:
        return tok
    for line in (REPO / ".env").read_text(encoding="utf-8").splitlines():
        if line.startswith("TELEGRAM_BOT_TOKEN="):
            return line.split("=", 1)[1].strip().strip('"').strip("'")
    raise SystemExit("TELEGRAM_BOT_TOKEN not found")


def _call(method: str, fields: dict, files: "dict[str, Path] | None" = None) -> dict:
    url = f"https://api.telegram.org/bot{_token()}/{method}"
    if not files:
        req = urllib.request.Request(url, data=json.dumps(fields).encode("utf-8"),
                                     headers={"Content-Type": "application/json"})
    else:
        bnd = uuid.uuid4().hex
        body = bytearray()
        for k, v in fields.items():
            body += f"--{bnd}\r\nContent-Disposition: form-data; name=\"{k}\"\r\n\r\n".encode()
            body += (v if isinstance(v, str) else json.dumps(v, ensure_ascii=False)).encode("utf-8") + b"\r\n"
        for k, f in files.items():
            ctype = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
            body += (f"--{bnd}\r\nContent-Disposition: form-data; name=\"{k}\"; filename=\"{f.name}\"\r\n"
                     f"Content-Type: {ctype}\r\n\r\n").encode() + f.read_bytes() + b"\r\n"
        body += f"--{bnd}--\r\n".encode()
        req = urllib.request.Request(url, data=bytes(body),
                                     headers={"Content-Type": f"multipart/form-data; boundary={bnd}"})
    with urllib.request.urlopen(req, timeout=120) as r:
        return json.loads(r.read())


CHECK_PAGE = "https://bangkokfillers.com/th/check"


def add_check_hint(caption: str) -> str:
    """Invite people to score the product they use that is not in the rankings.

    Only added while /th/check answers 200: a caption that points at a 404 is
    worse than none (same rule as the review-trust sets).
    """
    if "/check" in caption or not url_live(CHECK_PAGE):
        return caption
    return caption.rstrip("\n") + "\n\nใช้สินค้าที่ไม่อยู่ในอันดับ? วางรายการส่วนผสมที่ bangkokfillers.com/th/check ดูคะแนนได้เลย\n"


def send(files: list[Path], caption: str, title: str, folder: Path) -> None:
    _call("sendMessage", {"chat_id": CHAT_ID, "text":
          f"📌 오늘 올릴 카드뉴스 ({len(files)}장)\n주제: {title}\n\n"
          f"사진 {len(files)}장 저장 → TikTok·인스타·Lemon8에 순서대로 올리고, "
          f"바로 아래 메시지를 캡션으로 복사하세요. 음악은 앱에서 트렌딩 사운드로.\n\nPC 폴더: {folder}"})
    media = [{"type": "photo", "media": f"attach://p{i}"} for i in range(len(files))]
    _call("sendMediaGroup", {"chat_id": CHAT_ID, "media": media},
          {f"p{i}": f for i, f in enumerate(files)})
    _call("sendMessage", {"chat_id": CHAT_ID, "text": caption})
    video, meta = folder / "short.mp4", folder / "short.txt"
    if video.exists() and meta.exists():
        _call("sendVideo", {"chat_id": CHAT_ID, "caption": "🎬 같은 내용의 쇼츠(15초, 무음) — YouTube Shorts·TikTok·릴스용. 소리는 앱에서."},
              {"video": video})
        _call("sendMessage", {"chat_id": CHAT_ID, "text": meta.read_text(encoding="utf-8")[:4000]})


def make_short(folder: Path) -> None:
    """A failed video must never block the carousel, so errors are printed, not raised."""
    try:
        from cosmetics.social import make_shorts
        make_shorts.make(folder)
    except BaseException as e:  # SystemExit from a missing ffmpeg included
        print("short skipped:", e)


def main(argv: list[str]) -> None:
    today = date.today()
    st = load_state()
    if "--list" in argv:
        for i, t in enumerate(TOPICS):
            print(("-> " if i == st["next"] % len(TOPICS) else "   ") + t[0])
        return
    if any(h["date"] == today.isoformat() and h["topic"] != "launch_batch" for h in st["history"]) \
            and "--force" not in argv:
        print("already built today; pass --force to build another")
        return
    skip = recently_featured(st, today)
    from cosmetics.social import trust_cards
    done = {h["topic"] for h in st["history"]}
    special = next(((k, b) for k, b in trust_cards.SPECIALS if k not in done), None)
    if special and url_live(trust_cards.PAGE):
        key, builder = special
        slides, caption, keys, title = builder()
        idx = None
    else:
        for step in range(len(TOPICS)):
            idx = (st["next"] + step) % len(TOPICS)
            built = build_topic(TOPICS[idx], skip)
            if built:
                break
        else:
            raise SystemExit("no topic has 3 products left outside the repeat window")
        slides, caption, keys, title = built
        key = TOPICS[idx][0]
    caption = add_check_hint(caption)
    d = mc.ROOT / "out" / today.isoformat() / key
    files = render(slides, d)
    (d / "caption.txt").write_text(caption, encoding="utf-8")
    print(key, len(files), "slides ->", d)
    make_short(d)
    if "--no-send" not in argv:
        send(files, caption, title, d)
        print("sent to Telegram")
    else:
        return  # preview only: don't advance the rotation
    if idx is not None:  # a special does not consume a rotation slot
        st["next"] = idx + 1
    st["history"].append({"date": today.isoformat(), "topic": key, "products": keys})
    STATE.write_text(json.dumps(st, ensure_ascii=False, indent=1), encoding="utf-8")


if __name__ == "__main__":
    main(sys.argv[1:])
