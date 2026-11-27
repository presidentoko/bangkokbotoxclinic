"""텔레그램에서 승인돼 KV 에만 있는 공급사(live:*)를 data/manual_suppliers.json 으로 가져온다.

왜: 승인하면 functions/supplier/_middleware.ts 가 /supplier/<id> 를 서버에서 바로
그려주지만, 업종·도시 목록 페이지와 검색 색인(정적)에는 다음 빌드 전까지 안 나온다.
이 스크립트로 KV → manual_suppliers.json 을 옮기고, 평소처럼
`python scripts/rebuild_master_db.py` → 빌드 → 배포 하면 정적 페이지로 흡수된다.
흡수 뒤에는 정적 페이지가 먼저 응답하므로 KV 의 live:* 는 지워도 되고 두어도 된다.

사용:
    python scripts/pull_live_listings.py            # 가져오기
    python scripts/pull_live_listings.py --dry-run  # 무엇이 들어올지만 보기
    python scripts/pull_live_listings.py --delete   # 가져온 뒤 KV 에서 live:* 삭제

⚠️ 실행 전 `npx wrangler whoami` 로 계정이 7380e2d0… (chillanel22) 인지 확인할 것.
"""
import json
import subprocess
import sys
from pathlib import Path

WEB = Path(__file__).resolve().parent.parent
MANUAL = WEB / "data" / "manual_suppliers.json"
NAMESPACE_ID = "933e6471bc5248c2a92aca63c2e338e1"  # thaisupplyhub-listings


def wrangler(*args: str) -> str:
    r = subprocess.run(
        ["npx", "wrangler", *args], cwd=WEB, capture_output=True, text=True,
        encoding="utf-8", shell=(sys.platform == "win32"),
    )
    if r.returncode != 0:
        raise SystemExit(f"wrangler {' '.join(args)} 실패:\n{r.stdout}\n{r.stderr}")
    return r.stdout


def main() -> None:
    dry = "--dry-run" in sys.argv
    delete = "--delete" in sys.argv

    out = wrangler("kv", "key", "list", "--namespace-id", NAMESPACE_ID, "--prefix", "live:", "--remote")
    start = out.find("[")
    keys = [k["name"] for k in json.loads(out[start:])] if start >= 0 else []
    print(f"KV live:* {len(keys)}개")

    raw = MANUAL.read_bytes().decode("utf-8")
    crlf = "\r\n" in raw
    doc = json.loads(raw)
    have = {s.get("id") for s in doc["suppliers"]}

    added = []
    for key in keys:
        rec = json.loads(wrangler("kv", "key", "get", key, "--namespace-id", NAMESPACE_ID, "--remote"))
        rid = rec.get("id")
        if rid in have:
            print(f"  [있음] {rid}")
            continue
        clean = {k: v for k, v in rec.items() if not k.startswith("_")}
        clean["source"] = (clean.get("source") or "") + " · approved via Telegram"
        # 2026-11-26 폼 개편 필드 → 정적 페이지(lib/types.ts) 가 읽는 이름으로.
        # photos 는 /api/listing-photo?… 그대로 둔다 (KV 에서 계속 서빙).
        if clean.get("employees"):
            clean["employee_range"] = clean["employees"]
        if clean.get("certs"):
            clean["iso_scope"] = clean["certs"]
            clean["cert_source"] = "supplier"
        y = str(clean.get("year_established") or "")
        if y.isdigit() and 1900 < int(y) <= 2100:
            clean["years_in_business"] = max(0, 2026 - int(y))
        added.append((key, clean))
        print(f"  [추가] {rid} — {clean.get('name')} ({clean.get('city_label')})")

    if dry or not added:
        print("끝 (변경 없음)" if not added else "dry-run: 파일은 건드리지 않음")
        return

    for _, clean in added:
        doc["suppliers"].append(clean)
    text = json.dumps(doc, ensure_ascii=False, indent=1)
    if crlf:
        text = text.replace("\n", "\r\n")
    MANUAL.write_bytes(text.encode("utf-8"))  # newline 변환 방지 (feedback-python-crlf)
    print(f"manual_suppliers.json 에 {len(added)}곳 추가. 다음: python scripts/rebuild_master_db.py → 빌드 → 배포")

    if delete:
        for key, clean in added:
            # 사진은 live:<id> 가 있어야 /api/listing-photo 가 내준다 (functions/api/listing-photo.ts).
            if clean.get("photos"):
                print(f"  KV 유지(사진 있음): {key}")
                continue
            wrangler("kv", "key", "delete", key, "--namespace-id", NAMESPACE_ID, "--remote")
            print(f"  KV 삭제: {key}")


if __name__ == "__main__":
    main()
