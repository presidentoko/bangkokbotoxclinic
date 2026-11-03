"""clinic-enrichment 의 인스타 계정을 클리닉 id → 핸들 표로 뽑는다 (2026-10-31).

견적 경매에서 클리닉에 인스타 DM 을 보낼 때 쓴다. master_db 의 website_instagram 은
"웹사이트 칸에 인스타 링크를 넣은 곳"만 채워져 보톡스 829곳 중 0곳이었다.
enrichment 는 클리닉 웹사이트에서 찾은 소셜 링크라 훨씬 많다.

출력: web/data/clinic_instagram.json  {clinic_id: handle}
master_db 에 있는 클리닉만 남긴다. 계정이 여러 개면 첫 번째.
"""

import json
import re
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
SRC = WEB.parent / "clinic-enrichment" / "data" / "clinic_enrichment.json"
DB = WEB / "data" / "master_db.json"
OUT = WEB / "data" / "clinic_instagram.json"

HANDLE = re.compile(r"^[A-Za-z0-9._]{1,30}$")
SITE_IG = re.compile(r"instagram\.com/([A-Za-z0-9._]+)", re.I)
NOT_ACCOUNTS = {"p", "reel", "reels", "explore", "accounts", "stories", "tv"}


def main() -> None:
    enrich = json.loads(SRC.read_text(encoding="utf-8"))
    clinics = json.loads(DB.read_text(encoding="utf-8"))["clinics"]
    ids = {c["id"] for c in clinics}
    out = {}
    for cid, v in enrich.items():
        if cid not in ids:
            continue
        social = v.get("social") or {}
        for h in social.get("instagram") or []:
            h = str(h).strip().lstrip("@").strip("/")
            if HANDLE.match(h) and h.lower() not in NOT_ACCOUNTS:
                out[cid] = h
                break
    # 구글맵 "웹사이트" 칸에 인스타 주소를 적은 클리닉 — enrichment 는 클리닉 웹사이트를
    # 긁는 거라 이런 곳은 못 잡는다 (보톡스 15곳, 2026-10-31).
    from_site = 0
    for c in clinics:
        if c["id"] in out:
            continue
        m = SITE_IG.search(c.get("website") or "")
        if m and HANDLE.match(m.group(1)) and m.group(1).lower() not in NOT_ACCOUNTS:
            out[c["id"]] = m.group(1)
            from_site += 1
    print(f"  (+{from_site} from the Google website field)")

    # find_clinic_instagram.py 가 클리닉 웹사이트를 직접 열어 찾은 계정.
    found_file = WEB / "data" / "clinic_instagram_found.json"
    from_scan = 0
    if found_file.exists():
        for cid, v in json.loads(found_file.read_text(encoding="utf-8")).items():
            if cid in ids and cid not in out and HANDLE.match(v["handle"]):
                out[cid] = v["handle"]
                from_scan += 1
    print(f"  (+{from_scan} from scanning clinic websites)")

    # 이름으로 인스타를 검색해서 찾은 계정 (2026-10-31, 소개글의 전화번호·지점이 우리 데이터와 맞는 것).
    # high 만 표에 넣는다. medium 은 이름만 맞고 지역이 미확인이라 DM 명단(dm_list.csv)에서만
    # "프로필 확인" 표시를 달아 쓰고, 관리 화면의 DM 링크로는 안 나가게 한다.
    searched_file = WEB / "data" / "clinic_instagram_searched.json"
    from_search = 0
    if searched_file.exists():
        for cid, v in json.loads(searched_file.read_text(encoding="utf-8")).items():
            if v["confidence"] == "high" and cid in ids and cid not in out and HANDLE.match(v["handle"]):
                out[cid] = v["handle"]
                from_search += 1
    print(f"  (+{from_search} from name search, high confidence only)")
    OUT.write_text(json.dumps(dict(sorted(out.items())), ensure_ascii=False, indent=0) + "\n", encoding="utf-8")
    print(f"{len(out)} clinics with Instagram → {OUT.relative_to(WEB)}")


if __name__ == "__main__":
    main()
