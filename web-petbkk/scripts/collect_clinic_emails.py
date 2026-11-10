"""Collect public contact e-mails from licensed clinics' own websites.

    python web-petbkk/scripts/collect_clinic_emails.py

Reads data/hospitals.json + data/hospital-licenses.json, visits each licensed
clinic's non-Facebook website (home page and up to two contact-looking pages)
and keeps addresses printed on the clinic's own domain or a common mailbox
provider. Output: data/outreach/petbkk_clinic_emails_<date>.csv

Only for the badge offer. Nothing here is sent anywhere.
"""
from __future__ import annotations

import csv
import datetime as dt
import json
import re
import sys
from concurrent.futures import ThreadPoolExecutor
from pathlib import Path
from urllib.parse import urljoin, urlparse

import requests

ROOT = Path(__file__).resolve().parents[2]
WEB = ROOT / "web-petbkk"
OUT = ROOT / "data" / "outreach" / f"petbkk_clinic_emails_{dt.date.today():%Y%m%d}.csv"

EMAIL = re.compile(r"[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}")
SKIP_HOSTS = ("facebook.com", "fb.com", "instagram.com", "line.me", "lin.ee", "google.", "tiktok.com", "youtube.com")
BAD_EMAIL = ("example.", "sentry", "wixpress", "@2x", ".png", ".jpg", ".webp", "domain.com", "email.com", "yourname")
FREE = ("gmail.com", "hotmail.com", "outlook.com", "yahoo.com", "yahoo.co.th", "live.com", "icloud.com")
UA = {"User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/124 Safari/537.36"}


def fetch(url: str) -> str:
    try:
        r = requests.get(url, headers=UA, timeout=12, allow_redirects=True)
        if r.status_code == 200 and "text/html" in r.headers.get("content-type", ""):
            return r.text
    except requests.RequestException:
        pass
    return ""


def emails_for(site: str) -> tuple[list[str], str]:
    html = fetch(site)
    if not html:
        return [], "unreachable"
    pages = [html]
    links = re.findall(r'href=["\']([^"\']+)["\']', html)
    contact = [l for l in links if re.search(r"contact|ติดต่อ|about", l, re.I)][:2]
    for l in contact:
        pages.append(fetch(urljoin(site, l)))
    host = urlparse(site).netloc.lower().removeprefix("www.")
    found: list[str] = []
    for p in pages:
        for e in EMAIL.findall(p.replace("&#64;", "@").replace("[at]", "@")):
            e = e.lower().strip(".")
            dom = e.split("@")[1]
            if any(b in e for b in BAD_EMAIL):
                continue
            if dom.endswith(host) or host.endswith(dom) or dom in FREE:
                if e not in found:
                    found.append(e)
    return found, "ok" if found else "no_email"


def main() -> None:
    hospitals = json.loads((WEB / "data/hospitals.json").read_text(encoding="utf-8"))
    lic = json.loads((WEB / "data/hospital-licenses.json").read_text(encoding="utf-8"))["licenses"]
    rows = [h for h in hospitals if h["id"] in lic and h.get("website")
            and not any(s in h["website"].lower() for s in SKIP_HOSTS)]
    print(f"{len(rows)} licensed clinics with a non-social website", file=sys.stderr)

    def work(h):
        found, status = emails_for(h["website"])
        return h, found, status

    with ThreadPoolExecutor(8) as ex:
        results = list(ex.map(work, rows))

    OUT.parent.mkdir(parents=True, exist_ok=True)
    with OUT.open("w", encoding="utf-8-sig", newline="") as f:
        w = csv.writer(f)
        w.writerow(["id", "name_th", "name_en", "city", "phone", "website", "license_no", "emails", "status"])
        for h, found, status in results:
            w.writerow([h["id"], h["name_th"], h["name_en"], h["city"], h.get("phone", ""), h["website"],
                        lic[h["id"]]["license_no"], ";".join(found), status])
    got = sum(1 for _, f, _ in results if f)
    print(f"{got}/{len(results)} with an e-mail -> {OUT}", file=sys.stderr)


if __name__ == "__main__":
    main()
