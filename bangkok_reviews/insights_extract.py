"""Apify 원본 리뷰에서 "누가 · 얼마 · 얼마나 기다려 · 어디서 점수를 잃나"를 뽑는다.

우리 리뷰 CSV 는 번역된 텍스트만 저장해서(apify_import.py 가 textTranslated 를
우선한다) 원래 언어, 정확한 작성일, 리뷰어가 신고한 1인당 지출 / 대기 / 식사
시간대 / 소음 / 주차 같은 속성이 전부 버려졌다. 원본 JSON 에만 남아 있다.

이걸 식당별로 집계하면 구글 패널에도, 구글 리뷰를 그대로 옮기는 다른 사이트에도
없는 내용이 된다. 원자료는 같지만 집계 결과는 우리만 갖는다.

규칙: 표본이 작으면 말하지 않는다. 각 항목은 n 을 같이 저장하고, 화면은 최소
표본 이상일 때만 보여준다(판정 레이어의 MIN_TREND_BUCKET 과 같은 사고방식).
별점만 남긴 리뷰는 언어를 알 수 없으므로 언어 집계에서 빠지고, 그 사실을
text_n 으로 드러낸다.
"""
from __future__ import annotations

import importlib.util
import json
import re
import statistics
import sys
from collections import Counter, defaultdict
from pathlib import Path

HERE = Path(__file__).parent
DL = Path("C:/Users/yn/Downloads")
SOURCES = [
    DL / "apify_merged_test20.json",
    DL / "apify_batch1_merged.json",
    DL / "apify_b23_merged.json",
]
OUT = HERE.parent / "web-restaurants" / "data" / "insights.json"

_spec = importlib.util.spec_from_file_location("apify_import", HERE / "apify_import.py")
ai = importlib.util.module_from_spec(_spec)
_spec.loader.exec_module(ai)


def iter_json_array(path: Path, chunk: int = 1 << 24):
    """통째로 읽으면 450MB 파일이 RAM 3GB 를 먹는다. 객체 단위로 스트리밍한다."""
    dec = json.JSONDecoder()
    with open(path, "r", encoding="utf-8") as f:
        buf = f.read(chunk)
        i = buf.index("[") + 1
        while True:
            while True:
                while i < len(buf) and buf[i] in " \n\r\t,":
                    i += 1
                if i < len(buf):
                    break
                more = f.read(chunk)
                if not more:
                    return
                buf, i = buf[i:] + more, 0
            if buf[i] == "]":
                return
            try:
                obj, j = dec.raw_decode(buf, i)
            except json.JSONDecodeError:
                more = f.read(chunk)
                if not more:
                    return
                buf, i = buf[i:] + more, 0
                continue
            yield obj
            i = j


NUM = re.compile(r"\d[\d,]*")


def spend_band(s: str):
    """'฿200–400' -> (200, 400). '฿1,000+' -> (1000, None). 못 읽으면 None."""
    if not s:
        return None
    nums = [int(x.replace(",", "")) for x in NUM.findall(s)]
    if not nums:
        return None
    if "+" in s and len(nums) == 1:
        return (nums[0], None)
    if len(nums) >= 2:
        return (nums[0], nums[1])
    return None


class Acc:
    def __init__(self):
        self.ids = set()
        self.n = 0
        self.text_n = 0
        self.th, self.foreign = [], []
        self.langs = Counter()
        self.food, self.service, self.atmos = [], [], []
        self.fs = []   # 같은 리뷰 안의 (음식 - 서비스). 짝지은 비교라 평균 둘을 따로 비교하는 것보다 검정력이 높다.
        self.spend, self.wait, self.meal = Counter(), Counter(), Counter()
        self.group, self.noise = Counter(), Counter()
        self.parking, self.seat = Counter(), Counter()
        self.owner_n = self.low_n = self.low_owner = 0
        self.dates = []


def mean(xs):
    return round(sum(xs) / len(xs), 2) if xs else None


def sd(xs):
    """표본 표준편차. 두 집단 평균이 정말 다른지(Welch)를 화면이 판단하는 데 쓴다.

    양쪽 8건씩일 때 별점 SD(~1.0) 때문에 평균 차이의 오차가 ±0.5 다. 격차 0.7 은
    우연일 수 있다 — 실존 식당에 "외국인과 태국인이 갈린다"고 쓰려면 검정을 통과해야 한다.
    """
    return round(statistics.stdev(xs), 2) if len(xs) >= 2 else None


def top(ctr: Counter, min_n: int):
    total = sum(ctr.values())
    if not ctr or total < min_n:
        return None
    k, c = ctr.most_common(1)[0]
    return {"v": k, "n": c, "of": total}


def main() -> int:
    pmap = ai.build_place_map(HERE.parent / "web-restaurants" / "data" / "master_db.json")
    acc = defaultdict(Acc)
    seen_total = skipped_dup = unmapped = 0

    for src in SOURCES:
        if not src.exists():
            print(f"  없음 건너뜀: {src.name}", flush=True)
            continue
        n_src = 0
        for r in iter_json_array(src):
            seen_total += 1
            n_src += 1
            pid, _ = ai.our_place_id(r, pmap)
            if not pid:
                unmapped += 1
                continue
            a = acc[pid]
            rid = r.get("reviewId")
            if rid in a.ids:
                skipped_dup += 1
                continue
            a.ids.add(rid)
            a.n += 1

            rating = r.get("rating")
            lang = (r.get("originalLanguage") or r.get("language") or "").lower()
            has_text = bool((r.get("text") or r.get("textTranslated") or "").strip())
            if has_text and lang and isinstance(rating, (int, float)) and rating:
                a.text_n += 1
                a.langs[lang] += 1
                (a.th if lang == "th" else a.foreign).append(rating)

            d = r.get("details") or {}
            for key, bucket in (("food", a.food), ("service", a.service), ("atmosphere", a.atmos)):
                v = d.get(key)
                if isinstance(v, (int, float)) and v:
                    bucket.append(v)
            fv, sv = d.get("food"), d.get("service")
            if isinstance(fv, (int, float)) and fv and isinstance(sv, (int, float)) and sv:
                a.fs.append(fv - sv)
            band = spend_band(d.get("pricePerPerson") or "")
            if band:
                a.spend[band] += 1
            for key, ctr in (("waitTime", a.wait), ("mealType", a.meal), ("groupSize", a.group),
                             ("noiseLevel", a.noise), ("seatingType", a.seat)):
                v = d.get(key)
                if isinstance(v, str) and v.strip():
                    ctr[v.strip()] += 1
            po = d.get("parkingOptions")
            if isinstance(po, list):
                for x in po:
                    if isinstance(x, str) and x.strip():
                        a.parking[x.strip()] += 1
            elif isinstance(po, str) and po.strip():
                a.parking[po.strip()] += 1

            if r.get("ownerResponse"):
                a.owner_n += 1
            if isinstance(rating, (int, float)) and rating and rating <= 3:
                a.low_n += 1
                if r.get("ownerResponse"):
                    a.low_owner += 1
            pa = (r.get("publishedAt") or "")[:10]
            if pa:
                a.dates.append(pa)
        print(f"  {src.name}: {n_src:,}건 읽음 · 누적 식당 {len(acc):,}", flush=True)

    out = {}
    for pid, a in acc.items():
        if a.n < 15:
            continue
        rec = {"n": a.n, "text_n": a.text_n}
        if a.dates:
            rec["from"], rec["to"] = min(a.dates)[:4], max(a.dates)[:4]
        if a.text_n:
            foreign_langs = Counter({k: v for k, v in a.langs.items() if k != "th"})
            rec["lang"] = {
                "th_n": len(a.th), "th_avg": mean(a.th), "th_sd": sd(a.th),
                "foreign_n": len(a.foreign), "foreign_avg": mean(a.foreign), "foreign_sd": sd(a.foreign),
                "top_foreign": [k for k, _ in foreign_langs.most_common(3)],
            }
        sub = {}
        for key, xs in (("food", a.food), ("service", a.service), ("atmosphere", a.atmos)):
            if len(xs) >= 10:
                sub[key] = {"avg": mean(xs), "n": len(xs)}
        if sub:
            rec["sub"] = sub
        if len(a.fs) >= 15:
            rec["fs"] = {"n": len(a.fs), "d": mean(a.fs), "sd": sd(a.fs)}
        if sum(a.spend.values()) >= 5:
            # 최빈 구간 하나만 저장하면 11명 중 2명이 고른 구간이 "일반적 지출"로
            # 보인다(시험에서 실제로 나왔다: 최빈 ฿200–300 은 2/11, 중앙값은 350).
            # 상위 3개 구간과 중앙값을 같이 저장해 화면이 합의 여부를 판단하게 한다.
            total = sum(a.spend.values())
            mids = [(l + h) / 2 for (l, h), cnt in a.spend.items() if h for _ in range(cnt)]
            rec["spend"] = {
                "of": total,
                "bands": [[lo, hi, c] for (lo, hi), c in a.spend.most_common(3)],
                "mid": round(statistics.median(mids)) if mids else None,
            }
        for key, ctr, mn in (("wait", a.wait, 5), ("meal", a.meal, 8), ("group", a.group, 8),
                             ("noise", a.noise, 5), ("parking", a.parking, 5), ("seat", a.seat, 5)):
            t = top(ctr, mn)
            if t:
                rec[key] = t
        if a.owner_n or a.low_n:
            rec["owner"] = {"replied": a.owner_n, "of": a.n,
                            "low_n": a.low_n, "low_replied": a.low_owner}
        out[pid] = rec

    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(json.dumps(out, ensure_ascii=False, separators=(",", ":")), encoding="utf-8")
    print(f"\n읽은 리뷰 {seen_total:,} · 중복 {skipped_dup:,} · 매핑실패 {unmapped:,}")
    print(f"식당 {len(out):,}곳 → {OUT} ({OUT.stat().st_size / 1024:.0f} KB)")
    for k in ("lang", "sub", "spend", "wait", "meal", "group", "noise", "parking", "owner"):
        print(f"  {k:8} {sum(1 for v in out.values() if k in v):>5}곳")
    return 0


if __name__ == "__main__":
    sys.exit(main())
