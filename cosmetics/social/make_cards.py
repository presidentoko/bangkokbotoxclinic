"""Card-news carousels (1080x1350) for Instagram / TikTok photo mode / Lemon8.

Every number on a card comes from cosmetics/web/data/master_db.json at render
time - nothing is typed in by hand - so re-running after a rebuild refreshes
prices and scores. Run from the repo root:

    PYTHONPATH=. python cosmetics/social/make_cards.py

Output: cosmetics/social/out/<date>/<set>/NN.png
"""
from __future__ import annotations

import base64
import html
import json
import re
import sys
import urllib.request
from datetime import datetime
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parent
DB = ROOT.parent / "web" / "data" / "master_db.json"
SITE = "bangkokfillers.com"

db = json.loads(DB.read_text(encoding="utf-8"))
P, R = db["products"], db["rankings"]
gen = datetime.fromisoformat(db["generated_at"].replace("Z", "+00:00"))
TH_MONTHS = ["ม.ค.", "ก.พ.", "มี.ค.", "เม.ย.", "พ.ค.", "มิ.ย.", "ก.ค.", "ส.ค.", "ก.ย.", "ต.ค.", "พ.ย.", "ธ.ค."]
DATE_TH = f"{gen.day} {TH_MONTHS[gen.month - 1]} {str(gen.year + 543)[-2:]}"
OUT = ROOT / "out" / gen.strftime("%Y-%m-%d")

# Short, accurate Thai glosses for the actives that show up in the top lists.
GLOSS = {
    "Niacinamide": "คุมมัน ผิวสม่ำเสมอ",
    "Salicylic Acid": "BHA ทำความสะอาดรูขุมขน",
    "Zinc PCA": "ช่วยคุมความมัน",
    "Zinc": "ช่วยคุมความมัน",
    "Tranexamic Acid": "ช่วยเรื่องฝ้า จุดด่างดำ",
    "Alpha-Arbutin": "ลดการสร้างเม็ดสี",
    "Glutathione": "ช่วยให้ผิวกระจ่างใส",
    "Ascorbyl Glucoside": "อนุพันธ์วิตามินซี",
    "3-O-Ethyl Ascorbic Acid": "อนุพันธ์วิตามินซี",
    "Sodium Ascorbyl Phosphate": "อนุพันธ์วิตามินซี",
    "Ascorbyl Tetraisopalmitate": "อนุพันธ์วิตามินซี",
    "Adenosine": "ช่วยลดเลือนริ้วรอย",
    "Retinol": "เรตินอล ลดริ้วรอย",
    "Bakuchiol": "ทางเลือกเรตินอลจากพืช",
    "Collagen Peptide": "เปปไทด์",
    "Tocopherol": "วิตามินอี ต้านอนุมูลอิสระ",
    "Ascorbic Acid": "วิตามินซี",
    "Ceramide NP": "ซ่อมเกราะป้องกันผิว",
    "Cholesterol": "เสริมเกราะป้องกันผิว",
    "Hyaluronic Acid": "เติมความชุ่มชื้น",
    "Glycerin": "เติมความชุ่มชื้น",
    "Panthenol": "B5 ปลอบประโลมผิว",
    "Centella Asiatica Extract": "ใบบัวบก ปลอบประโลม",
    "Madecassoside": "สารจากใบบัวบก ลดแดง",
    "Allantoin": "ปลอบประโลมผิว",
    "Dipotassium Glycyrrhizate": "ชะเอม ลดการระคายเคือง",
}

CONCERN_TH = {
    "acne": ("สิว", "acne"),
    "whitening": ("หน้าใส · จุดด่างดำ", "whitening"),
    "antiaging": ("ริ้วรอย · ชะลอวัย", "antiaging"),
    "sensitive": ("ผิวแพ้ง่าย", "sensitive"),
    "pores": ("รูขุมขน", "pores"),
    "oilcontrol": ("คุมมัน", "oilcontrol"),
}

_img_cache = ROOT / "out" / "_img"


def image_data_uri(url: str) -> str:
    """Full-size Konvy packshot (the _280x280 thumbnail suffix stripped)."""
    if not url:
        return ""
    full = re.sub(r"_\d+x\d+\.(jpg|png)\.webp$", r".\1", url)
    _img_cache.mkdir(parents=True, exist_ok=True)
    f = _img_cache / re.sub(r"[^\w.]", "_", full.split("/")[-1])
    if not f.exists():
        for u in (full, url):
            try:
                req = urllib.request.Request(u, headers={"User-Agent": "Mozilla/5.0"})
                f.write_bytes(urllib.request.urlopen(req, timeout=30).read())
                break
            except Exception:
                continue
    if not f.exists():
        return ""
    ext = f.suffix.lstrip(".").replace("jpg", "jpeg")
    return f"data:image/{ext};base64," + base64.b64encode(f.read_bytes()).decode()


def actives(p: dict, concern: str, n: int = 3) -> list[str]:
    out = []
    for a in p.get("ingredient_analysis") or []:
        if a.get("concern_efficacy", {}).get(concern, 0) >= 2 and a["inci"] not in out:
            out.append(a["inci"])
    out.sort(key=lambda i: -next(a["concern_efficacy"][concern] for a in p["ingredient_analysis"] if a["inci"] == i))
    return out[:n]


def top_n(concern: str, n: int = 3) -> list[dict]:
    seen, out = set(), []
    for e in R[concern]:
        p = P[e["product_id"]]
        if p["variant_key"] in seen:
            continue
        seen.add(p["variant_key"])
        out.append(p)
        if len(out) == n:
            break
    return out


def fmt_int(x) -> str:
    return f"{int(x):,}"


def fmt_price(x) -> str:
    return f"฿{x:,.0f}"


E = html.escape

CSS = """
@import url('https://fonts.googleapis.com/css2?family=Prompt:wght@400;500;600;700;800&display=swap');
* { box-sizing: border-box; margin: 0; padding: 0; }
html, body { width: 1080px; height: 1350px; }
body { font-family: 'Prompt', sans-serif; background: #FBF6F1; color: #2A2220;
       display: flex; flex-direction: column; padding: 72px 76px 60px; }
.kicker { font-size: 30px; font-weight: 600; color: #B4416A; letter-spacing: .5px; }
h1 { font-size: 96px; line-height: 1.12; font-weight: 800; margin-top: 24px; }
h1 em { font-style: normal; color: #B4416A; }
h2 { font-size: 60px; line-height: 1.18; font-weight: 700; }
.lead { font-size: 36px; line-height: 1.5; color: #5B4D48; margin-top: 36px; }
.grow { flex: 1; }
.foot { display: flex; justify-content: space-between; align-items: center;
        font-size: 26px; color: #8A7B75; border-top: 2px solid #E8DDD5; padding-top: 26px; }
.foot b { color: #2A2220; font-weight: 600; }
.chip { display: inline-block; background: #fff; border: 2px solid #E8DDD5; border-radius: 999px;
        padding: 12px 26px; font-size: 28px; margin: 0 12px 14px 0; }
.rank { white-space: nowrap; font-size: 150px; font-weight: 800; color: #B4416A; line-height: .9; }
.prod { display: flex; gap: 40px; align-items: flex-start; margin-top: 36px; }
.img { width: 380px; height: 380px; background: #fff; border-radius: 28px; flex-shrink: 0;
       display: flex; align-items: center; justify-content: center; overflow: hidden; }
.img img { max-width: 92%; max-height: 92%; }
.brand { font-size: 30px; font-weight: 600; color: #B4416A; text-transform: uppercase; }
.pname { font-size: 46px; font-weight: 700; line-height: 1.22; margin-top: 8px; }
.score { margin-top: 26px; display: flex; align-items: baseline; gap: 12px; }
.score b { font-size: 92px; font-weight: 800; line-height: 1; }
.score span { font-size: 32px; color: #8A7B75; }
.stats { display: grid; grid-template-columns: 1fr 1fr 1fr; gap: 18px; margin-top: 44px; }
.stat { background: #fff; border-radius: 22px; padding: 24px 26px; }
.stat .v { font-size: 42px; font-weight: 700; }
.stat .l { font-size: 24px; color: #8A7B75; margin-top: 4px; }
.acts { margin-top: 36px; }
.acts .t { font-size: 28px; color: #8A7B75; margin-bottom: 14px; }
.act { display: flex; gap: 18px; align-items: baseline; font-size: 32px; padding: 10px 0; }
.act b { font-weight: 600; }
.act span { color: #5B4D48; font-size: 28px; }
.note { font-size: 24px; color: #8A7B75; margin-top: 18px; }
.inci { background: #fff; border-radius: 26px; padding: 34px 40px; font-size: 34px; line-height: 1.75; margin-top: 40px; }
.inci .ok { color: #1F7A4D; font-weight: 700; }
.inci .line { color: #B4416A; font-weight: 700; border-bottom: 4px solid #B4416A; }
.inci .low { color: #9C8F8A; }
.steps { margin-top: 44px; }
.step { display: flex; gap: 28px; margin-bottom: 34px; font-size: 36px; line-height: 1.45; }
.step .n { width: 64px; height: 64px; border-radius: 50%; background: #B4416A; color: #fff; flex-shrink: 0;
           display: flex; align-items: center; justify-content: center; font-weight: 700; font-size: 32px; }
.cta { background: #2A2220; color: #FBF6F1; }
.cta .kicker { color: #F2A7C3; }
.cta .lead { color: #D9CCC6; }
.cta .foot { border-color: #4A3E3A; color: #A8998F; }
.cta .foot b { color: #FBF6F1; }
.url { font-size: 58px; font-weight: 700; color: #F2A7C3; margin-top: 50px; }
"""


def page(body: str, idx: int, total: int, cls: str = "") -> str:
    foot = f'<div class="foot"><b>{SITE}</b><span>{idx}/{total}</span></div>'
    return (f'<!doctype html><html><head><meta charset="utf-8"><style>{CSS}</style></head>'
            f'<body class="{cls}">{body}{foot}</body></html>')


def cover(kicker: str, title: str, lead: str, chips: list[str] = ()) -> str:
    ch = "".join(f'<span class="chip">{E(c)}</span>' for c in chips)
    return (f'<div class="kicker">{E(kicker)}</div><h1>{title}</h1>'
            f'<div class="lead">{lead}</div><div class="grow"></div><div style="margin-bottom:34px">{ch}</div>')


def product_slide(p: dict, concern: str, rank_label: str, extra_note: str = "") -> str:
    acts = actives(p, concern, 2 if extra_note else 3)
    act_html = "".join(
        f'<div class="act"><b>{E(a)}</b><span>{E(GLOSS.get(a, ""))}</span></div>' for a in acts)
    rating = f'★ {p["konvy_rating"]:.1f}' if p.get("konvy_review_count") else "–"
    return f"""
<div style="display:flex;justify-content:space-between;align-items:flex-start">
  <div class="rank" style="{'font-size:110px' if len(rank_label) > 4 else ''}">{E(rank_label)}</div>
  <div class="kicker" style="text-align:right;margin-top:20px">{E(CONCERN_TH[concern][0])}</div>
</div>
<div class="prod">
  <div class="img">{f'<img src="{image_data_uri(p.get("image_url", ""))}">' if p.get("image_url") else ""}</div>
  <div>
    <div class="brand">{E(p["brand"])}</div>
    <div class="pname">{E(p["name"])}</div>
    <div class="score"><b>{p["total_score"][concern]:.0f}</b><span>/ 100 คะแนน</span></div>
  </div>
</div>
<div class="stats">
  <div class="stat"><div class="v">{fmt_price(p["price_thb"])}</div><div class="l">{E(p.get("volume") or "")} · ราคา ณ {DATE_TH}</div></div>
  <div class="stat"><div class="v">{rating}</div><div class="l">{fmt_int(p.get("konvy_review_count") or 0)} รีวิว (Konvy)</div></div>
  <div class="stat"><div class="v">{fmt_int(p.get("sold_count") or 0)}</div><div class="l">ชิ้นที่ขายแล้ว (Konvy)</div></div>
</div>
<div class="acts"><div class="t">ส่วนผสมเด่นที่ตรงกับปัญหานี้</div>{act_html}</div>
{f'<div class="note">{E(extra_note)}</div>' if extra_note else ''}
<div class="grow"></div>"""


def cta_slide(concern_path: str, lead: str) -> str:
    return f"""<div class="kicker">ดูอันดับเต็ม</div>
<h1 style="font-size:84px">เช็กส่วนผสมก่อนจ่าย</h1>
<div class="lead">{lead}</div>
<div class="url">{SITE}/th{concern_path}</div>
<div class="grow"></div>
<div class="lead" style="font-size:28px;margin-bottom:34px">คะแนน = ส่วนผสม 45% + รีวิวจริง 45% + ความคุ้มค่า 10%<br>ราคาและยอดขายจาก Konvy ณ {DATE_TH} ราคาอาจเปลี่ยนแปลง</div>"""


CAPTIONS = {
    '05_budget': 'ของดีราคาหลักสิบ แต่คะแนนติดท็อป 💸\nไม่ได้ดูแค่ราคาถูก เช็กส่วนผสม + รีวิวจริงแล้วทุกตัว\n\nราคาจาก Konvy วันที่ 5 พ.ย. 69 ราคาอาจเปลี่ยน\nตัวไหนเคยใช้แล้ว เม้นบอกหน่อย 👇\nอันดับเต็มทุกหมวด ค้นหา bangkokfillers.com\n\n#สกินแคร์ #ของดีบอกต่อ #สกินแคร์ราคาถูก #รีวิวสกินแคร์ #ของถูกและดี #มาส์กหน้า #skincarethailand #lemon8\n',
    '01_acne': 'สิว: 3 ตัวที่คะแนนสูงสุดจาก 518 ตัว 🔍\nคะแนน = ส่วนผสม 45% + รีวิวจริง 45% + ความคุ้มค่า 10%\n\nทั้ง 3 ตัวมี Salicylic Acid (BHA) + Niacinamide\nตัวไหนเหมาะกับผิวเรา เม้นถามได้ 👇\nอันดับเต็ม + ตัวกรองราคา ค้นหา bangkokfillers.com\n\n#สิว #รักษาสิว #สกินแคร์สิว #BHA #Niacinamide #รีวิวสกินแคร์ #skincarethailand #lemon8\n',
    '06_read_inci': 'ชื่อบนขวดเขียนว่า "Vitamin C" แต่ใส่จริงเท่าไหร่? 🤔\nวิธีอ่านฉลากง่าย ๆ ด้วย "เส้น 1%"\n\nเซฟไว้ก่อนช้อปรอบหน้า 📌\n\n#อ่านฉลาก #ส่วนผสมสกินแคร์ #สกินแคร์ #ความรู้สกินแคร์ #skincaretips #skincarethailand #lemon8\n',
    '02_whitening': 'หน้าใส · จุดด่างดำ: 3 ตัวคะแนนสูงสุดจาก 632 ตัว ✨\nส่วนผสมที่เจอบ่อยในท็อป: Tranexamic Acid, Alpha-Arbutin, Niacinamide\n\nอย่าลืมกันแดดทุกวัน ไม่งั้นทาอะไรก็ไม่ช่วย ☀️\nอันดับเต็ม ค้นหา bangkokfillers.com\n\n#หน้าใส #ฝ้า #จุดด่างดำ #เซรั่มหน้าใส #รีวิวสกินแคร์ #skincarethailand #lemon8\n',
    '04_sensitive': 'ผิวแพ้ง่าย: 3 ตัวคะแนนสูงสุด 🌿\nทุกตัวในอันดับนี้ไม่มีน้ำหอม และไม่มีสารที่มักระคายเคือง (กรด, เรตินอล, แอลกอฮอล์)\n\n#ผิวแพ้ง่าย #ผิวบอบบาง #ไม่มีน้ำหอม #Ceramide #ใบบัวบก #รีวิวสกินแคร์ #skincarethailand #lemon8\n',
    '03_antiaging': 'ริ้วรอย · ชะลอวัย: 3 ตัวคะแนนสูงสุด + เรตินอลอันดับ 1 ⏳\nอันดับนี้ตัดตัวที่ชื่อเขียนว่าเรตินอลแต่ใส่นิดเดียวออกแล้ว\n\nเริ่มเรตินอลครั้งแรก: ทากลางคืน สัปดาห์ละ 2–3 ครั้ง + กันแดดตอนเช้า\n\n#ชะลอวัย #ริ้วรอย #เรตินอล #retinol #antiaging #รีวิวสกินแคร์ #skincarethailand #lemon8\n',
}


SETS: dict[str, list[tuple[str, str]]] = {}


def concern_set(concern: str, bonus: "tuple[dict, str, str] | None" = None) -> list[tuple[str, str]]:
    label, path = CONCERN_TH[concern]
    items = top_n(concern, 3)
    n_pool = len(R[concern])
    slides = [(cover(
        f"จัดอันดับจาก {n_pool:,} ตัวที่ขายในไทย",
        f'<em>{E(label)}</em><br>3 ตัวที่คะแนน<br>สูงสุด',
        "ไม่ได้ดูแค่ชื่อบนขวด<br>เช็กส่วนผสมจริง + รีวิวจริง + ราคาต่อปริมาณ",
        ["ส่วนผสม 45%", "รีวิวจริง 45%", "ความคุ้มค่า 10%"]), "")]
    for i, p in enumerate(items, 1):
        slides.append((product_slide(p, concern, f"#{i}"), ""))
    if bonus:
        bp, blabel, bnote = bonus
        slides.append((product_slide(bp, concern, blabel, bnote), ""))
    slides.append((cta_slide(f"/{path}", f"อันดับเต็มทั้ง {n_pool:,} ตัว พร้อมตัวกรอง<br>ราคา · ไม่มีน้ำหอม · ส่วนผสม"), "cta"))
    return slides


def budget_set() -> list[tuple[str, str]]:
    picks = []
    seen = set()
    for c in ["whitening", "acne", "sensitive", "antiaging"]:
        n = 0
        for e in R[c]:
            p = P[e["product_id"]]
            if p["price_thb"] <= 100 and p["variant_key"] not in seen:
                seen.add(p["variant_key"])
                picks.append((p, c))
                n += 1
            if n == (2 if c == "whitening" else 1):
                break
    slides = [(cover("งบไม่เกิน ฿100",
                     'ของดีราคา<br><em>หลักสิบ</em><br>คะแนนสูงจริง',
                     f"{len(picks)} ตัวที่ราคาไม่ถึงร้อย<br>แต่ส่วนผสมและรีวิวติดอันดับต้น ๆ",
                     [CONCERN_TH[c][0] for _, c in picks]), "")]
    for p, c in picks:
        rank = next(i for i, e in enumerate(R[c], 1) if e["product_id"] == p["product_id"])
        slides.append((product_slide(p, c, fmt_price(p["price_thb"]),
                                     f"อันดับ {rank} จาก {len(R[c]):,} ตัวในหมวด{CONCERN_TH[c][0]}"), ""))
    slides.append((cta_slide("/budget", "ดูของดีงบน้อยทุกหมวด<br>เรียงตามคะแนน"), "cta"))
    return slides


def inci_set() -> list[tuple[str, str]]:
    return [
        (cover("อ่านฉลากเป็น ไม่โดนหลอก",
               'ชื่อบนขวด<br>≠ <em>ของที่อยู่<br>ในขวด</em>',
               "เขียนตัวใหญ่ว่า “Vitamin C” “Retinol”<br>แต่ใส่จริงเท่าไหร่? ดูจาก “เส้น 1%”"), ""),
        ("""<div class="kicker">กฎข้อที่ 1</div><h2 style="margin-top:20px">ส่วนผสมเรียงจาก<br>มากไปน้อย</h2>
<div class="lead">ตามกฎเครื่องสำอางอาเซียน ส่วนผสมต้องเรียงตามปริมาณ<br><br>
<b>แต่</b> ตัวที่มีน้อยกว่า 1% จะเรียงลำดับแบบไหนก็ได้</div><div class="grow"></div>""", ""),
        ("""<div class="kicker">กฎข้อที่ 2</div><h2 style="margin-top:20px">หา “เส้น 1%”<br>จากสารกันเสีย</h2>
<div class="lead">สารพวกนี้แทบไม่เคยใส่เกิน 1%<br>เจอตัวแรกเมื่อไหร่ = ถึงเส้นแล้ว</div>
<div style="margin-top:40px"><span class="chip">Phenoxyethanol</span><span class="chip">Ethylhexylglycerin</span>
<span class="chip">Disodium EDTA</span><span class="chip">Xanthan Gum</span><span class="chip">Carbomer</span>
<span class="chip">Fragrance / Parfum</span></div><div class="grow"></div>""", ""),
        ("""<div class="kicker">ตัวอย่าง</div><h2 style="margin-top:20px">ขายว่ามีวิตามินซี…</h2>
<div class="inci">Water, Glycerin, <span class="ok">Niacinamide</span>, Butylene Glycol,
<span class="line">Phenoxyethanol</span>, Ethylhexylglycerin, Fragrance,
<span class="low">Ascorbic Acid</span></div>
<div class="lead" style="font-size:32px"><span style="color:#1F7A4D;font-weight:700">Niacinamide</span> อยู่ก่อนเส้น = ใส่จริงจัง<br>
<span style="color:#9C8F8A;font-weight:700">Ascorbic Acid (วิตามินซี)</span> อยู่หลังเส้น = น้อยกว่า 1%</div>
<div class="note" style="font-size:26px">*ตัวอย่างสมมุติเพื่ออธิบาย ไม่ใช่สินค้าจริง</div><div class="grow"></div>""", ""),
        ("""<div class="kicker">ข้อยกเว้น</div><h2 style="margin-top:20px">บางตัวน้อยกว่า 1%<br>ก็ได้ผล</h2>
<div class="lead">ตัวพวกนี้ใช้ปริมาณน้อยอยู่แล้ว<br>อยู่หลังเส้นไม่ได้แปลว่าไม่ได้ผล</div>
<div style="margin-top:40px"><span class="chip">Retinol</span><span class="chip">Retinal</span><span class="chip">Adenosine</span>
<span class="chip">Salicylic Acid</span><span class="chip">Hyaluronic Acid</span><span class="chip">Peptides</span>
<span class="chip">Ceramide NP</span><span class="chip">Madecassoside</span></div><div class="grow"></div>""", ""),
        (cta_slide("/methodology", f"เราเช็กเส้น 1% ให้ทุกตัว<br>กว่า {len(P) // 100 * 100:,} รายการ แล้วให้คะแนนตามนั้น"), "cta"),
    ]


def build_sets() -> dict[str, list[tuple[str, str]]]:
    retinol_top = None
    for e in R["antiaging"]:
        p = P[e["product_id"]]
        if "retinol" in (p.get("ingredient_filters") or []):
            retinol_top = p
            break
    return {
        "01_acne": concern_set("acne"),
        "02_whitening": concern_set("whitening"),
        "03_antiaging": concern_set("antiaging", (retinol_top, "เรตินอล #1", "อยากได้เรตินอลจริง ๆ? ตัวนี้คะแนนสูงสุดในกลุ่มที่มีเรตินอยด์จริง")) if retinol_top else concern_set("antiaging"),
        "04_sensitive": concern_set("sensitive"),
        "05_budget": budget_set(),
        "06_read_inci": inci_set(),
    }


def main(only: "list[str] | None" = None) -> None:
    sets = build_sets()
    with sync_playwright() as pw:
        browser = pw.chromium.launch()
        pg = browser.new_page(viewport={"width": 1080, "height": 1350}, device_scale_factor=1)
        for name, slides in sets.items():
            if only and name not in only:
                continue
            d = OUT / name
            d.mkdir(parents=True, exist_ok=True)
            for old in d.glob("*.png"):
                old.unlink()
            for i, (body, cls) in enumerate(slides, 1):
                pg.set_content(page(body, i, len(slides), cls), wait_until="networkidle")
                pg.evaluate("document.fonts.ready")
                pg.screenshot(path=str(d / f"{i:02d}.png"))
            if name in CAPTIONS:
                (d / "caption.txt").write_text(CAPTIONS[name], encoding="utf-8")
            print(name, len(slides), "slides ->", d)
        # profile photo: square, safe inside the circular crop
        pg.set_viewport_size({"width": 1080, "height": 1080})
        pg.set_content(f"""<!doctype html><html><head><meta charset="utf-8"><style>{CSS}
html,body{{width:1080px;height:1080px;padding:0}}
body{{background:#B4416A;color:#FBF6F1;align-items:center;justify-content:center;text-align:center}}
.m{{font-size:360px;font-weight:800;line-height:1;letter-spacing:-12px}}
.s{{font-size:64px;font-weight:600;margin-top:24px;color:#F8DCE7}}</style></head>
<body><div class="m">BF</div><div class="s">เช็กส่วนผสม</div></body></html>""", wait_until="networkidle")
        pg.evaluate("document.fonts.ready")
        pg.screenshot(path=str(OUT / "profile_photo.png"))
        browser.close()


if __name__ == "__main__":
    main(sys.argv[1:] or None)
