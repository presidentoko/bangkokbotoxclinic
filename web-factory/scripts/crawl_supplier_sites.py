"""공급사 자사 웹사이트에서 구글맵에 없는 정보를 뽑는다.

왜 (2026-11-27): 애드센스가 "콘텐츠가 얇다" 며 거절했다. 공급사 페이지 8,884개가
이름·전화·지도뿐이다. 그중 상당수는 웹사이트 주소가 있고, 그 사이트에는 회사 소개·
생산 품목·인증·수출국이 적혀 있다. 그걸 가져와 페이지에 "회사 웹사이트에 적힌 내용"
으로 출처를 밝혀 싣는다.

결과는 data/site_enrichment.json 에 따로 둔다 (master_db.json 에 직접 쓰면 리빌드가
지운다 — 2026-11-17 DBD 사고). rebuild_master_db.py 가 매번 붙인다.

사용:
    python scripts/crawl_supplier_sites.py              # 정보 적은 공급사부터, 이어서 실행 가능
    python scripts/crawl_supplier_sites.py --all        # 웹사이트 있는 전부
    python scripts/crawl_supplier_sites.py --limit 50   # 시험

예의: 사이트당 최대 4페이지, 동시 12개, robots.txt 가 막은 경로는 안 연다.
"""
from __future__ import annotations

import json
import re
import sys
import threading
import time
import urllib.robotparser
from concurrent.futures import ThreadPoolExecutor, as_completed
from datetime import datetime, timezone
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests
import urllib3
from bs4 import BeautifulSoup

urllib3.disable_warnings(urllib3.exceptions.InsecureRequestWarning)

WEB = Path(__file__).resolve().parent.parent
MASTER_DB = WEB / "data" / "master_db.json"
WEBSITE_CHECK = WEB / "data" / "website_check.json"
OUT = WEB / "data" / "site_enrichment.json"

UA = "Mozilla/5.0 (compatible; ThaiSupplyHubBot/1.0; +https://thaisupplyhub.com/about)"
HEADERS = {"User-Agent": UA, "Accept-Language": "en,th;q=0.8"}
MAX_BYTES = 1_500_000
WORKERS = 12
SKIP_HOSTS = ("facebook.com", "instagram.com", "tiktok.com", "linkedin.com", "line.me", "lin.ee",
              "shopee.", "lazada.", "youtube.com", "google.", "goo.gl", "bit.ly", "wa.me", "x.com",
              "twitter.com", "alibaba.com", "made-in-china.com", "indiamart.com")
DEAD = {"DNS_FAIL", "HTTP_404", "CONN_FAIL", "PARKED"}

SUBPAGE = re.compile(
    r"about|company|profile|who-we-are|product|service|certif|quality|"
    r"เกี่ยวกับ|ประวัติ|สินค้า|ผลิตภัณฑ์|บริการ|มาตรฐาน|会社|製品", re.I)
PRODUCT_HREF = re.compile(r"/(products?|category|categories|shop|items?|สินค้า|ผลิตภัณฑ์)(/|$|\?)", re.I)

CERTS = [
    ("ISO 9001", r"iso\s*[-:]?\s*9001"), ("ISO 14001", r"iso\s*[-:]?\s*14001"),
    ("ISO 45001", r"iso\s*[-:]?\s*45001"), ("ISO 13485", r"iso\s*[-:]?\s*13485"),
    ("ISO 22000", r"iso\s*[-:]?\s*22000"), ("ISO/IEC 17025", r"17025"),
    ("IATF 16949", r"(iatf|ts)\s*[-:]?\s*16949"), ("FSSC 22000", r"fssc\s*22000"),
    ("HACCP", r"\bhaccp\b"), ("GMP", r"\bgmp\b"), ("BRCGS", r"\bbrc(gs)?\b"),
    ("Halal", r"\bhalal\b|ฮาลาล"), ("Kosher", r"\bkosher\b"),
    ("Thai FDA (อย.)", r"\bthai fda\b|อย\.\s*\d|เลขสารบบอาหาร"),
    ("TIS (มอก.)", r"มอก\.|\btisi\b"), ("OHSAS 18001", r"18001"),
    ("CE marking", r"\bce mark"), ("FSC", r"\bfsc\b"), ("Organic", r"\borganic certif|usda organic"),
]
COUNTRIES = ["Japan", "China", "USA", "United States", "Europe", "EU", "Korea", "ASEAN", "Vietnam",
             "Malaysia", "Singapore", "Indonesia", "Philippines", "Myanmar", "Cambodia", "Laos",
             "India", "Australia", "Middle East", "Taiwan", "Hong Kong", "Germany", "UK",
             "United Kingdom", "France", "Canada", "Africa", "Russia"]
COUNTRY_TH = {"ญี่ปุ่น": "Japan", "จีน": "China", "อเมริกา": "USA", "ยุโรป": "Europe", "เกาหลี": "Korea",
              "อาเซียน": "ASEAN", "เวียดนาม": "Vietnam", "มาเลเซีย": "Malaysia", "สิงคโปร์": "Singapore",
              "อินโดนีเซีย": "Indonesia", "ฟิลิปปินส์": "Philippines", "พม่า": "Myanmar", "กัมพูชา": "Cambodia",
              "ลาว": "Laos", "อินเดีย": "India", "ออสเตรเลีย": "Australia", "ตะวันออกกลาง": "Middle East",
              "ไต้หวัน": "Taiwan"}
NORMAL = {"United States": "USA", "EU": "Europe", "United Kingdom": "UK"}
EXPORT_WORD = re.compile(r"export|ส่งออก|overseas|worldwide|輸出", re.I)
EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
SINCE = re.compile(r"(?:since|established|founded|est\.)\s*(?:in\s*)?(19[5-9]\d|20[0-2]\d)", re.I)
SINCE_TH = re.compile(r"ก่อตั้ง\D{0,20}(25[0-6]\d)")
JUNK_LINK = re.compile(
    r"^(all )?products?$|^(view|see|read|click|shop|more|all|home|next|prev|new)\b|^\d+$|"
    r"ดูทั้งหมด|ช้อป|สินค้าและบริการ|^สินค้า(ใหม่)?$|^ผลิตภัณฑ์$|lazmall|shopee|lazada|สูตรอาหาร|"
    r"ตะกร้า|cart|login|เข้าสู่ระบบ|blog|news|ข่าว|labshop", re.I)
GENERIC = re.compile(r"just another wordpress|coming soon|under construction|default description|"
                     r"lorem ipsum|wix\.com|website builder|index of /", re.I)

_lock = threading.Lock()
_robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}


def allowed(url: str) -> bool:
    p = urlparse(url)
    base = f"{p.scheme}://{p.netloc}"
    with _lock:
        rp = _robots.get(base, False)
    if rp is False:
        rp = urllib.robotparser.RobotFileParser()
        try:
            r = requests.get(base + "/robots.txt", headers=HEADERS, timeout=8, verify=False)
            rp.parse(r.text.splitlines() if r.status_code == 200 else [])
        except Exception:
            rp = None
        with _lock:
            _robots[base] = rp
    return rp is None or rp.can_fetch(UA, url)


def fetch(url: str) -> tuple[str, bytes] | None:
    if not allowed(url):
        return None
    try:
        r = requests.get(url, headers=HEADERS, timeout=(8, 15), verify=False, stream=True, allow_redirects=True)
        if r.status_code >= 400 or "html" not in r.headers.get("content-type", "html"):
            return None
        # 바이트째 넘겨서 BeautifulSoup 이 <meta charset> 으로 판별하게 한다 —
        # 태국 옛 사이트는 TIS-620 이 많고, 헤더 기준으로 디코드하면 글자가 깨진다.
        return r.url, r.raw.read(MAX_BYTES, decode_content=True)
    except Exception:
        return None


def clean(s: str | None, lo: int = 0, hi: int = 400) -> str:
    s = re.sub(r"\s+", " ", s or "").strip()
    return s[:hi].rsplit(" ", 1)[0] + "…" if len(s) > hi else s if len(s) >= lo else ""


def meta(soup: BeautifulSoup, *names: str) -> str:
    for n in names:
        tag = soup.find("meta", attrs={"name": n}) or soup.find("meta", attrs={"property": n})
        if tag and tag.get("content"):
            return tag["content"]
    return ""


def crawl(sid: str, url: str) -> dict:
    first = fetch(url)
    if not first:
        return {"ok": False}
    final, html = first
    host = urlparse(final).netloc.lower()
    soup = BeautifulSoup(html, "lxml")
    pages = [soup]

    links = []
    for a in soup.find_all("a", href=True):
        href = urljoin(final, a["href"].split("#")[0])
        if urlparse(href).netloc.lower() != host or href in links or href.rstrip("/") == final.rstrip("/"):
            continue
        if SUBPAGE.search(href) or SUBPAGE.search(a.get_text(" ", strip=True)):
            links.append(href)
    for href in links[:3]:
        got = fetch(href)
        if got:
            pages.append(BeautifulSoup(got[1], "lxml"))

    desc = clean(meta(soup, "description", "og:description"), 40)
    if GENERIC.search(desc):
        desc = ""
    texts = []
    products: list[str] = []
    emails: set[str] = set()
    for p in pages:
        for a in p.find_all("a", href=True):
            if a["href"].startswith("mailto:"):
                emails.add(a["href"][7:].split("?")[0].strip().lower())
            elif PRODUCT_HREF.search(a["href"]):
                t = clean(a.get_text(" ", strip=True), 3, 60)
                if t and not JUNK_LINK.search(t) \
                        and t.lower() not in (x.lower() for x in products):
                    products.append(t)
        for bad in p(["script", "style", "noscript", "svg"]):
            bad.decompose()
        texts.append(p.get_text(" ", strip=True))
    text = " ".join(texts)
    low = text.lower()

    certs = [name for name, rx in CERTS if re.search(rx, low)]
    markets: list[str] = []
    for m in EXPORT_WORD.finditer(text):
        win = text[max(0, m.start() - 250): m.end() + 250]
        for c in COUNTRIES:
            if re.search(rf"\b{re.escape(c)}\b", win):
                markets.append(NORMAL.get(c, c))
        for th, en in COUNTRY_TH.items():
            if th in win:
                markets.append(en)
    markets = sorted(set(markets))
    emails |= {e.lower() for e in EMAIL.findall(text)}
    emails = {e for e in emails if not re.search(r"\.(png|jpe?g|gif|webp|svg)$|example|sentry|wixpress|domain", e)}

    year = None
    m = SINCE.search(text)
    if m:
        year = int(m.group(1))
    else:
        m = SINCE_TH.search(text)
        if m:
            year = int(m.group(1)) - 543

    out = {"ok": True, "url": final, "pages": len(pages)}
    if desc:
        out["description"] = desc
    if len(products) >= 2:  # 하나뿐이면 메뉴 이름일 가능성이 높다
        out["products"] = products[:12]
    if certs:
        out["certs"] = certs
    if markets:
        out["export_markets"] = markets
    if emails:
        out["emails"] = sorted(emails)[:3]
    if year and 1900 < year <= datetime.now().year:
        out["established"] = year
    title = clean(soup.title.get_text() if soup.title else "", 3, 120)
    if title:
        out["title"] = title
    return out


def tier_thin(s: dict) -> bool:
    rev = s.get("external_reviews") or s.get("sample_reviews_en") or s.get("sample_reviews_th") or s.get("sample_reviews_ko")
    return not s.get("verified") and not rev and not (s.get("website") and s.get("hero_image"))


def main() -> None:
    do_all = "--all" in sys.argv
    limit = int(sys.argv[sys.argv.index("--limit") + 1]) if "--limit" in sys.argv else None
    db = json.loads(MASTER_DB.read_text(encoding="utf-8"))
    dead = set()
    if WEBSITE_CHECK.exists():
        for r in json.loads(WEBSITE_CHECK.read_text(encoding="utf-8"))["results"]:
            if r["verdict"] in DEAD:
                dead.add(r["url"])
    doc = json.loads(OUT.read_text(encoding="utf-8")) if OUT.exists() else {"sites": {}}
    done = doc["sites"]

    todo = []
    for s in db["suppliers"]:
        url = (s.get("website") or "").strip()
        if not url or s["id"] in done or url in dead:
            continue
        if any(h in urlparse(url).netloc.lower() for h in SKIP_HOSTS):
            continue
        if not do_all and not tier_thin(s):
            continue
        todo.append((s["id"], url if url.startswith("http") else "http://" + url))
    if limit:
        todo = todo[:limit]
    print(f"대상 {len(todo):,} (이미 {len(done):,})", flush=True)

    def save():
        doc["updated"] = datetime.now(timezone.utc).isoformat()
        tmp = OUT.with_suffix(".tmp")
        tmp.write_bytes(json.dumps(doc, ensure_ascii=False, indent=0).encode("utf-8"))
        tmp.replace(OUT)

    t0, n, hits = time.time(), 0, 0
    with ThreadPoolExecutor(WORKERS) as ex:
        futs = {ex.submit(crawl, sid, url): sid for sid, url in todo}
        for f in as_completed(futs):
            sid = futs[f]
            try:
                res = f.result()
            except Exception as e:  # noqa: BLE001
                res = {"ok": False, "error": type(e).__name__}
            res["checked"] = datetime.now(timezone.utc).date().isoformat()
            done[sid] = res
            n += 1
            hits += bool(res.get("description") or res.get("products") or res.get("certs"))
            if n % 100 == 0:
                save()
                print(f"  {n:,}/{len(todo):,}  정보 있음 {hits:,}  {time.time() - t0:.0f}s", flush=True)
    save()
    print(f"[OK] {n:,} 사이트, 정보 있음 {hits:,}", flush=True)


if __name__ == "__main__":
    main()
