"""Apify 리뷰 배치 입력 생성 — 리뷰 수는 있는데 본문이 없는 공급사 (2026-11-27).

왜: 애드센스가 "콘텐츠가 얇다" 며 거절했다. 공급사 페이지 중 구글 리뷰가 달려 있는데
우리가 본문을 안 가져온 곳이 5천 곳이 넘는다. 리뷰 본문이 붙으면 그 페이지는
supplierTier B (리뷰 본문) 로 올라가고 광고도 뜬다.

액터: compass/Google-Maps-Reviews-Scraper (2026-10 배치와 같은 것, 입력 모양도 같다)
결과 JSON 은 data/apify_raw/<날짜>/ 에 넣는다 — rebuild_master_db.py 의 Apify 병합이 읽는다.

실행:
    python scripts/gen_review_inputs.py
출력:
    scripts/apify_reviews_v1/acct_NN.json + README.md
"""
from __future__ import annotations

import glob
import json
import sys
from pathlib import Path
from urllib.parse import quote

WEB = Path(__file__).resolve().parent.parent
OUT = WEB / "scripts" / ("apify_reviews_" + (sys.argv[sys.argv.index("--out") + 1] if "--out" in sys.argv else "v1"))
MAX_REVIEWS = 10
# 계정당 리뷰 수 상한. $5 크레딧 안에 들어가게 잡는다 — 실행 전 액터 페이지의 현재
# 1,000건당 가격을 확인하고, 다르면 이 값을 고쳐 다시 생성할 것.
REVIEWS_PER_ACCOUNT = 7000


def main() -> None:
    db = json.loads((WEB / "data" / "master_db.json").read_text(encoding="utf-8"))
    # 이번 배치 폴더에 이미 받아 둔 결과(아직 리빌드 전이어도)에 리뷰가 있는 곳은 뺀다.
    # 옛 폴더는 보지 않는다 — 거기 리뷰가 있어도 본문이 DB 에 안 들어간 곳이 많다.
    have: set[str] = set()
    for f in glob.glob(str(WEB / "data" / "apify_raw" / "2026-11-27" / "*.json")):
        try:
            rows = json.loads(Path(f).read_text(encoding="utf-8"))
        except Exception:  # noqa: BLE001
            continue
        for x in rows if isinstance(rows, list) else []:
            if isinstance(x, dict) and (x.get("reviews") or x.get("text")) and x.get("placeId"):
                have.add(x["placeId"])
    todo = []
    for s in db["suppliers"]:
        if s.get("place_id") in have:
            continue
        has_text = s.get("external_reviews") or s.get("sample_reviews_en") or s.get("sample_reviews_th") or s.get("sample_reviews_ko")
        if has_text or s.get("verified") or not s.get("place_id") or not (s.get("total_reviews") or 0):
            continue
        todo.append(s)
    # 정보가 가장 적은 페이지부터 (웹사이트도 사진도 없는 곳), 그다음 리뷰 많은 순.
    todo.sort(key=lambda s: (bool(s.get("website")) + bool(s.get("hero_image")), -(s.get("total_reviews") or 0)))

    OUT.mkdir(parents=True, exist_ok=True)
    for old in OUT.glob("acct_*.json"):
        old.unlink()
    accounts, cur, load = [], [], 0
    for s in todo:
        n = min(MAX_REVIEWS, s["total_reviews"])
        if load + n > REVIEWS_PER_ACCOUNT and cur:
            accounts.append((cur, load))
            cur, load = [], 0
        cur.append(s)
        load += n
    if cur:
        accounts.append((cur, load))

    lines = [f"# 리뷰 배치 {OUT.name} (2026-11-27)", "",
             "액터: **compass/Google-Maps-Reviews-Scraper** — 계정마다 JSON 하나를 Input 탭에 붙여 넣고 Start.", "",
             f"대상 {len(todo):,}곳, 곳당 최대 {MAX_REVIEWS}건. 정보가 적은 페이지부터 앞 계정에 들어 있다.", "",
             "| 파일 | 공급사 | 예상 리뷰 수 |", "|---|---:|---:|"]
    for i, (rows, load) in enumerate(accounts, 1):
        body = {
            "startUrls": [{"url": "https://www.google.com/maps/search/?api=1&query="
                           + quote(s["name"]) + "&query_place_id=" + s["place_id"]} for s in rows],
            "maxReviews": MAX_REVIEWS,
            "reviewsSort": "newest",
            "language": "en",
            "personalData": False,
        }
        name = f"acct_{i:02d}.json"
        (OUT / name).write_bytes(json.dumps(body, ensure_ascii=False, indent=1).encode("utf-8"))
        lines.append(f"| {name} | {len(rows):,} | ~{load:,} |")
    lines += ["", "끝나면: 각 run 의 Storage → Dataset → Export → JSON. 파일 이름을 바꾸지 말고",
              "(`dataset_Google-Maps-Reviews-Scraper_….json`) `data/apify_raw/2026-11-27/` 에 넣는다.",
              "그러면 `python scripts/rebuild_master_db.py` 가 매번 읽는다 — data/reviews/ 에 두면",
              "다음 리빌드 때 사라진다.", ""]
    (OUT / "README.md").write_bytes("\n".join(lines).encode("utf-8"))
    print(f"[OK] {len(todo):,}곳 → 계정 {len(accounts)}개, 예상 리뷰 {sum(l for _, l in accounts):,}건")


if __name__ == "__main__":
    main()
