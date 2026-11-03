"""우리가 이미 긁어 둔 리뷰 메타 CSV 에서 식당 프로필(insights)을 만든다.

insights_extract.py 는 원본 Apify 데이터셋이 있는 식당(약 4,100곳)만 채운다. 그런데
스크래퍼가 식당마다 *_meta.csv 에 음식/서비스/분위기 점수, 1인당 지출, 대기시간,
식사 종류, 인원수를 이미 저장해 왔다(영어 UI 라벨이라 그대로 읽힌다). 이 파일은 그
데이터로 같은 모양의 레코드를 만든다.

못 만드는 것 — 지어내지 않는다:
  lang   리뷰어 원래 언어. CSV 는 번역된 본문이라 알 수 없다. 레코드에 넣지 않는다.
  owner  사장님 답글. CSV 에 없다.
  noise / parking / seat  메타 CSV 에 없다.

Apify 에서 이미 프로필이 생긴 식당은 건드리지 않는다(언어까지 있는 쪽이 더 풍부하다).
출력은 별도 파일 data/insights_csv.json — insights_extract.py 가 insights.json 을 다시
쓸 때 지워지지 않도록 분리했고, build_master_db.py 가 Apify 쪽을 우선해 합친다.
"""
from __future__ import annotations

import csv
import json
import statistics
import sys
from collections import Counter
from pathlib import Path

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from insights_extract import spend_band, mean, sd, top  # noqa: E402

REVIEWS = HERE / "output" / "reviews"
APIFY = HERE.parent / "web-restaurants" / "data" / "insights.json"
OUT = HERE.parent / "web-restaurants" / "data" / "insights_csv.json"

MIN_REVIEWS = 15


def num(s: str):
    s = (s or "").strip()
    return int(s) if s.isdigit() and 1 <= int(s) <= 5 else None


def main() -> int:
    have = set(json.loads(APIFY.read_text(encoding="utf-8"))) if APIFY.exists() else set()
    out: dict[str, dict] = {}
    files = sorted(REVIEWS.glob("*_meta.csv"))
    skipped_have = thin = 0
    for mp in files:
        pid = mp.name[: -len("_meta.csv")].replace("_", ":", 1)
        if pid in have:
            skipped_have += 1
            continue
        rp = mp.with_name(mp.name.replace("_meta.csv", "_reviews.csv"))
        try:
            with open(rp, newline="", encoding="utf-8-sig", errors="replace") as f:
                n = sum(1 for _ in csv.DictReader(f))
            with open(mp, newline="", encoding="utf-8-sig", errors="replace") as f:
                rows = list(csv.DictReader(f))
        except OSError:
            continue
        if n < MIN_REVIEWS:
            thin += 1
            continue

        food, service, atmos, fs = [], [], [], []
        spend, wait, meal, group = Counter(), Counter(), Counter(), Counter()
        for r in rows:
            fv, sv, av = num(r.get("food_rating")), num(r.get("service_rating")), num(r.get("atmosphere_rating"))
            if fv: food.append(fv)
            if sv: service.append(sv)
            if av: atmos.append(av)
            if fv and sv: fs.append(fv - sv)
            band = spend_band(r.get("price_per_person") or "")
            if band: spend[band] += 1
            for key, ctr in (("wait_time", wait), ("meal_type", meal), ("group_size", group)):
                v = (r.get(key) or "").strip()
                if v: ctr[v] += 1

        rec: dict = {"n": n, "text_n": 0}
        sub = {}
        for key, xs in (("food", food), ("service", service), ("atmosphere", atmos)):
            if len(xs) >= 10:
                sub[key] = {"avg": mean(xs), "n": len(xs)}
        if sub:
            rec["sub"] = sub
        if len(fs) >= 15:
            rec["fs"] = {"n": len(fs), "d": mean(fs), "sd": sd(fs)}
        if sum(spend.values()) >= 5:
            total = sum(spend.values())
            mids = [(l + h) / 2 for (l, h), c in spend.items() if h for _ in range(c)]
            rec["spend"] = {
                "of": total,
                "bands": [[lo, hi, c] for (lo, hi), c in spend.most_common(3)],
                "mid": round(statistics.median(mids)) if mids else None,
            }
        for key, ctr, mn in (("wait", wait, 5), ("meal", meal, 8), ("group", group, 8)):
            t = top(ctr, mn)
            if t:
                rec[key] = t
        if len(rec) > 2:          # n/text_n 말고 뭐라도 있을 때만
            out[pid] = rec

    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"메타 CSV {len(files):,}개 · Apify 프로필 있어 건너뜀 {skipped_have:,} · 리뷰 {MIN_REVIEWS}건 미만 {thin:,}")
    print(f"새 프로필 {len(out):,}곳 → {OUT} ({OUT.stat().st_size / 1024:.0f} KB)")
    for k in ("sub", "fs", "spend", "wait", "meal", "group"):
        print(f"  {k:6} {sum(1 for v in out.values() if k in v):>5}곳")
    return 0


if __name__ == "__main__":
    sys.exit(main())
