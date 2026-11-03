"""인스타 계정을 아직 못 찾은 클리닉의 웹사이트를 직접 열어 인스타 링크를 찾는다 (2026-10-31).

enrichment 가 놓친 곳(JS 로 그려진 푸터 아이콘, /contact 페이지 등)을 홈페이지 + 흔한 하위 경로에서 다시 본다.
입력: 인스타 없는 클리닉 목록 JSON [{id,name,website,...}]
출력: data/clinic_instagram_found.json  {clinic_id: {handle, via, url}}
build_clinic_instagram.py 가 이 파일을 읽어 표에 합친다.
사용: python scripts/find_clinic_instagram.py <missing.json>
"""
import json
import re
import sys
from collections import Counter
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin

import requests

OUT = Path(__file__).resolve().parent.parent / "data" / "clinic_instagram_found.json"
H = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36",
     "Accept-Language": "en,th;q=0.8"}
SOCIAL_ONLY = re.compile(r"facebook\.com|instagram\.com|line\.me|lin\.ee|tiktok\.com|youtube\.com|google\.com")
IG = re.compile(r"instagram\.com/(?:_u/)?([A-Za-z0-9._]{2,30})", re.I)
NOT_ACCOUNTS = {"p", "reel", "reels", "explore", "accounts", "stories", "tv", "share", "direct", "about",
                "instagram", "wix", "wordpress", "shopify", "elementor", "squarespace", "godaddy"}
SUBPATHS = ["", "/contact", "/contact-us", "/en", "/th", "/about", "/contactus"]


def fetch(url):
    try:
        r = requests.get(url, headers=H, timeout=12, allow_redirects=True)
        if r.status_code == 200 and "text" in r.headers.get("content-type", "text/html"):
            return r.text
    except Exception:
        pass
    return None


def scan(c):
    base = c["website"].strip()
    if not base.startswith("http"):
        base = "http://" + base
    seen = []
    for sp in SUBPATHS:
        html = fetch(urljoin(base, sp) if sp else base)
        if not html:
            if sp == "":
                break  # 홈페이지가 안 열리면 하위 경로도 안 본다
            continue
        for m in IG.findall(html.replace("\\/", "/")):
            if m.lower() not in NOT_ACCOUNTS:
                seen.append((m, sp or "/"))
        if seen:
            break
    if not seen:
        return c["id"], None
    handle, via = Counter(h for h, _ in seen).most_common(1)[0][0], seen[0][1]
    return c["id"], {"handle": handle, "via": "website" + via, "url": base}


def main():
    todo = [c for c in json.loads(Path(sys.argv[1]).read_text(encoding="utf-8"))
            if c["website"] and not SOCIAL_ONLY.search(c["website"])]
    print(f"scanning {len(todo)} websites")
    found = {}
    with ThreadPoolExecutor(16) as ex:
        for cid, hit in ex.map(scan, todo):
            if hit:
                found[cid] = hit
    # 서로 다른 웹사이트 3곳 이상에 똑같이 나오는 계정은 제작사·플랫폼 계정이다.
    # 같은 웹사이트를 쓰는 지점들(APEX 18곳 등)이 같은 계정을 쓰는 건 정상이라 남긴다.
    site = {c["id"]: re.sub(r"^https?://(www\.)?", "", c["website"]).split("/")[0].lower() for c in todo}
    domains = {}
    for cid, v in found.items():
        domains.setdefault(v["handle"].lower(), set()).add(site[cid])
    for cid in list(found):
        h = found[cid]["handle"].lower()
        if len(domains[h]) >= 3:
            print("  drop shared handle", found[cid]["handle"], "on", len(domains[h]), "different sites")
            del found[cid]
    OUT.write_text(json.dumps(found, ensure_ascii=False, indent=0), encoding="utf-8")
    print(f"found {len(found)} → {OUT}")


if __name__ == "__main__":
    main()
