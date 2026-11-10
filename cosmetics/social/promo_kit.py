"""Promotion kit for /th/review-trust: Pantip, Facebook group and press-pitch drafts.

    PYTHONPATH=. python cosmetics/social/promo_kit.py

Numbers come from trust_cards.numbers() (same rules as the page), so the copy
never disagrees with what the visitor lands on. Output:
cosmetics/social/out/<date>/promo_review_trust.md

Rules baked into the drafts, because each one has burned a site before:
 - say who we are in the first line (undisclosed links get Pantip posts removed);
 - never call a review, brand or seller fake - we hold stars and ingredient
   lists, not review text;
 - do not claim the ranking is unaffected by advertisers unless that has been
   checked (the site has /sponsored slots).
"""
from __future__ import annotations

from cosmetics.social import make_cards as mc
from cosmetics.social import trust_cards as tc
from cosmetics.social.daily import FDA_MATCHED

PAGE = tc.PAGE


def kit() -> str:
    n = tc.numbers()
    fda = FDA_MATCHED()
    return f"""# รีวิว 5 ดาวเชื่อได้ไหม — ชุดโปรโมต ({mc.OUT.name})

หน้าปลายทาง: {PAGE}
ตัวเลขทั้งหมดนับจากฐานข้อมูล (ดาวจาก Konvy เก็บเมื่อ {n['when']}) — ถ้าคนถาม ให้บอกวันที่นี้เสมอ

## ลำดับที่แนะนำ
1. **วันนี้–พรุ่งนี้:** TikTok/Lemon8/IG ชุดการ์ด "รีวิว 5 ดาวเชื่อได้แค่ไหน" (ส่งทางเทเลแกรมแล้ว)
2. **วันที่ 2–3:** Pantip (โต๊ะเครื่องแป้ง) ใช้ข้อ A — *ถ้าบัญชี Pantip ยังใหม่ ให้ตอบกระทู้คนอื่นก่อน 2–3 สัปดาห์ แล้วค่อยโพสต์*
3. **วันที่ 3–4:** กลุ่มเฟซบุ๊ก ใช้ข้อ B (กลุ่มละวัน ห้ามโพสต์ซ้ำหลายกลุ่มวันเดียวกัน)
4. **สัปดาห์นี้:** ส่งข้อ C ให้สื่อ/เพจที่เขียนเรื่องผู้บริโภค-ความงาม 5–10 แห่ง

---

## A) Pantip — ห้องโต๊ะเครื่องแป้ง

**หัวข้อ:** รีวิว 5 ดาวเชื่อได้ไหม? ลองนับจากสกินแคร์ {n['rated']} ตัว พบ {n['pct']}% ได้ 4.8 ดาวขึ้นไป

```
เปิดเผยก่อนนะคะ: เราเป็นคนทำเว็บจัดอันดับสกินแคร์จากส่วนผสม (bangkokfillers.com)

เห็นข่าวองค์กรผู้บริโภคเตือนเรื่องรีวิวปลอมบนแพลตฟอร์ม เลยลองนับจากฐานข้อมูลของเราเองค่ะ
สกินแคร์ที่ขายในไทยและมีรีวิว {tc.MIN_REVIEWS} รายการขึ้นไป {n['rated']} ตัว
→ {n['high']} ตัว ({n['pct']}%) ได้ {tc.HIGH_STAR} ดาวขึ้นไป
→ ต่ำกว่า 4.5 ดาว: {n['below45']} ตัว
(ดาวเฉลี่ยจาก Konvy เก็บเมื่อ {n['when']} แหล่งเดียว)

แปลว่าเกือบทุกตัวดาวเท่ากัน ใช้ดาวอย่างเดียวเลือกของไม่ได้ค่ะ

อีกอย่างที่เจอ: สินค้าที่ได้ {tc.HIGH_STAR}+ ดาวและมีรีวิว {tc.MANY_REVIEWS}+ รายการมี {n['hi50']} ตัว
- {n['no_list']} ตัวไม่มีรายการส่วนผสมในข้อมูลเรา จึงตรวจไม่ได้ว่าดาวสอดคล้องกับส่วนผสมไหม
- {n['with_list']} ตัวมีรายการ ในนี้ {n['no_active']} ตัวไม่พบสารออกฤทธิ์เด่นต่อปัญหาผิวใดเลย
  (ไม่ใช่ว่าโกงนะคะ หลายตัวเป็นสำลี/น้ำเช็ดเครื่องสำอางที่ไม่ได้ขายด้วยสารออกฤทธิ์อยู่แล้ว)

สิ่งที่เรายังทำไม่ได้: อ่านรีวิว 1–3 ดาว, จับรีวิวที่พุ่งช่วงสั้น ๆ, จับรีวิวที่ก๊อปกัน
(เรามีแค่ดาวเฉลี่ยกับจำนวนรีวิว ไม่มีเนื้อหารีวิว) — รายละเอียดทั้งหมดในหน้านี้ค่ะ
{PAGE}

ทุกคนมีวิธีเช็กรีวิวก่อนซื้อยังไงบ้างคะ?
```

> ⚠️ ห้ามใส่คำว่า "ไม่รับเงินจากแบรนด์" หรือ "ไม่มีโฆษณา" จนกว่าจะตรวจแล้วว่าจริง (เว็บมีช่อง /sponsored)

---

## B) กลุ่มเฟซบุ๊ก

ใช้การ์ด 3–4 ใบเป็นรูปในโพสต์ ใส่ลิงก์ใน **คอมเมนต์** (หลายกลุ่มห้ามลิงก์ในโพสต์)

**โพสต์**
```
สกินแคร์ที่ได้ 4.8 ดาวขึ้นไปมีเยอะมาก… เท่าไหร่เหรอ? 🤔
เราลองนับจากสกินแคร์ {n['rated']} ตัวที่มีรีวิว {tc.MIN_REVIEWS}+ รายการ: {n['pct']}% ได้ {tc.HIGH_STAR}+ ดาว
เกือบทุกตัวดาวเท่ากัน ดาวอย่างเดียวเลือกของไม่ได้ค่ะ
ทุกคนดูอะไรก่อนซื้อกันบ้าง? 👇
```
**คอมเมนต์แรก**
```
เราเป็นคนทำเว็บนี้นะคะ เปิดเผยก่อน — ตัวเลขทั้งหมดกับสิ่งที่เรายังเช็กไม่ได้อยู่ในหน้านี้ {PAGE}
```

---

## C) ส่งสื่อ / เพจผู้บริโภค

**หัวข้ออีเมล:** ข้อมูล: สกินแคร์ในไทย {n['pct']}% ได้ {tc.HIGH_STAR} ดาวขึ้นไป — ดาวรีวิวอย่างเดียวแยกสินค้าไม่ออก

```
สวัสดีค่ะ/ครับ

ตามที่ Post Today รายงานคำเตือนเรื่องรีวิวปลอม เราเป็นเว็บจัดอันดับสกินแคร์จากส่วนผสม (bangkokfillers.com)
และนับข้อมูลจากฐานข้อมูลสินค้าของเราเอง:

- สกินแคร์ {n['rated']} ตัวที่มีรีวิว {tc.MIN_REVIEWS}+ รายการ: {n['high']} ตัว ({n['pct']}%) ได้ {tc.HIGH_STAR} ดาวขึ้นไป ต่ำกว่า 4.5 ดาว {n['below45']} ตัว
- จากสินค้า {n['hi50']} ตัวที่ได้ {tc.HIGH_STAR}+ ดาวและมีรีวิว {tc.MANY_REVIEWS}+ รายการ มี {n['no_list']} ตัวที่เราไม่มีรายการส่วนผสมให้ตรวจ
- เลขจดแจ้ง อย. ที่เราจับคู่กับสินค้าได้: {fda:,} รายการ

ข้อจำกัด: ดาวเฉลี่ยมาจาก Konvy แหล่งเดียว เก็บเมื่อ {n['when']} เราไม่มีเนื้อหารีวิว จึงไม่ได้ระบุว่ารีวิวใดปลอม
วิธีนับและข้อจำกัดทั้งหมด: {PAGE}

ยินดีส่งไฟล์ข้อมูลให้ตรวจสอบค่ะ
```
"""


def main() -> None:
    out = mc.OUT / "promo_review_trust.md"
    out.parent.mkdir(parents=True, exist_ok=True)
    out.write_text(kit(), encoding="utf-8")
    print(out)


if __name__ == "__main__":
    main()
