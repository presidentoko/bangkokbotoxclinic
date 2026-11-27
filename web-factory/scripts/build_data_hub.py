"""/data 페이지(인용용 통계)의 숫자를 master_db.json 에서 계산한다.

왜 (2026-11-27): 다른 곳에 없는 우리 데이터 = 구글맵 공급사 × DBD 등기·재무 대조.
이걸 "문장 하나 + 표 + CSV" 로 내놓아야 검색·AI 답변이 출처로 가져갈 수 있다.
숫자를 페이지에 손으로 적으면 리빌드 때마다 어긋나므로 여기서 한 번에 뽑는다.

출력:
    lib/dataHub.json             app/data/page.tsx 가 읽는다
    public/data/*.csv            내려받기용 (CC BY 4.0)

rebuild_master_db.py 가 끝에서 부른다. 단독 실행도 된다:
    python scripts/build_data_hub.py

규칙: 표본 20곳 미만인 묶음은 싣지 않는다. 재무·등기 통계는 이름 완전일치
(match_kind == "exact") 회사만 쓴다 (2026-10-26 오매칭 사고).
"""
from __future__ import annotations

import csv
import io
import json
import statistics as st
from collections import Counter, defaultdict
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
MASTER_DB = WEB / "data" / "master_db.json"
WEBSITE_CHECK = WEB / "data" / "website_check.json"
OUT_JSON = WEB / "lib" / "dataHub.json"
OUT_DIR = WEB / "public" / "data"
MIN_N = 20

CATEGORY_LABELS = {
    "manufacturer": "Manufacturers (general)", "warehouse": "Warehouses", "logistics": "Logistics & 3PL",
    "auto_parts": "Auto parts", "food_mfg": "Food manufacturing", "steel": "Steel & metal",
    "equipment": "Industrial equipment", "plastic": "Plastics", "packaging": "Packaging",
    "electronics": "Electronics", "exporter": "Exporters", "machinery": "Machinery",
    "chemical": "Chemicals", "machining": "Machining", "textile": "Textiles", "rubber": "Rubber",
}
DEAD = {"DNS_FAIL", "HTTP_404", "CONN_FAIL", "PARKED"}


def pct(a: int, b: int) -> float:
    return round(100 * a / b, 1) if b else 0.0


def write_csv(name: str, header: list[str], rows: list[list]) -> None:
    buf = io.StringIO(newline="")
    w = csv.writer(buf, lineterminator="\n")
    w.writerow(header)
    w.writerows(rows)
    (OUT_DIR / name).write_bytes(buf.getvalue().encode("utf-8"))


def main() -> None:
    db = json.loads(MASTER_DB.read_text(encoding="utf-8"))
    S = db["suppliers"]
    N = len(S)
    year = int(db["generated_at"][:4])
    OUT_DIR.mkdir(parents=True, exist_ok=True)

    # ── 1. 지역 집중도 ─────────────────────────────────────────
    prov = Counter(s["city_label"] for s in S if s.get("city_label"))
    top = prov.most_common(10)
    provinces = [{"name": k, "count": v, "share": pct(v, N)} for k, v in top]
    top5_share = pct(sum(v for _, v in top[:5]), N)
    write_csv("suppliers_by_province.csv", ["province", "suppliers", "share_pct"],
              [[k, v, pct(v, N)] for k, v in prov.most_common()])

    # ── 2. 연락 수단 공개율 ────────────────────────────────────
    overall = {
        "phone": pct(sum(1 for s in S if s.get("phone")), N),
        "website": pct(sum(1 for s in S if s.get("website")), N),
        "email": pct(sum(1 for s in S if s.get("email")), N),
        "none": pct(sum(1 for s in S if not (s.get("phone") or s.get("website") or s.get("email"))), N),
    }
    cov: dict[str, list[int]] = defaultdict(lambda: [0, 0, 0, 0])
    for s in S:
        for c in s.get("categories") or []:
            v = cov[c]
            v[0] += 1
            v[1] += bool(s.get("website"))
            v[2] += bool(s.get("phone"))
            v[3] += bool(s.get("email"))
    contact = [
        {"key": c, "label": CATEGORY_LABELS[c], "n": v[0],
         "website": pct(v[1], v[0]), "phone": pct(v[2], v[0]), "email": pct(v[3], v[0])}
        for c, v in sorted(cov.items(), key=lambda x: -x[1][0])
        if c in CATEGORY_LABELS and v[0] >= MIN_N
    ]
    write_csv("contactability_by_category.csv",
              ["category", "suppliers", "website_pct", "phone_pct", "email_pct"],
              [[r["label"], r["n"], r["website"], r["phone"], r["email"]] for r in contact])

    # ── 3. 웹사이트 생존율 ─────────────────────────────────────
    wc = json.loads(WEBSITE_CHECK.read_text(encoding="utf-8"))
    counts = wc["counts"]
    platform = sum(v for k, v in counts.items() if k.startswith("PLATFORM"))
    own = sum(counts.values()) - platform
    dead = sum(v for k, v in counts.items() if k in DEAD)
    ok = counts.get("OK", 0)
    website = {
        "checked_at": wc["checked_at"][:10], "own_sites": own, "ok": ok, "ok_pct": pct(ok, own),
        "dead": dead, "dead_pct": pct(dead, own),
        "error": own - ok - dead, "error_pct": pct(own - ok - dead, own),
        "platform_links": platform,
    }

    # ── 4. 리뷰 언어 ───────────────────────────────────────────
    lang = Counter()
    for s in S:
        for k, v in (s.get("language_breakdown") or {}).items():
            lang[k] += v or 0
    lt = sum(lang.values())
    languages = {"total": lt, **{k: pct(lang.get(k, 0), lt) for k in ("th", "en", "ja", "ko", "other")}}

    # ── 5. 등기 대조 ───────────────────────────────────────────
    ex = [s for s in S if (s.get("dbd") or {}).get("match_kind") == "exact"]
    E = len(ex)
    # 등기상 끝난 회사는 rebuild 가 dbd 를 떼고 registry_closed 로 옮겨 둔다.
    inactive = sum(1 for s in S if (s.get("registry_closed") or {}).get("exact"))
    known = sum(1 for s in ex if s["dbd"].get("status")) + inactive
    fin = lambda s: s["dbd"].get("financials") or {}  # noqa: E731

    cap = defaultdict(list)
    for s in ex:
        if s["dbd"].get("capital_thb") and s.get("city_label"):
            cap[s["city_label"]].append(s["dbd"]["capital_thb"])
    capital = [
        {"name": k, "n": len(v), "median_m": round(st.median(v) / 1e6, 1)}
        for k, v in sorted(cap.items(), key=lambda x: -st.median(x[1])) if len(v) >= MIN_N
    ]
    write_csv("registered_capital_by_province.csv", ["province", "companies", "median_registered_capital_thb_m"],
              [[r["name"], r["n"], r["median_m"]] for r in capital])

    buckets = [("Under 10 years", 0, 10), ("10–19 years", 10, 20), ("20–29 years", 20, 30), ("30 years or more", 30, 999)]
    age = []
    for label, lo, hi in buckets:
        rows = [
            s for s in ex
            if fin(s).get("net_profit") is not None and s["dbd"].get("registered_date")
            and lo <= year - int(s["dbd"]["registered_date"][:4]) < hi
        ]
        if len(rows) >= MIN_N:
            age.append({"label": label, "n": len(rows),
                        "profitable": pct(sum(1 for s in rows if fin(s)["net_profit"] > 0), len(rows))})
    write_csv("profitability_by_company_age.csv", ["company_age", "companies", "profitable_pct"],
              [[r["label"], r["n"], r["profitable"]] for r in age])

    def med_rev(rows: list[dict]) -> dict:
        v = [fin(s)["total_income"] for s in rows if fin(s).get("total_income")]
        return {"n": len(v), "median_m": round(st.median(v) / 1e6, 1) if v else 0}

    web_rev = {"with": med_rev([s for s in ex if s.get("website")]),
               "without": med_rev([s for s in ex if not s.get("website")])}

    rating = []
    for label, lo, hi in (("Under THB 50M", 0, 5e7), ("THB 50M–500M", 5e7, 5e8), ("THB 500M or more", 5e8, 1e18)):
        v = [s["rating"] for s in ex
             if lo <= (fin(s).get("total_income") or -1) < hi and (s.get("total_reviews") or 0) >= 5 and s.get("rating")]
        if len(v) >= MIN_N:
            rating.append({"label": label, "n": len(v), "avg": round(st.mean(v), 2)})

    hub = {
        "generated_at": db["generated_at"], "year": year, "total": N, "province_count": len(prov),
        "provinces": provinces, "top5_share": top5_share,
        "contact_overall": overall, "contact": contact,
        "website": website, "languages": languages,
        "registry": {
            "matched": E, "with_financials": sum(1 for s in ex if fin(s).get("total_income")),
            "status_known": known, "inactive": inactive, "inactive_pct": pct(inactive, known),
            "with_website_pct": pct(sum(1 for s in ex if s.get("website")), E),
        },
        "capital": capital, "age": age, "web_rev": web_rev, "rating": rating,
    }
    OUT_JSON.write_bytes((json.dumps(hub, ensure_ascii=False, indent=1) + "\n").encode("utf-8"))
    print(f"[OK] dataHub.json — {N:,} suppliers, {E:,} registry-matched, {len(list(OUT_DIR.glob('*.csv')))} CSV")


if __name__ == "__main__":
    main()
