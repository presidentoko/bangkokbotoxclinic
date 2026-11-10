"""Three card sets from the review-trust report (/th/review-trust).

Every number is counted from master_db.json with the same rules as
cosmetics/web/lib/review-trust.ts, so a card never disagrees with the page it
points to. The sets are only sent once that page answers 200 (see daily.py):
a card that points at a 404 is worse than no card.

Facts only. Nothing here calls a review, a brand or a seller fake — we hold no
review text, only star averages and ingredient lists.
"""
from __future__ import annotations

from collections import Counter

from cosmetics.social import make_cards as mc

PAGE = "https://bangkokfillers.com/th/review-trust"
MIN_REVIEWS, MANY_REVIEWS, HIGH_STAR, NO_ACTIVE_BELOW = 20, 50, 4.8, 40


def _ranked() -> list[dict]:
    ids = {e["product_id"] for c in mc.R for e in mc.R[c]}
    return [mc.P[i] for i in ids]


def _has_list(p: dict) -> bool:
    if p.get("ingredient_analysis"):
        return True
    ing = p.get("ingredients")
    return bool(ing) if isinstance(ing, list) else bool(ing and str(ing).strip())


def numbers() -> dict:
    ranked = _ranked()
    rated = [p for p in ranked if (p.get("konvy_review_count") or 0) >= MIN_REVIEWS]
    high = [p for p in rated if p["konvy_rating"] >= HIGH_STAR]
    hi50 = [p for p in ranked if (p.get("konvy_review_count") or 0) >= MANY_REVIEWS
            and p["konvy_rating"] >= HIGH_STAR]
    with_list = [p for p in hi50 if _has_list(p)]
    no_active = [p for p in with_list if max((p.get("ingredient_score") or {0: 0}).values()) < NO_ACTIVE_BELOW]
    dates = Counter(str(p.get("fetched_at") or "")[:10] for p in rated)
    main = dates.most_common(1)[0][0] if dates else ""
    y, m, d = (int(x) for x in main.split("-")) if main else (0, 1, 1)
    return {
        "rated": len(rated), "high": len(high),
        "pct": round(100 * len(high) / len(rated)) if rated else 0,
        "below45": sum(1 for p in rated if p["konvy_rating"] < 4.5),
        "hi50": len(hi50), "no_list": len(hi50) - len(with_list),
        "with_list": len(with_list), "no_active": len(no_active),
        "when": f"{d} {mc.TH_MONTHS[m - 1]} {str(y + 543)[-2:]}" if main else "",
    }


def _stat(kicker: str, big: str, lead: str) -> str:
    return (f'<div class="kicker">{mc.E(kicker)}</div>'
            f'<div class="rank" style="font-size:230px;margin-top:70px">{mc.E(big)}</div>'
            f'<div class="lead" style="font-size:44px;color:#2A2220">{lead}</div><div class="grow"></div>')


def _text(kicker: str, title: str, lead: str) -> str:
    return (f'<div class="kicker">{mc.E(kicker)}</div><h2 style="margin-top:20px;font-size:72px">{title}</h2>'
            f'<div class="lead">{lead}</div><div class="grow"></div>')


def _cta(lead: str) -> str:
    return mc.cta_slide("/review-trust", lead)


def stars_92():
    n = numbers()
    src = f"ดาวเฉลี่ยจาก Konvy เก็บเมื่อ {n['when']} · นับจากสกินแคร์ที่อยู่ในอันดับของเรา"
    slides = [
        (mc.cover("ตัวเลขจากฐานข้อมูลของเราเอง", 'รีวิว <em>5 ดาว</em><br>เชื่อได้<br>แค่ไหน?',
                  "เรานับดาวของสกินแคร์ที่ขายในไทย<br>แล้วเจอสิ่งที่ดาวบอกไม่ได้"), ""),
        (_stat(f"สินค้าที่มีรีวิว {MIN_REVIEWS} รายการขึ้นไป", f"{n['pct']}%",
               f"ได้ {HIGH_STAR} ดาวขึ้นไป<br>({n['high']} จาก {n['rated']} ตัว)")
         + f'<div class="note" style="margin-bottom:20px">{mc.E(src)}</div>', ""),
        (_stat("ที่ต่ำกว่า 4.5 ดาว", str(n["below45"]), "แทบไม่มีตัวไหนได้ดาวต่ำ<br>เมื่อเกือบทุกตัวเท่ากัน ดาวก็ใช้เลือกไม่ได้")
         + f'<div class="note" style="margin-bottom:20px">{mc.E(src)}</div>', ""),
        (_text("เราเลยดูอย่างอื่นด้วย", "ส่วนผสม 45%<br>รีวิว 45%<br>ความคุ้มค่า 10%",
               "ไม่เชื่อดาวอย่างเดียว<br>อ่านรายการส่วนผสมจริงของแต่ละตัว"), ""),
        (_cta("ดูตัวเลขและวิธีเช็กรีวิว<br>พร้อมสิ่งที่เรายังทำไม่ได้"), "cta"),
    ]
    cap = (f"รีวิว 5 ดาวเชื่อได้แค่ไหน? 🤔\n"
           f"เรานับดาวของสกินแคร์ที่มีรีวิว {MIN_REVIEWS}+ รายการ พบว่า {n['pct']}% ({n['high']}/{n['rated']}) ได้ {HIGH_STAR} ดาวขึ้นไป\n"
           f"เกือบทุกตัวดาวเท่ากัน ดาวอย่างเดียวจึงใช้เลือกไม่ได้\n\n"
           f"ข้อมูลดาวจาก Konvy เก็บเมื่อ {n['when']}\nวิธีเช็กรีวิวครบ ค้นหา bangkokfillers.com\n\n"
           f"#รีวิวปลอม #เช็กรีวิว #สกินแคร์ #รีวิวสกินแคร์ #ความรู้สกินแคร์ #skincarethailand #lemon8\n")
    return slides, cap, [], "รีวิว 5 ดาวเชื่อได้แค่ไหน (92%)"


def stars_vs_ingredients():
    n = numbers()
    slides = [
        (mc.cover("ดาวสูง ≠ ตรงปัญหาผิว", 'ดาว<em>สูง</em><br>แต่ส่วนผสม<br>ตรงไหม?',
                  f"ดูสินค้า {n['hi50']} ตัวที่ได้ {HIGH_STAR}+ ดาว<br>และมีรีวิว {MANY_REVIEWS}+ รายการ"), ""),
        (_stat("ไม่มีรายการส่วนผสม", str(n["no_list"]),
               f"จาก {n['hi50']} ตัว<br>เราตรวจไม่ได้ว่าดาวสอดคล้องกับส่วนผสมไหม"), ""),
        (_stat("มีรายการส่วนผสม", str(n["with_list"]),
               f"ในนี้ <b>{n['no_active']}</b> ตัวไม่พบสารออกฤทธิ์เด่นต่อปัญหาผิวใดเลย"), ""),
        (_text("แต่ไม่ใช่ว่าโกง", "ดาวไม่ได้มาจาก<br>ส่วนผสม",
               "หลายตัวเป็นสำลี น้ำเช็ดเครื่องสำอาง<br>ที่ไม่ได้ขายด้วยสารออกฤทธิ์อยู่แล้ว<br><br>เราแค่บอกว่าดาวมาจากอย่างอื่น"), ""),
        (_cta("ทุกหน้าสินค้ามีบล็อก<br>“ดาวนี้เชื่อได้แค่ไหน”"), "cta"),
    ]
    cap = (f"ดาวสูง กับ ส่วนผสมที่ตรงปัญหา เป็นคนละเรื่อง ✨\n"
           f"สินค้า {n['hi50']} ตัวได้ {HIGH_STAR}+ ดาว: {n['no_list']} ตัวไม่มีรายการส่วนผสมให้ตรวจ, "
           f"{n['with_list']} ตัวมีรายการ ในนี้ {n['no_active']} ตัวไม่พบสารออกฤทธิ์เด่น\n"
           f"(ไม่ใช่ข้อบ่งชี้ว่าโกงรีวิว หลายตัวเป็นสำลี/น้ำเช็ดเครื่องสำอาง)\n\n"
           f"ค้นหา bangkokfillers.com\n\n#อ่านฉลาก #ส่วนผสมสกินแคร์ #สกินแคร์ #รีวิวสกินแคร์ #skincarethailand #lemon8\n")
    return slides, cap, [], "ดาวสูง vs ส่วนผสม"


def price_check():
    from cosmetics.social.daily import FDA_MATCHED  # lazy: avoid a cycle at import
    n = FDA_MATCHED()
    slides = [
        (mc.cover("ก่อนกดซื้อ", 'ราคาถูก<br>ผิดปกติ?<br><em>เช็ก 3 อย่าง</em>',
                  "ของปลอมมักมาพร้อมราคาที่ถูกเกินจริง<br>ลองตรวจก่อนจ่าย"), ""),
        (_text("1", "เลขจดแจ้ง อย.", "ค้นเลขในเว็บ cosmetica.fda.moph.go.th<br>ชื่อสินค้าและบริษัทต้องตรงกับที่ขาย"), ""),
        (_text("2", "ผู้ขาย", "ร้านทางการของแบรนด์ หรือผู้จัดจำหน่ายที่แบรนด์ระบุ<br>ไม่ใช่แค่รีวิว 5 ดาวหน้าร้าน"), ""),
        (_text("3", "ราคาอ้างอิง", "เทียบกับร้านใหญ่ที่เชื่อถือได้<br>ถูกกว่ามากผิดปกติ = หยุดตรวจก่อน"), ""),
        (_cta(f"ในหน้าสินค้ามีเลข อย. ที่เราจับคู่ได้<br>แล้ว {n:,} รายการ"), "cta"),
    ]
    cap = ("ราคาถูกผิดปกติ ตรวจ 3 อย่างก่อนกดซื้อ 🛑\n"
           "1) เลขจดแจ้ง อย. 2) ผู้ขาย 3) เทียบราคากับร้านที่เชื่อถือได้\n"
           f"หน้าสินค้าของเรามีเลข อย. ที่จับคู่ได้ {n:,} รายการ (ไม่มีเลข = เราจับคู่ไม่ได้ ไม่ได้แปลว่าไม่ได้จดแจ้ง)\n\n"
           "ค้นหา bangkokfillers.com\n\n#ของปลอม #เช็กอย #สกินแคร์ #รีวิวสกินแคร์ #skincarethailand #lemon8\n")
    return slides, cap, [], "ราคาถูกผิดปกติ เช็ก 3 อย่าง"


# (state key, builder) — all three point at PAGE and wait for it to be live.
SPECIALS = [("trust_stars92", stars_92), ("trust_stars_vs_ingredients", stars_vs_ingredients),
            ("trust_price_check", price_check)]
