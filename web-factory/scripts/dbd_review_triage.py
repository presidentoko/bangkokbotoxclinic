"""rematch_review.json 36건 분류 — 각 건마다 "더 맞는 등기가 따로 있나" 를 묻는다.

review 목록은 이름이 **포함**으로만 맞은 건들이다 (dbd_name_ok 가 남는 토막이
숫자거나 몇몇 접미사일 때 통과시킨다). 그 구멍은 같은 회사의 연도 표기
(`วีที แหนมเนือง ↔ … 2023 จำกัด`) 를 위한 것인데, 접두사가 같은 **다른** 회사도
통과한다.

ALUCON 이 그 사례였고, 결정적이었던 건 "같은 검색 결과 안에 완전일치가
있었다" 는 사실이다 — `อลูคอน จำกัด (มหาชน)` ฿432M, reg 0107537001854. 포함
일치가 ฿5M 짜리 `อลูคอน 1990` 을 집은 건 순서 운이었다.

그래서 판정 기준은 사람의 직감이 아니라 이것이다:

    완전일치 레코드가 DBD 에 따로 존재하는가?
      있다  → 지금 붙은 건 오매치다. 정답을 제시한다 (replace)
      없다  → 사람이 봐야 한다 (judge). 자동 승격은 하지 않는다

사용:
  python web-factory/scripts/dbd_review_triage.py
  python web-factory/scripts/dbd_review_triage.py --limit 5

산출: data/dbd/review_triage.json — 건별 판정과 제안
"""
from __future__ import annotations

import json
import sys
import time
from pathlib import Path

sys.stdout.reconfigure(encoding="utf-8", errors="replace")

HERE = Path(__file__).parent
sys.path.insert(0, str(HERE))
from lib_dbd import DbdClient, name_variants  # noqa: E402
from rebuild_master_db import _norm_company, dbd_name_ok  # noqa: E402

DATA = HERE.parent / "data"
REVIEW = DATA / "dbd" / "rematch_review.json"
OUT = DATA / "dbd" / "review_triage.json"


def exact_hit(name: str, hits: list[dict]) -> dict | None:
    """상호와 법인명이 (법인 표기 제거 후) 완전히 같은 hit."""
    a = _norm_company(name)
    for h in hits:
        for legal in (h.get("jpName"), h.get("jpNameE")):
            if legal and a and _norm_company(legal) == a:
                return h
    return None


def main() -> int:
    rows = json.loads(REVIEW.read_text(encoding="utf-8"))
    if "--limit" in sys.argv:
        rows = rows[: int(sys.argv[sys.argv.index("--limit") + 1])]
    print(f"검수 대상 {len(rows)}건\n")

    cli = DbdClient(polite_delay=0.7)
    out: list[dict] = []
    counts = {"replace": 0, "judge": 0, "error": 0}

    for i, r in enumerate(rows, 1):
        name = r["supplier_name"]
        hits: list[dict] = []
        for kw in name_variants(name)[:3]:
            try:
                hits.extend(cli.search(kw))
            except Exception:
                continue
        # 중복 제거 (등록번호 기준)
        seen: set[str] = set()
        uniq = []
        for h in hits:
            k = str(h.get("jpNo"))
            if k not in seen:
                seen.add(k)
                uniq.append(h)

        ex = exact_hit(name, uniq)
        rec = {
            "supplier_id": r["supplier_id"],
            "supplier_name": name,
            "attached": {
                "reg_no": r.get("dbd_jpNo"),
                "name": r.get("dbd_name"),
                "name_e": r.get("dbd_name_e"),
                "capital": r.get("dbd_capAmt"),
            },
            "candidates_seen": len(uniq),
        }
        if ex:
            rec["verdict"] = "replace"
            rec["correct"] = {
                "reg_no": ex.get("jpNo"),
                "jp_type": ex.get("jpTypeCode"),
                "name": ex.get("jpName"),
                "name_e": ex.get("jpNameE"),
                "capital": ex.get("capAmt"),
                "address": ex.get("address"),
            }
            counts["replace"] += 1
            mark = "오매치 — 정답 있음"
        else:
            rec["verdict"] = "judge"
            # 사람이 보기 쉽게 같은 검색결과의 상위 후보를 몇 개 붙인다
            rec["alternatives"] = [
                {"reg_no": h.get("jpNo"), "name": h.get("jpName"),
                 "name_e": h.get("jpNameE"), "capital": h.get("capAmt")}
                for h in uniq[:4]
            ]
            counts["judge"] += 1
            mark = "판단 필요"

        out.append(rec)
        print(f"  [{i:2d}/{len(rows)}] {mark:18s} {name[:34]:36s} 후보 {len(uniq)}")
        if ex:
            print(f"        붙은 것: {r.get('dbd_name')}  cap={r.get('dbd_capAmt')}")
            print(f"        정  답: {ex.get('jpName')}  cap={ex.get('capAmt')}  reg={ex.get('jpNo')}")

    OUT.write_text(json.dumps(out, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"\n{'='*58}")
    print(f"오매치(정답 제시 가능) {counts['replace']} · 판단 필요 {counts['judge']}")
    print(f"→ {OUT}")
    return 0


if __name__ == "__main__":
    raise SystemExit(main())
