"""master_db.json 전체 재생성 — 단 하나의 진입점.

왜 이 파일이 생겼는가
---------------------
파이프라인이 세 조각으로 흩어져 있었고 순서와 후처리가 사람 머릿속에만 있었다.

    build_db_from_csv.py     CSV(premium/verified) → master_db 를 *덮어씀*
    apify_to_master_db.py    Apify raw → master_db 를 *덮어씀* (기존 것과 머지)
    merge_contact_emails.py  contact scraper → email 필드만 채움
    (+ dead-lead 필터는 아무 스크립트에도 없는 손작업이었다)

auto_rebuild.py 는 이 중 첫 번째만 호출했다. 2026-08-09 새 데이터가 감지되자
build_db_from_csv.py 가 돌면서 Apify 병합분을 통째로 날렸다 — 9,083 → 3,305.
그대로 빌드·배포까지 나가서 supplier 페이지 5,778 개가 프로덕션에서 사라졌고,
Search Console 에 404 668 건 / discovered-not-indexed 6,989 건으로 찍혔다.

그래서 순서를 코드로 고정한다. 어느 단계를 어떤 순서로 도는지가 이 파일이다.

    1. CSV        DBD·사진·공단·좌표가 붙은 3.3k enrichment 베이스
    2. Apify      Google Maps 커버리지 확장 (기존 enrichment 는 보존하며 머지)
    3. 이메일      contact-info-scraper 결과를 website 호스트로 매칭
    4. 링크수정    죽은 website 링크 교정/제거 (website_corrections.json)
    5. dead-lead  연락 수단도 신호도 없는 레코드 제거
    6. 통계        최종 목록 기준으로 전 카운터 재계산

멱등이다. 몇 번을 돌려도 같은 결과가 나오고, 중간에 뭘 빠뜨려도 다음 실행이 복구한다.

실행:
    python scripts/rebuild_master_db.py
    python scripts/rebuild_master_db.py --skip-apify   # CSV 만 빠르게 (배포 금지)
"""
from __future__ import annotations

import json
import re
import subprocess
import sys
from collections import Counter
from datetime import datetime, timezone
from pathlib import Path

HERE = Path(__file__).resolve().parent
WEB = HERE.parent
MASTER_DB = WEB / "data" / "master_db.json"
APIFY_RAW = WEB / "data" / "apify_raw"
WEBSITE_CORRECTIONS = WEB / "data" / "website_corrections.json"
GSC_DEMAND = WEB / "data" / "gsc_demand.json"
MANUAL_SUPPLIERS = WEB / "data" / "manual_suppliers.json"

# 배포 사고 후 이 선 아래로 떨어지면 뭔가 잘못된 것이다. 2026-08-09 사고 당시
# 3,305 까지 떨어졌는데 아무도 못 막았다. 이제 여기서 막는다.
MIN_SUPPLIERS = 7000


def run(script: str, *args: str) -> None:
    print(f"\n{'=' * 60}\n▶ {script} {' '.join(args)}\n{'=' * 60}")
    proc = subprocess.run(
        [sys.executable, str(HERE / script), *args],
        cwd=str(WEB),
        text=True,
        encoding="utf-8",
        errors="replace",
    )
    if proc.returncode != 0:
        sys.exit(f"ABORT — {script} 실패 (exit {proc.returncode})")


def count() -> int:
    return len(json.loads(MASTER_DB.read_text(encoding="utf-8"))["suppliers"])


def _load_gsc_supplier_ids() -> set[str]:
    if not GSC_DEMAND.exists():
        return set()
    pages = json.loads(GSC_DEMAND.read_text(encoding="utf-8")).get("pages", {})
    return {p.split("/supplier/", 1)[1] for p in pages if p.startswith("/supplier/")}


GSC_SUPPLIER_IDS = _load_gsc_supplier_ids()


def has_signal(s: dict) -> bool:
    """dead lead 판정 — 바이어가 접촉할 방법도, 우리가 보여줄 것도 없는 레코드.

    이름과 별점만 있는 항목은 Google Maps 를 그대로 베낀 것이라 검색엔진에
    줄 게 없다. 크롤 예산만 먹고 discovered-not-indexed 로 쌓인다.

    단, 구글이 실제로 검색 결과에 노출해준 페이지는 예외다 (data/gsc_demand.json).
    이 규칙이 SCG 시멘트 공장·NMB-Minebea 처럼 클릭까지 받던 공급사를 지웠다 —
    전화·웹사이트가 없다는 이유만으로. 추측보다 구글의 실측이 우선한다.
    """
    if s.get("id") in GSC_SUPPLIER_IDS:
        return True
    score = s.get("b2b_score") or s.get("trust_score") or 0
    return bool(s.get("verified") or s.get("website") or s.get("phone") or score >= 8)


def slugify(s: str) -> str:
    return re.sub(r"[^a-z0-9]+", "_", (s or "").lower()).strip("_")


# 수동 등재 레코드가 사이트 전체에서 깨지지 않도록 채워 넣는 기본값.
# Supplier 타입(lib/types.ts)이 필수로 보는 필드들이다 — 빠지면 카드·상세·정렬이
# undefined 를 만난다.
_MANUAL_DEFAULTS = {
    "place_id": "",
    "primary_type": "",
    "address": "",
    "district": "",
    "phone": "",
    "website": "",
    "menu_url": "",
    "lat": None,
    "lng": None,
    "rating": 0.0,
    "total_reviews": 0,
    "trust_score": 0.0,
    "categories": [],
    "raw_categories": [],
    "price_level": "",
    "price_symbol": "",
    "scraped_review_count": 0,
    "local_guide_count": 0,
    "avg_author_review_count": 0,
    "language_breakdown": {"th": 0, "en": 0, "ko": 0, "ja": 0, "other": 0},
    "cuisine_mentions": {},
    "mentioned_topics": [],
    "rating_trend": {"recent": {"count": 0, "avg": None},
                     "midterm": {"count": 0, "avg": None},
                     "old": {"count": 0, "avg": None},
                     "trend": "insufficient_data"},
    "sample_reviews_th": [],
    "sample_reviews_en": [],
    "sample_reviews_ko": [],
    "business_status": "Open",
    "maps_url": "",
    "hero_image": None,
    "photos": [],
    "external_reviews": [],
    "verified": False,
    "dbd": None,
    "estate_name": None,
    "estate_slug": None,
}


def merge_manual_suppliers(suppliers: list[dict]) -> set[str]:
    """공급사가 직접 신청해 사람이 확인한 레코드를 병합하고, 그 id 집합을 돌려준다.

    왜 리빌드 안에 있어야 하는가: master_db.json 은 CSV + Apify 로 매번 다시
    만들어진다. 손으로 넣은 레코드를 거기 직접 넣으면 다음 리빌드에서 조용히
    사라진다 — website_corrections.json 과 같은 이유로 파일을 따로 둔다.

    2026-10-02 계기: 욕실가구 OEM 공장이 "무료 등재를 어디서 신청하나" 라고 문의했다.
    FAQ·About 은 /for-suppliers 로 보내는데 그 페이지엔 유료 상품만 있었다.
    """
    if not MANUAL_SUPPLIERS.exists():
        return set()
    doc = json.loads(MANUAL_SUPPLIERS.read_text(encoding="utf-8"))
    rows = doc.get("suppliers", [])
    if not rows:
        return set()

    by_id = {s.get("id"): s for s in suppliers}
    ids: set[str] = set()
    added = updated = 0
    for row in rows:
        sid = row.get("id")
        if not sid or not row.get("name"):
            print(f"  [skip] id 또는 name 없음: {row}")
            continue
        if sid in by_id:
            # 이미 Google 데이터로 있는 공급사가 신청한 경우 — 신청서에 적힌 필드만
            # 덮어쓴다. 예전엔 _MANUAL_DEFAULTS 까지 같이 덮어써서 평점·리뷰 수·
            # 좌표가 0 이 됐다 (2026-10-16 Ming Tai 신청 때 발견, 실제 피해 전).
            by_id[sid].update({k: v for k, v in row.items() if not k.startswith("_")})
            updated += 1
            ids.add(sid)
            continue
        rec = {**_MANUAL_DEFAULTS, **row}
        rec.setdefault("city_label", rec.get("city", "").replace("_", " ").title())
        # b2b_score 는 정렬·dead-lead 가 읽는다. 수동 레코드는 리뷰가 없어 0 이므로
        # 목록 맨 끝으로 가지 않게 최소값을 준다 (Trust Score 표시는 0 그대로).
        rec.setdefault("b2b_score", rec.get("trust_score") or 0.0)
        suppliers.append(rec)
        added += 1
        ids.add(sid)
    print(f"\n수동 등재 병합: 신규 {added} · 갱신 {updated}")
    return ids


def apply_website_corrections(suppliers: list[dict]) -> None:
    """죽은 website 링크 교정·제거. suppliers 를 제자리에서 수정한다.

    왜 리빌드 안에 있어야 하는가: master_db.json 을 직접 고쳐봐야
    apify_to_master_db.py 의 PRESERVE_IF_EMPTY 가 다음 리빌드에서 옛 website 를
    되살린다 (새 스크랩에 website 가 비어 와도 기존 값을 보존하는 규칙).
    그래서 교정 목록이 리빌드 파이프라인의 마지막에 매번 다시 적용돼야 한다.

    2026-09-01 외부 제보로 시작 — 도메인 만료·폐업 후에도 구글 프로필에서 온
    링크가 계속 실려 나가고 있었다. 전수 검사 결과 3,595 개 중 ~5% 가 죽어 있었다.
    목록 생성: check_websites.py → recheck_websites.py → repair_websites.py
    """
    if not WEBSITE_CORRECTIONS.exists():
        print("\n[skip] website_corrections.json 없음 — 링크 교정 건너뜀")
        return
    c = json.loads(WEBSITE_CORRECTIONS.read_text(encoding="utf-8"))
    replace, remove = c.get("replace", {}), c.get("remove", {})
    n_rep = n_del = n_mail = 0
    for s in suppliers:
        w = (s.get("website") or "").strip()
        if not w:
            continue
        if w in replace:
            s["website"] = replace[w]
            n_rep += 1
        elif w in remove:
            s["website"] = ""
            n_del += 1
            # 이메일은 website 호스트로 매칭해 채운 값이다(merge_contact_emails.py).
            # 도메인이 DNS 에서 사라졌으면 그 주소로는 메일이 가지 않는다 —
            # 죽은 링크를 지우면서 죽은 메일함을 남겨두면 같은 버그가 남는다.
            if remove[w].get("verdict") == "DNS_FAIL" and s.get("email"):
                host = re.sub(r"^www\.", "", (w.split("//")[-1].split("/")[0]).lower())
                if s["email"].split("@")[-1].lower().endswith(host.split(":")[0]):
                    s["email"] = ""
                    n_mail += 1
    print(f"\n링크 교정 ({c.get('generated_at', '?')}): "
          f"수리 {n_rep:,} · 제거 {n_del:,} · 죽은 도메인 이메일 제거 {n_mail:,}")


# ── DBD 매칭 재검증 ─────────────────────────────────────────────────────
# 2026-10-26 외부 지적으로 확인: "verified" 847곳 중 506곳이 *다른 회사* 의 DBD
# 등기에 붙어 있었다. 퍼지 매칭 80점이 "엔지니어링", "로지스틱스" 같은 흔한 단어만
# 겹쳐도 넘어갔다 — Kerry Logistics(เคอรี่ โลจิสติกส์) → HD Logistics, 2백만 바트,
# 2024년 설립. 그 틀린 자본금·설립일·등록번호를 "DBD Verified" 로 보여주고 있었다.
# 법인 접두/접미사를 지운 이름이 같을 때만 인정한다. 퍼지 점수는 보지 않는다.
_LEGAL = re.compile(
    r"บริษัท|บจก\.?|บจ\.|บ\.|ห้างหุ้นส่วนจำกัด|ห้างหุ้นส่วนสามัญ|ห้างหุ้นส่วน|หจก\.?|หจ\.|จำกัด|"
    r"\(มหาชน\)|มหาชน|ประเทศไทย|ไทยแลนด์|^ร้าน|โรงงาน|"
    r"public|company|limited|co\.?|ltd\.?|corporation|corp\.?|\(?thailand\)?|"
    r"[\s\.\,\(\)\-&'\"]",
    re.I,
)
# 이름이 한쪽에 포함될 때, 남는 부분이 이것뿐이면 같은 회사로 본다.
#
# 2026-10-31 에 이 목록을 좁혔다. 느슨한 쪽에서 36 건을 뽑아 DBD 를 다시
# 조회해 보니 셋으로 갈렸다 — 그리고 가르는 것은 잔여물의 **종류가 아니라
# 위치**였다:
#
#   뒤에 s (15건)  전부 같은 회사다. 구글맵이 영문 복수형을 뺀 것뿐이다:
#                  Cotco Plastic ↔ COTCO PLASTICS, NPP Food ↔ NPP FOODS,
#                  Wintech Electronic ↔ WIN TECH ELECTRONICS,
#                  Snow Logistic ↔ SNOW LOGISTICS.
#   앞에 글자 (4건) 전부 다른 회사다:
#                  YS TECH ≠ SYSTECH (฿140M), B.P. Logistics ≠ S B P
#                  LOGISTICS, H.W.Trading ≠ SHW TRADING,
#                  Ratana Transport ≠ S.RATANA TRANSPORT.
#   숫자 (12건)     판정할 수 없다. Nutrition ↔ 168 NUTRITION 과
#                  GREEN8 ↔ GREEN 888 은 분명히 다른 회사고, (1990)·(2022)
#                  류는 같은 사업의 재등록일 수도 아닐 수도 있다. 자본금이
#                  서로 달라 확인이 안 된다.
#
# 숫자를 허용하던 원래 의도는 "วีที แหนมเนือง ↔ … 2023 จำกัด" 같은 연도
# 표기였는데, 그 구멍으로 ALUCON 이 ฿5M 짜리 `อลูคอน 1990` 에 붙었다. 같은
# 검색 결과 안에 정답(`อลูคอน จำกัด (มหาชน)`, ฿432M)이 있었는데도.
#
# 그래서 숫자를 뺀다. 연도 표기가 같은 회사인 경우는 놓치지만, 놓친 것은
# unverified 로 남아 되살릴 수 있고, 틀리게 붙인 것은 남의 등록번호·자본금을
# "DBD Verified" 로 발행한다.
_OK_LEFTOVER = re.compile(r"^(ไทย|thai|ส์|s|กรุ๊ป|group)$", re.I)


def _norm_company(x: str) -> str:
    return _LEGAL.sub("", (x or "").lower())


def dbd_name_ok(name: str, legal: str) -> bool:
    a, b = _norm_company(name), _norm_company(legal)
    if not a or not b:
        return False
    if a == b:
        return True
    short, long_ = sorted((a, b), key=len)
    if len(short) < 4 or short not in long_:
        return False
    # 잔여물이 **뒤에** 붙은 경우만 인정한다. 앞에 글자가 더 있으면 다른
    # 회사다 — ystech ⊂ systech 가 's' 하나로 통과하던 것이 그 경우다.
    if not long_.startswith(short):
        return False
    return bool(_OK_LEFTOVER.match(long_[len(short):]))


DBD_ENRICHMENT = WEB / "data" / "dbd" / "enrichment.json"
# 2026-11-17 리빌드가 DBD 매칭을 1,483 → 296 으로 줄인 채 배포됐다. 이 선 아래면 중단.
MIN_DBD = 1000


def apply_dbd_enrichment(suppliers: list[dict]) -> int:
    """2026-10-31 DBD 재매칭·재무 보강을 다시 붙인다.

    그 결과는 master_db.json 안에만 있었는데, 리빌드는 CSV 에서 새로 시작한다.
    그래서 2026-11-17 리빌드 때 1,186곳의 등기·재무가 통째로 사라졌다.
    이제 data/dbd/enrichment.json 에 따로 두고 매번 붙인다. 이름 검사는
    뒤따르는 reject_bad_dbd_matches 가 그대로 한다.
    """
    if not DBD_ENRICHMENT.exists():
        print("\nDBD enrichment 파일 없음 — 건너뜀")
        return 0
    enr = json.loads(DBD_ENRICHMENT.read_text(encoding="utf-8"))["dbd"]
    n = 0
    for s in suppliers:
        d = enr.get(s.get("id"))
        if d and not (s.get("dbd") or {}).get("match_kind"):
            s["dbd"] = d
            s["verified"] = True
            n += 1
    print(f"\nDBD enrichment 재적용: {n:,} / {len(enr):,}")
    return n


# DBD 등기 상태가 "끝난 회사" 인 것들. แปรสภาพ(법인 형태 전환)·ควบ(합병)은 사업이
# 이어지므로 넣지 않는다.
REGISTRY_CLOSED = {
    "เสร็จการชำระบัญชี": "Liquidation completed",
    "ร้าง": "Struck off (abandoned)",
    "เลิก": "Dissolved",
    "พิทักษ์ทรัพย์เด็ดขาด": "Under absolute receivership",
    "ล้มละลาย": "Bankrupt",
}


def mark_registry_closed(suppliers: list[dict]) -> set[str]:
    """등기상 끝난 회사는 Verified 배지를 떼고 Closed 로 표시한다 (2026-11-27 사용자 결정).

    구글맵 프로필은 살아 있어서 그대로 두면 청산된 회사에 "DBD Verified" 가 붙는다.
    페이지는 남긴다 — 그 이름을 검색한 바이어가 경고를 봐야 한다. 등기 정보는
    registry_closed 로 옮겨서 재무 비교·Trust Score·통계에 섞이지 않게 한다.

    매칭은 이름뿐이라 "이 회사가 폐업했다" 고 단정하지 않는다. 같은 이름의 옛 법인이
    폐업하고 새 법인이 영업 중일 수 있다. 화면 문구도 "같은 이름의 등기가 종료
    상태" 까지만 말한다. business_status 도 건드리지 않는다.
    """
    closed: set[str] = set()
    for s in suppliers:
        d = s.get("dbd") or {}
        en = REGISTRY_CLOSED.get(d.get("status") or "")
        if not en:
            continue
        # 상장사(มหาชน / Public Company)인데 등기 쪽은 일반 จำกัด 이면 이름만 같은
        # 다른 법인이다 — CPF (Thailand) PCL 이 1978년 자본금 10만 바트짜리 폐업
        # 법인에 붙어 있었다. 경고 없이 매칭만 뗀다.
        plc_name = bool(re.search(r"public company|มหาชน", s.get("name", ""), re.I))
        if plc_name != ("มหาชน" in (d.get("legal_name") or "")):
            s["dbd"] = None
            s["verified"] = False
            continue
        s["registry_closed"] = {
            "status": en, "status_th": d["status"],
            "reg_no": d.get("reg_no"), "legal_name": d.get("legal_name"),
            "exact": d.get("match_kind") == "exact",
        }
        s["dbd"] = None
        s["verified"] = False
        closed.add(s["id"])
    print(f"등기상 영업 종료 표시: {len(closed):,}")
    return closed


SITE_ENRICHMENT = WEB / "data" / "site_enrichment.json"


def apply_site_enrichment(suppliers: list[dict]) -> int:
    """자사 웹사이트에서 뽑은 소개·품목·인증 (scripts/crawl_supplier_sites.py) 을 붙인다.
    현재 website 와 같은 사이트에서 읽은 것만 — 링크가 바뀌었으면 옛 내용을 쓰지 않는다."""
    if not SITE_ENRICHMENT.exists():
        return 0
    sites = json.loads(SITE_ENRICHMENT.read_text(encoding="utf-8"))["sites"]
    keys = ("description", "products", "certs", "export_markets", "established")
    # 서로 다른 3개 이상 호스트가 같은 소개문을 쓰면 그건 회사 글이 아니라 입점형
    # 디렉토리(xxx.yellowpages.co.th 등)의 공통 문구다.
    hosts_by_desc: dict[str, set[str]] = {}
    for info in sites.values():
        if info.get("description"):
            h = re.sub(r"^https?://", "", info.get("url", "")).split("/")[0]
            hosts_by_desc.setdefault(info["description"], set()).add(h)
    shared = {d for d, hs in hosts_by_desc.items() if len(hs) >= 3}
    junk = re.compile(r"สินค้าของเรา|our products|order|overview|quality standard|contact|about us|"
                      r"เกี่ยวกับ|ติดต่อ|…$|\.\.\.$", re.I)
    n = 0
    for s in suppliers:
        s.pop("site_info", None)
        info = sites.get(s.get("id"))
        web = (s.get("website") or "").lower()
        if not info or not info.get("ok") or not web:
            continue
        # 리다이렉트로 다른 도메인에 갔으면(호스팅 회사 첫 화면 등) 그 회사 내용이 아니다.
        host = re.sub(r"^https?://(www\.)?", "", info["url"].lower()).split("/")[0].split(":")[0]
        if host not in web:
            continue
        kept = {k: info[k] for k in keys if info.get(k)}
        if kept.get("description") in shared:
            kept.pop("description")
        if kept.get("products"):
            prods = [p for p in kept["products"] if not junk.search(p)]
            if len(prods) >= 2:
                kept["products"] = prods
            else:
                kept.pop("products")
        if kept:
            s["site_info"] = {"url": info["url"], "checked": info.get("checked", ""), **kept}
            n += 1
    print(f"\n자사 웹사이트 정보 붙임: {n:,}")
    return n


def reject_bad_dbd_matches(suppliers: list[dict]) -> set[str]:
    """이름이 맞지 않는 DBD 매칭을 떼어낸다. 뗀 supplier id 를 돌려준다 —
    이번 정정으로 페이지까지 사라지지 않게 dead-lead 판정에서 면제하는 데 쓴다."""
    dropped: set[str] = set()
    for s in suppliers:
        d = s.get("dbd")
        # 태국어 법인명 또는 영문 법인명 중 하나와 맞으면 인정한다. 영문을 보지
        # 않으면 구글맵이 영문 상호를 가진 공급사는 DBD 가 그 회사를 정확히
        # 갖고 있어도 전부 탈락한다 — `Thai Onono Public Company Limited` ↔
        # `ไทย โอโนโน่ จำกัด (มหาชน)` (reg 0107537002133) 가 그 예다. 느슨해지는
        # 것이 아니다: 비교는 여전히 법인 표기를 지운 뒤의 이름 일치이고,
        # Kerry Logistics → HD Logistics 는 양쪽 다 거부된다.
        if d and not any(
            dbd_name_ok(s.get("name", ""), nm)
            for nm in (d.get("legal_name", ""), d.get("legal_name_en", ""))
            if nm
        ):
            s["dbd"] = None
            s["verified"] = False
            dropped.add(s["id"])
    print(f"\nDBD 이름 불일치로 검증 해제: {len(dropped):,}")
    return dropped


# ── food_mfg 에서 소매·서비스 제외 ──────────────────────────────────────
# 같은 지적: 식품 제조사에 케이크 가게·카페·주방용품점·냉장고 수리가 있었다.
# 공장 이름(โรงงาน/factory)이 들어가면 유형이 "ร้าน…" 이어도 남긴다.
_FOOD_NOT_MFG_TYPE = re.compile(
    r"^ร้าน|store|shop|restaurant|ซ่อม|tannery|cosmetic|kitchen supply", re.I
)
_FOOD_NOT_MFG_NAME = re.compile(r"cafe|café|คาเฟ่|^ร้าน|shop\b|store\b|เพ็ทช๊อป", re.I)
_FACTORY_NAME = re.compile(r"โรงงาน|factory|co\.,?\s*ltd|จำกัด", re.I)


def untag_food_retail(suppliers: list[dict]) -> int:
    n = 0
    for s in suppliers:
        cats = s.get("categories") or []
        if "food_mfg" not in cats:
            continue
        name, ptype = s.get("name", ""), s.get("primary_type", "")
        if _FACTORY_NAME.search(name):
            continue
        if _FOOD_NOT_MFG_TYPE.search(ptype) or _FOOD_NOT_MFG_NAME.search(name):
            s["categories"] = [c for c in cats if c != "food_mfg"]
            n += 1
    print(f"food_mfg 에서 소매·서비스 제외: {n:,}")
    return n


def finalize() -> dict:
    """dead-lead 필터 + 전 통계 재계산.

    통계를 여기서 다시 계산하는 이유: apify_to_master_db.py 는 city_counts 를
    이번 배치에서 읽은 Apify place 로만 집계한다. 머지로 살아남은 기존 supplier 는
    빠져서, CSV 에만 있는 도시가 city_counts 에서 통째로 사라졌다. sitemap.ts 와
    /city/[name] 이 둘 다 city_counts 를 순회하므로 그 도시 페이지들이 조용히
    사이트맵에서 빠지고 있었다.
    """
    db = json.loads(MASTER_DB.read_text(encoding="utf-8"))
    before = db["suppliers"]
    # dead-lead 필터보다 먼저 — website 가 유일한 신호였던 레코드는 링크가
    # 죽은 순간 dead lead 다. 순서가 뒤집히면 그런 레코드가 살아남는다.
    apply_website_corrections(before)
    # 수동 등재는 사람이 이미 확인한 레코드라 dead-lead 판정에서 면제한다.
    manual_ids = merge_manual_suppliers(before)
    # 검증 해제는 데이터 정정이지 페이지 삭제 사유가 아니다 — 면제 목록에 넣는다.
    apply_dbd_enrichment(before)
    apply_site_enrichment(before)
    keep_ids = manual_ids | reject_bad_dbd_matches(before) | mark_registry_closed(before)
    untag_food_retail(before)
    suppliers = [s for s in before if s.get("id") in keep_ids or has_signal(s)]
    print(f"\ndead-lead 제거: {len(before):,} → {len(suppliers):,}  (-{len(before) - len(suppliers):,})")

    for s in suppliers:
        if not s.get("city") and s.get("city_label"):
            s["city"] = slugify(s["city_label"])

    city_counts = Counter(s["city_label"] for s in suppliers if s.get("city_label"))
    cat_counts = Counter(c for s in suppliers for c in (s.get("categories") or []))
    district_counts = Counter(
        f"{s.get('city')}/{s.get('district')}" for s in suppliers if s.get("district")
    )
    primary_counts = Counter(s["primary_type"] for s in suppliers if s.get("primary_type"))

    db.update({
        "generated_at": datetime.now(timezone.utc).isoformat(),
        "total_suppliers": len(suppliers),
        "verified_count": sum(1 for s in suppliers if s.get("verified")),
        "with_dbd": sum(1 for s in suppliers if s.get("dbd")),
        "with_photos": sum(1 for s in suppliers if s.get("photos") or s.get("hero_image")),
        "with_phone": sum(1 for s in suppliers if s.get("phone")),
        "with_website": sum(1 for s in suppliers if s.get("website")),
        "with_email": sum(1 for s in suppliers if s.get("email")),
        "with_estate": sum(1 for s in suppliers if s.get("estate_name")),
        "with_district": sum(1 for s in suppliers if s.get("district")),
        "with_categories": sum(1 for s in suppliers if s.get("categories")),
        "with_reviews_scraped": sum(1 for s in suppliers if (s.get("scraped_review_count") or 0) > 0),
        "halal_count": sum(1 for s in suppliers if s.get("halal_certified")),
        "city_counts": dict(city_counts.most_common()),
        "district_counts": dict(district_counts.most_common()),
        "category_counts": dict(cat_counts.most_common()),
        "primary_type_counts": dict(primary_counts.most_common(50)),
        "suppliers": suppliers,
    })
    MASTER_DB.write_text(
        json.dumps(db, ensure_ascii=False, separators=(",", ":")), encoding="utf-8"
    )
    return db


def main() -> int:
    skip_apify = "--skip-apify" in sys.argv

    run("build_db_from_csv.py")
    print(f"  CSV 베이스: {count():,}")

    if skip_apify:
        print("\n--skip-apify — Apify 병합 건너뜀. 이 결과로 배포하지 말 것.")
    else:
        run("apify_to_master_db.py")
        print(f"  Apify 병합 후: {count():,}")
        if APIFY_RAW.exists():
            run("merge_contact_emails.py", str(APIFY_RAW))
        # Apify 가 준 사진 URL 은 Google 서명이 만료되면 403 이 된다 (표본 절반이
        # 이미 죽어 있었다). 캐시가 있어서 새 URL 만 확인한다 — 평소엔 몇 초.
        run("validate_photo_urls.py")

    db = finalize()
    total = db["total_suppliers"]

    print(f"\n{'=' * 60}")
    for k in ("total_suppliers", "verified_count", "with_dbd", "with_phone",
              "with_website", "with_email", "with_photos", "with_estate",
              "with_reviews_scraped"):
        print(f"  {k:22} {db[k]:>7,}")
    print(f"  {'provinces':22} {len(db['city_counts']):>7,}")

    if not skip_apify and total < MIN_SUPPLIERS:
        sys.exit(
            f"\nABORT — supplier {total:,} 개는 하한 {MIN_SUPPLIERS:,} 미만입니다.\n"
            f"data/apify_raw/ 가 비었거나 CSV 가 잘렸을 가능성이 높습니다.\n"
            f"이 상태로 빌드·배포하면 2026-08-09 사고가 반복됩니다."
        )
    if not skip_apify and db["with_dbd"] < MIN_DBD:
        sys.exit(
            f"\nABORT — DBD 매칭 {db['with_dbd']:,} 곳은 하한 {MIN_DBD:,} 미만입니다.\n"
            f"data/dbd/enrichment.json 이 없거나 깨졌습니다. 이 상태로 배포하지 말 것."
        )
    run("build_data_hub.py")  # /data 페이지 통계 — 숫자가 DB 와 어긋나지 않게 매번 다시 뽑는다
    print("\n[OK] master_db.json 재생성 완료")
    return 0


if __name__ == "__main__":
    sys.stdout.reconfigure(encoding="utf-8", errors="replace")
    raise SystemExit(main())
